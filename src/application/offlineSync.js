import { noteSyncEvent } from "./syncDiagnostics.js";
import { isProductReviewable, isInventoryReviewable, productEditSnapshot, LEGACY_CONFLICT_MESSAGE } from "../../functions/src/domain/productEditConflict.js";
import { OFFLINE_COMMANDS } from "../../functions/src/domain/offlineCommands.js";
import { syncStore, syncTransaction } from "../infrastructure/syncStore.js";

export const isNetworkFailure = (error) => [
  "functions/unavailable", "functions/deadline-exceeded", "unavailable",
  "deadline-exceeded", "auth/network-request-failed", "network-request-failed",
].includes(error?.code);
export const offlineEnabledKey = (uid, tenantId) => `sync-prefs:${uid}:${tenantId}`;
const scope = (uid, tenantId) => `${uid}:${tenantId}`;
const announce = () => globalThis.dispatchEvent?.(new Event("orbita:queue-updated"));
export const isQueueable = (action) => OFFLINE_COMMANDS.has(action);
export async function queueItems(uid, tenantId) {
  return (await syncStore.all()).filter((r) => r.scope === scope(uid, tenantId));
}
export async function queueCommand(uid, tenantId, action, payload, baseRevision) {
  if (!uid || !tenantId || !isQueueable(action)) throw Error("Operação indisponível offline.");
  const draft = structuredClone(payload || {});
  const creatingProduct = action === "product" && !draft.id;
  if (creatingProduct) { draft.id = crypto.randomUUID(); draft.baseProduct = null; }
  const seq = await syncStore.add({
    scope: scope(uid, tenantId), uid, tenantId, action, payload: draft,
    commandId: crypto.randomUUID(), baseRevision: creatingProduct ? undefined : baseRevision, createdAt: new Date().toISOString(), status: "pending",
  });
  announce();
  return seq;
}
// A concessão em IndexedDB serializa as abas. O servidor também deduplica cada comando.
async function acquire(key, token) {
  const dbKey = "lease:" + key;
  let acquired = false;
  await syncTransaction("meta", "readwrite", (store) => {
    const request = store.get(dbKey);
    request.onsuccess = () => {
      const lease = request.result?.value;
      if (!lease || lease.expires < Date.now() || lease.token === token) {
        store.put({ key: dbKey, value: { token, expires: Date.now() + 180000 } });
        acquired = true;
      }
    };
  });
  return acquired;
}
async function release(key, token) {
  await syncTransaction("meta", "readwrite", (store) => {
    const request = store.get("lease:" + key);
    request.onsuccess = () => {
      if (request.result?.value?.token === token) store.delete("lease:" + key);
    };
    return null;
  });
}
export async function flushQueue(uid, tenantId, send, currentUid) {
  if (!uid || !tenantId || globalThis.navigator?.onLine === false) return;
  const key = scope(uid, tenantId), token = crypto.randomUUID();
  if (!(await acquire(key, token))) return;
  let renewal = setInterval(() => { void acquire(key, token).catch(() => {}); }, 30000);
  let sent = 0;
  try {
    for (const item of await queueItems(uid, tenantId)) {
      if (currentUid() !== uid) break;
      if (item.status === "synced") {
        if (Date.now() - Date.parse(item.syncedAt) > 7 * 86400000) await syncStore.remove(item.seq);
        continue;
      }
      if (item.status === "failed") break;
      try {
        const result = await send(item);
        await syncStore.update({ ...item, status: "synced", result, syncedAt: new Date().toISOString() });
        sent++;
        noteSyncEvent(uid, tenantId, "queue");
        announce();
      } catch (error) {
        if (currentUid() !== uid) break;
        noteSyncEvent(uid, tenantId, "queue", error.code || "unknown");
        if (isNetworkFailure(error)) break;
        await syncStore.update({ ...item, status: "failed", error: error.message || String(error), errorCode: error.code || "" });
        announce();
        break;
      }
    }
  } finally {
    clearInterval(renewal);
    await release(key, token);
  }
  return sent;
}
export async function retryQueueItem(uid, tenantId, seq) {
  const token = crypto.randomUUID(), key = scope(uid, tenantId);
  if (!(await acquire(key, token))) throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const item = await syncStore.item(seq);
    if (item?.scope !== key || item.status !== "failed") throw Error("Operação inválida.");
    if (isProductReviewable(item) || isInventoryReviewable(item)) throw Error("Revise os dados antes de reenviar.");
    await syncStore.update({ ...item, status: "pending", error: "", errorCode:"" });
    announce();
  } finally { await release(key, token); }
}
export async function discardQueueItem(uid, tenantId, seq) {
  const token = crypto.randomUUID(), key = scope(uid, tenantId);
  if (!(await acquire(key, token))) throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const item = await syncStore.item(seq);
    if (item?.scope !== key || item.status !== "failed") throw Error("Somente operações com falha podem ser descartadas.");
    await syncStore.remove(seq);
    announce();
  } finally { await release(key, token); }
}

// A revisão mantém o identificador original (a deduplicação do servidor continua
// protegendo contra uma operação já aplicada) e não altera contagens/vendas.
export async function resolveProductConflict(uid, tenantId, seq, commandId, reviewedProduct) {
  const token = crypto.randomUUID(), key = scope(uid, tenantId);
  if (!(await acquire(key, token))) throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const item = await syncStore.item(seq);
    if (item?.scope !== key || item.commandId !== commandId || !isProductReviewable(item) ||
        !reviewedProduct || reviewedProduct.id !== item.payload.id || reviewedProduct.archived || item.payload.openingInventory)
      throw Error("A operação ou o produto mudou. Revise novamente.");
    const { recoveryPreviousCommandId: _previous, ...payload } = item.payload;
    void _previous;
    await syncStore.update({ ...item, payload: { ...payload, baseProduct: productEditSnapshot(reviewedProduct) },
      status: "pending", error: "", errorCode: "", reviewedAt: new Date().toISOString() });
    announce();
  } finally { await release(key, token); }
}
export async function exportPendingQueue(uid, tenantId) {
  if (!uid || !tenantId) throw Error("Sessão inválida.");
  const operations = (await queueItems(uid, tenantId)).filter(item => item.status !== "synced");
  return { format: "orbita-pending-queue-v1", exportedAt: new Date().toISOString(), uid, tenantId, operations };
}

// Lista apenas o primeiro cadastro pendente por ID, sem reaproveitar um produto
// já confirmado. A ausência no catálogo NÃO prova que seja criação: o proprietário
// deve revisar e confirmar nominalmente. O servidor exige ausência dentro da transação.
export function planMissingProducts(items, products) {
  if (!Array.isArray(products)) throw Error("Consulte o catálogo do Firebase.");
  const remoteIds = new Set(products.map(row => row.id));
  const seen = new Set(items.filter(item => item.status === "synced" && item.action === "product").map(item => item.payload?.id));
  const plan = [];
  for (const item of items) {
    const p = item.payload;
    if (item.action !== "product" || !p?.id || seen.has(p.id)) continue;
    seen.add(p.id);
    if (remoteIds.has(p.id) || p.baseProduct !== undefined || p.recoveryPreviousCommandId ||
        !(item.status === "pending" || (isProductReviewable(item) && item.error === LEGACY_CONFLICT_MESSAGE))) continue;
    // Não sugerir recriação de outro registro que já possui mesmo código.
    const normalize = value => String(value || "").trim().toLowerCase();
    const duplicate = products.find(row => ["sku","barcode"].some(field =>
      normalize(p[field]) && normalize(row[field]) === normalize(p[field])));
    const localDuplicate = items.find(other => other.action === "product" &&
      other.status !== "synced" && other.payload?.id !== p.id && ["sku","barcode"].some(field =>
        normalize(p[field]) && normalize(other.payload?.[field]) === normalize(p[field])));
    plan.push({ seq:item.seq, commandId:item.commandId, id:p.id, name:p.name,
      duplicate:(duplicate?.name || localDuplicate?.payload?.name || (duplicate || localDuplicate ? "ID" : "")) });
  }
  return plan;
}
export async function recoverMissingProducts(uid, tenantId, products, selected) {
  const token = crypto.randomUUID(), key = scope(uid, tenantId);
  if (!(await acquire(key, token))) throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const items = await queueItems(uid, tenantId);
    const plan = planMissingProducts(items, products);
    const approved = new Set(selected.map(row => row.commandId));
    const eligible = plan.filter(row => approved.has(row.commandId) && !row.duplicate);
    if (!eligible.length || approved.size !== eligible.length ||
        eligible.some(row => !selected.some(s => s.commandId === row.commandId && s.seq === row.seq && s.id === row.id)))
      throw Error("A fila mudou ou há códigos duplicados. Consulte novamente.");
    const seqs = new Set(eligible.map(row => row.seq));
    await syncTransaction("queue", "readwrite", store => {
      for (const item of items.filter(row => seqs.has(row.seq))) {
        // Keep the original idempotency identifier and stock operations in FIFO.
        store.put({ ...item, payload:{ ...item.payload, baseProduct:null }, status:"pending",
          error:"", errorCode:"", reviewedAt:new Date().toISOString() });
      }
    });
    announce();
    return eligible.length;
  } finally { await release(key, token); }
}
// Agrupa apenas operações legadas consecutivas por produto. A primeira guarda a
// base conferida pelo proprietário; as demais dependem do recibo da edição anterior.
// Contagens permanecem na fila original e nunca são recalculadas automaticamente.
export function planLegacyCatalogRecovery(items, products) {
  if (!Array.isArray(products)) throw Error("Consulte o catálogo do Firebase.");
  const remote = new Map(products.map(p=>[p.id,p]));
  const missing = new Map(planMissingProducts(items,products).map(row=>[row.id,row]));
  const groups = new Map(), blocked = new Set();
  const norm=value=>String(value||"").trim().toLowerCase();
  for (const item of items) {
    const p=item.payload, id=p?.id;
    if(item.action!=="product"||!id||item.status==="synced")continue;
    if(blocked.has(id))continue;
    const existing=remote.get(id), group=groups.get(id);
    const eligible=(item.status==="pending"||isProductReviewable(item)) &&
      p.baseProduct===undefined && !p.recoveryPreviousCommandId &&
      (!p.openingInventory||(!existing&&!group));
    if(!eligible||existing?.archived||(!existing&&!group&&!missing.has(id))){blocked.add(id);continue;}
    const duplicate=products.find(row=>row.id!==id&&["sku","barcode"].some(k=>norm(p[k])&&norm(p[k])===norm(row[k]))) ||
      items.find(other=>other.action==="product"&&other.status!=="synced"&&other.payload?.id!==id&&["sku","barcode"].some(k=>norm(p[k])&&norm(p[k])===norm(other.payload?.[k])));
    if(!group)groups.set(id,{id,seq:item.seq,commandId:item.commandId,name:p.name,kind:existing?"edit":"create",
      base:productEditSnapshot(existing),before:existing||null,after:{...p},steps:[{seq:item.seq,commandId:item.commandId,payload:structuredClone(p)}],duplicate:duplicate?.name||duplicate?.payload?.name||missing.get(id)?.duplicate||""});
    else { group.steps.push({seq:item.seq,commandId:item.commandId,payload:structuredClone(p)});group.after={...group.after,...p};group.name=p.name||group.name;if(duplicate)group.duplicate=duplicate.name||duplicate.payload?.name||"ID"; }
  }
  return [...groups.values()];
}
export async function recoverLegacyCatalog(uid,tenantId,products,selected) {
  const key=scope(uid,tenantId),token=crypto.randomUUID();
  if(!(await acquire(key,token)))throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const items=await queueItems(uid,tenantId), plan=planLegacyCatalogRecovery(items,products);
    const chosen=plan.filter(row=>selected.some(old=>old.commandId===row.commandId));
    if(!chosen.length||chosen.length!==selected.length||chosen.some(row=>row.duplicate||!selected.some(old=>
      old.commandId===row.commandId&&old.id===row.id&&old.base===row.base&&
      JSON.stringify(old.steps)===JSON.stringify(row.steps)&&JSON.stringify(old.after)===JSON.stringify(row.after))))
      throw Error("A fila, o produto ou a base no Firebase mudou. Confira novamente.");
    const edits=new Map();
    for(const row of chosen)row.steps.forEach((step,index)=>edits.set(step.seq,index===0?
      {baseProduct:row.base}:{recoveryPreviousCommandId:row.steps[index-1].commandId}));
    await syncTransaction("queue","readwrite",store=>{
      for(const item of items.filter(row=>edits.has(row.seq)))store.put({...item,payload:{...item.payload,...edits.get(item.seq)},
        status:"pending",error:"",errorCode:"",reviewedAt:new Date().toISOString()});
    });
    announce();return edits.size;
  }finally{await release(key,token);}
}
export async function resolveInventoryConflict(uid, tenantId, seq, commandId, product) {
  const token = crypto.randomUUID(), key = scope(uid, tenantId);
  if (!(await acquire(key, token))) throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const item = await syncStore.item(seq);
    if (item?.scope !== key || item.commandId !== commandId || !isInventoryReviewable(item) ||
        product?.id !== item.payload.productId || product.archived || !Number.isSafeInteger(product.stock))
      throw Error("A operação ou o estoque mudou. Revise novamente.");
    await syncStore.update({ ...item, payload:{ ...item.payload, expectedStock:product.stock },
      status:"pending", error:"", errorCode:"", reviewedAt:new Date().toISOString() });
    announce();
  } finally { await release(key, token); }
}


// Do not let an unrelated Storage failure block all business commands.
// Any command referencing an upload that is not confirmed must still wait.
export function referencesPendingMedia(value, ids) {
  if (typeof value === "string") return ids.has(value);
  if (Array.isArray(value)) return value.some(item => referencesPendingMedia(item,ids));
  if (value && typeof value === "object") return Object.values(value).some(item => referencesPendingMedia(item,ids));
  return false;
}
