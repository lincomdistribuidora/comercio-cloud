import { createHash } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { prepareCompanyImport } from "./domain/legacyImport.js";

const hash = (s) => createHash("sha256").update(s).digest("hex");
const recordId = (row) => "legacy-" + hash(row.legacySource.key);
function validateDocument(value, depth = 0) {
  if (depth > 15) reject("Registro com estrutura aninhada demais.", "invalid-argument");
  if (typeof value === "number" && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER))
    reject("Registro contém número fora do limite seguro.", "invalid-argument");
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (Buffer.byteLength(key) > 1500 || /^__.*__$/.test(key))
        reject("Registro contém campo incompatível com Firestore.", "invalid-argument");
      validateDocument(child, depth + 1);
    }
  }
}
function lookup(rows) {
  const exact = new Map(rows.map((r) => [r.legacySource.id, r.id]));
  const aliases = new Map();
  for (const r of rows) for (const alias of r.legacySource.aliases || []) {
    aliases.set(alias, aliases.has(alias) ? null : r.id);
  }
  return (id) => exact.get(id) || aliases.get(id) || "";
}
function reject(message, code = "failed-precondition") {
  throw new HttpsError(code, message);
}

/** Valida o arquivo inteiro antes da primeira escrita. Nunca recebe documentos já convertidos. */
export function migrationPlan(input) {
  if (input?.sourceProjectId !== "distribuidora-play-boy")
    reject("Use a exportação do projeto distribuidora-play-boy.", "invalid-argument");
  const serialized = JSON.stringify(input);
  if (Buffer.byteLength(serialized) > 8 * 1024 * 1024)
    reject("Exportação acima de 8 MB compactos. Divisão assistida necessária.", "resource-exhausted");
  let preview;
  try {
    preview = prepareCompanyImport(input, { products: [], customers: [], sales: [] });
  } catch (e) {
    reject(e.message, "invalid-argument");
  }
  if (preview.errors.length) {
    const e = preview.errors[0];
    reject(`Migração contém erros: ${e.type}, linha ${e.row}: ${e.message}`, "invalid-argument");
  }
  if (!preview.ready) reject("Arquivo sem registros.", "invalid-argument");
  const products = preview.groups[0].rows.map((r) => ({ ...r, id: recordId(r) }));
  const customers = preview.groups[1].rows.map((r) => ({ ...r, id: recordId(r) }));
  const productId = lookup(products), customerId = lookup(customers);
  const documents = [];
  const add = (collection, id, data) => {
    validateDocument(data);
    // Margem ampla para nomes de campo/índices e limites de documento/transação.
    if (Buffer.byteLength(JSON.stringify(data)) > 200 * 1024)
      reject("Registro individual acima de 200 KB. Importação não iniciada.", "resource-exhausted");
    documents.push({ collection, id, data });
  };
  for (const { id, ...r } of products) {
    add("products", id, r);
    if (r.stock) add("movements", id, {
      productId: id, product: r.name, delta: r.stock,
      reason: "Estoque atual importado do legado", imported: true,
    });
  }
  for (const { id, openingBalance, ...r } of customers) {
    add("customers", id, { ...r, ...(openingBalance ? { legacyOpeningLedgerId: id } : {}) });
    if (openingBalance) add("customerLedger", id, {
      customerId: id, kind: "adjustment", amount: openingBalance,
      description: "Saldo atual importado do legado", imported: true,
    });
  }
  for (const r of preview.groups[2].rows) {
    add("sales", recordId(r), {
      ...r,
      customerId: customerId(r.legacyCustomerId),
      items: r.items.map((item) => ({
        ...item,
        productId: productId(item.legacyProductId),
      })),
    });
  }
  return {
    hash: hash(serialized), documents,
    counts: Object.fromEntries(preview.groups.map((g) => [g.type, g.rows.length])),
    warnings: preview.warnings.length,
  };
}

/** Lotes transacionais retomáveis: apenas dono, destino vazio, um arquivo fixo por loja.
 * Cursor e documentos são confirmados juntos; requisição repetida retoma sem duplicar.
 * Comandos comerciais ficam bloqueados até a conclusão. Nenhuma escrita no legado.
 */
export async function importCompany(db, req, meter) {
  if (!req.auth) reject("Entre na sua conta.", "unauthenticated");
  const tid = req.data?.tenantId;
  if (typeof tid !== "string" || !/^[\w-]{1,128}$/.test(tid))
    reject("Estabelecimento inválido.", "invalid-argument");
  const tenant = db.doc(`tenants/${tid}`);
  // Operadores globais podem prestar suporte em qualquer destino; lojistas somente na própria loja.
  const platformOperator = (await import("./domain/platformOperator.js")).isPlatformOperator(req.auth.token);
  const initial = await tenant.collection("members").doc(req.auth.uid).get();
  meter.firestoreReads++;
  const initialMember = initial.data();
  const isOwner = initialMember?.active === true && initialMember?.role === "owner";
  if (!platformOperator && !isOwner)
    reject("Migração exclusiva do proprietário ou da administração da plataforma.", "permission-denied");
  const plan = migrationPlan(req.data?.payload?.input);
  return db.runTransaction(async (tx) => {
    const get = async (ref) => {
      const s = await tx.get(ref);
      meter.firestoreReads += s.docs ? Math.max(1, s.size) : 1;
      return s;
    };
    const [ts, ms] = await Promise.all([
      get(tenant), get(tenant.collection("members").doc(req.auth.uid)),
    ]);
    const settings = ts.data(), member = ms.data();
    const ownerAccess = member?.active === true && member.role === "owner" && settings?.ownerUid === req.auth.uid;
    if (!settings || settings.archived || (!platformOperator && !ownerAccess))
      reject("Sem acesso ao estabelecimento.", "permission-denied");
    if (settings.currency !== "BRL") reject("A origem usa reais. O destino deve estar em BRL.");
    meter.authorized = true;
    meter.tenantId = tid;
    meter.uid = req.auth.uid;
    const previous = settings.legacyMigration;
    if (previous && previous.hash !== plan.hash)
      reject("Esta loja já iniciou uma migração. Retome usando exatamente o mesmo arquivo JSON.");
    if (previous?.status === "completed")
      return { ok: true, completed: true, alreadyImported: true, processed: plan.documents.length, total: plan.documents.length, counts: plan.counts };
    if (!previous) {
      for (const name of ["products", "customers", "sales", "movements", "customerLedger", "entries"]) {
        const existing = await get(tenant.collection(name).limit(1));
        if (!existing.empty) reject("Importe em um estabelecimento novo, sem produtos, clientes, vendas ou lançamentos.");
      }
    }
    const cursor = previous?.cursor || 0;
    const batch = [];
    let bytes = 0;
    for (let i = cursor; i < plan.documents.length && batch.length < 100; i++) {
      const item = plan.documents[i];
      const size = Buffer.byteLength(JSON.stringify(item));
      if (batch.length && bytes + size > 500 * 1024) break;
      bytes += size;
      batch.push(item);
    }
    // Colisões não são sobrescritas, mesmo sob repetição/concorrência.
    for (const item of batch) {
      const exists = await get(tenant.collection(item.collection).doc(item.id));
      if (exists.exists) reject("Colisão inesperada no destino. Nenhum registro deste lote foi alterado.");
    }
    const processed = cursor + batch.length;
    const completed = processed === plan.documents.length;
    const startedAt = previous?.startedAt || new Date().toISOString();
    for (const { collection, id, data } of batch) {
      tx.create(tenant.collection(collection).doc(id), {
        ...data, date: data.date || startedAt,
        createdAt: data.historical ? data.date : startedAt,
        migrationHash: plan.hash,
      });
    }
    const job = {
      hash: plan.hash, sourceProjectId: "distribuidora-play-boy",
      cursor: processed, total: plan.documents.length,
      status: completed ? "completed" : "running", counts: plan.counts,
      warnings: plan.warnings, startedAt, actorUid: req.auth.uid,
      actorEmail: req.auth.token?.email || "",
      actorRole: platformOperator ? "platformOperator" : "owner",
      ...(completed ? { completedAt: new Date().toISOString() } : {}),
    };
    tx.set(tenant, { legacyMigration: job }, { merge: true });
    if (completed) tx.create(tenant.collection("imports").doc(plan.hash), {
      ...job, type: "company", createdAt: FieldValue.serverTimestamp(),
    });
    meter.firestoreWrites += batch.length + 1 + Number(completed);
    return { ok: true, completed, processed, total: plan.documents.length, counts: plan.counts };
  });
}
