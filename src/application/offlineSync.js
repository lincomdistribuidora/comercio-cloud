import { noteSyncEvent } from "./syncDiagnostics.js";
import { isProductReviewable, productEditSnapshot } from "../../functions/src/domain/productEditConflict.js";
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
  if (creatingProduct) draft.id = crypto.randomUUID();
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
  return new Promise((resolve, reject) => {
    void syncTransaction("meta", "readwrite", (store) => {
      const request = store.get(dbKey);
      request.onsuccess = () => {
        const lease = request.result?.value;
        if (!lease || lease.expires < Date.now() || lease.token === token) {
          store.put({ key: dbKey, value: { token, expires: Date.now() + 180000 } });
          resolve(true);
        } else resolve(false);
      };
      return null;
    }).catch(reject);
  });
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
}
export async function retryQueueItem(uid, tenantId, seq) {
  const item = await syncStore.item(seq);
  if (item?.scope !== scope(uid, tenantId) || item.status !== "failed") throw Error("Operação inválida.");
  if (isProductReviewable(item)) throw Error("Revise os dados do produto antes de reenviar.");
  await syncStore.update({ ...item, status: "pending", error: "" });
  announce();
}
export async function discardQueueItem(uid, tenantId, seq) {
  const item = await syncStore.item(seq);
  if (item?.scope !== scope(uid, tenantId) || item.status !== "failed") throw Error("Somente operações com falha podem ser descartadas.");
  await syncStore.remove(seq);
  announce();
}


// A revisão mantém o identificador original (a deduplicação do servidor continua
// protegendo contra uma operação já aplicada) e não altera contagens/vendas.
export async function resolveProductConflict(uid, tenantId, seq, commandId, reviewedProduct) {
  const token = crypto.randomUUID(), key = scope(uid, tenantId);
  if (!(await acquire(key, token))) throw Error("A fila está sendo sincronizada. Tente novamente.");
  try {
    const item = await syncStore.item(seq);
    if (item?.scope !== key || item.commandId !== commandId || !isProductReviewable(item) ||
        !reviewedProduct || reviewedProduct.id !== item.payload.id || reviewedProduct.archived)
      throw Error("A operação ou o produto mudou. Revise novamente.");
    await syncStore.update({ ...item, payload: { ...item.payload, baseProduct: productEditSnapshot(reviewedProduct) },
      status: "pending", error: "", errorCode: "", reviewedAt: new Date().toISOString() });
    announce();
  } finally { await release(key, token); }
}
export async function exportPendingQueue(uid, tenantId) {
  if (!uid || !tenantId) throw Error("Sessão inválida.");
  const operations = (await queueItems(uid, tenantId)).filter(item => item.status !== "synced");
  return { format: "orbita-pending-queue-v1", exportedAt: new Date().toISOString(), uid, tenantId, operations };
}
