import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

export const TENANT_DATA_COLLECTIONS = [
  "products", "customers", "suppliers", "sales", "movements", "entries",
  "employees", "customerLedger", "employeeLedger", "imports", "receipts", "tables", "menus", "serviceVisits", "appointments",
  "migrationState",
];
const BACKUP_COLLECTIONS = [
  "products", "customers", "suppliers", "sales", "movements", "entries",
  "employees", "customerLedger", "employeeLedger", "imports", "receipts", "tables", "menus",
  "properties", "serviceVisits", "appointments", "loyaltyVisits",
  "cashRegister", "cashRegisterHistory",
];
const BACKUP_SETTINGS = [
  "name", "sector", "sectors", "enabledModules", "currency", "locale", "salePolicy",
  "allowNegativeStock", "allowAnonymousCardPayments", "allowUninvoicedPurchases", "loginMethods", "location", "website",
  "tablesEnabled", "logoId", "publicSite", "productIcons", "productCategories",
  "requireVoiceProfile", "fontFamily", "accessibilityProfile", "backgroundColor", "accentColor", "appearanceThemes", "appearanceThemeId", "appearanceDefaultMode",
  "accountSlug", "storeSlug",
];
const PAGE_SIZE = 100;
const MAX_SELECTED_IDS = 5000;

function fail(message, code = "failed-precondition") {
  throw new HttpsError(code, message);
}
function validTenantId(value) {
  return typeof value === "string" && /^[\w-]{1,128}$/.test(value);
}
function collectionName(value) {
  if (!TENANT_DATA_COLLECTIONS.includes(value))
    fail("Tabela não permitida para limpeza.", "invalid-argument");
  return value;
}
function displayLabel(data, id) {
  const value = data.name || data.description || data.product || data.email ||
    data.nickname || data.title || data.customerName || data.supplierName;
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 180) : id;
}
async function authorizeOwner(db, req, meter) {
  if (!req.auth) fail("Entre na sua conta.", "unauthenticated");
  const tid = req.data?.tenantId;
  if (!validTenantId(tid)) fail("Estabelecimento inválido.", "invalid-argument");
  const tenant = db.doc("tenants/" + tid);
  const [ts, ms] = await Promise.all([
    tenant.get(),
    tenant.collection("members").doc(req.auth.uid).get(),
  ]);
  meter.firestoreReads += 2;
  const settings = ts.data(), member = ms.data();
  if (!settings || settings.archived || settings.ownerUid !== req.auth.uid ||
      member?.active !== true || member.role !== "owner")
    fail("A limpeza de dados é exclusiva do proprietário deste estabelecimento.", "permission-denied");
  meter.authorized = true;
  meter.tenantId = tid;
  meter.uid = req.auth.uid;
  return { tenant, tid, uid: req.auth.uid, settings };
}
async function collectionCount(ref, meter) {
  const snap = await ref.count().get();
  meter.firestoreReads++;
  return snap.data().count || 0;
}
function deleteEmployeeLinks(writer, db, tenant, doc, ownerUid, pending) {
  const employeeUid = doc.get("uid") || doc.id;
  if (employeeUid && employeeUid !== ownerUid) {
    pending.push(writer.delete(tenant.collection("members").doc(employeeUid)));
    pending.push(writer.delete(db.doc("users/" + employeeUid + "/tenants/" + tenant.id)));
  }
}
async function deleteCollection(db, tenant, uid, name, selection, meter) {
  const ref = tenant.collection(name);
  const mode = selection?.mode || "all";
  if (!["all", "none", "selected", "except"].includes(mode))
    fail("Seleção inválida para " + name + ".", "invalid-argument");
  const ids = selection?.ids || [];
  if (!Array.isArray(ids) || ids.length > MAX_SELECTED_IDS ||
      ids.some((id) => typeof id !== "string" || !id || id.includes("/")))
    fail("Lista de registros inválida para " + name + ".", "invalid-argument");
  if (mode === "none" || (mode === "selected" && !ids.length)) return 0;
  const excluded = new Set(ids);
  const writer = db.bulkWriter();
  writer.onWriteError((error) => error.failedAttempts < 3);
  const pending = [];
  let deleted = 0;
  let writerClosed = false;
  const remove = async (doc) => {
    if (name === "employees") {
      const employeeUid = doc.get("uid") || doc.id;
      if (employeeUid === uid) return; // Nunca remove o cadastro associado ao proprietário.
      deleteEmployeeLinks(writer, db, tenant, doc, uid, pending);
    }
    pending.push(writer.delete(doc.ref));
    deleted++;
  };
  try {
    if (mode === "selected") {
      for (let i = 0; i < ids.length; i += 100) {
        const refs = ids.slice(i, i + 100).map((id) => ref.doc(id));
        const docs = await db.getAll(...refs);
        meter.firestoreReads += docs.length;
        for (const doc of docs) if (doc.exists) await remove(doc);
      }
    } else {
      let cursor = null;
      while (true) {
        let query = ref.orderBy(FieldPath.documentId()).limit(400);
        if (cursor) query = query.startAfter(cursor);
        const page = await query.get();
        meter.firestoreReads += Math.max(1, page.size);
        if (!page.size) break;
        for (const doc of page.docs) {
          cursor = doc.id;
          if (mode === "except" && excluded.has(doc.id)) continue;
          await remove(doc);
        }
        if (page.size < 400) break;
      }
    }
    writerClosed = true;
    await writer.close();
    await Promise.all(pending);
    meter.firestoreWrites += deleted * (name === "employees" ? 3 : 1);
  } catch (error) {
    if (!writerClosed) {
      await writer.close().catch(() => {});
    }
    await Promise.allSettled(pending);
    throw error;
  }
  return deleted;
}

/** Resumo, paginação e exclusão permanente com autorização de proprietário no servidor. */
export async function tenantData(db, req, meter) {
  const { tenant, tid, uid, settings } = await authorizeOwner(db, req, meter);
  const action = req.data?.action;
  if (action === "backupInfo") {
    return {
      tenantId: tid, name: settings.name, revision: Number(settings.workspaceRevision) || 0,
      settings: Object.fromEntries(BACKUP_SETTINGS.filter((key) => settings[key] !== undefined).map((key) => [key, settings[key]])),
    };
  }
  if (action === "backupPage") {
    const name = req.data?.collection, cursor = req.data?.cursor;
    if (!BACKUP_COLLECTIONS.includes(name) || (cursor != null && !validTenantId(cursor)))
      fail("Página de backup inválida.", "invalid-argument");
    let query = tenant.collection(name).orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    meter.firestoreReads += Math.max(1, page.size);
    return {
      records: page.docs.map((doc) => {
        const record = doc.data();
        if (name !== "employees") return { ...record, id: doc.id };
        const { password: _password, credential: _credential, hasLocalPassword: _localPassword,
          voiceProfile: _voiceProfile, voiceConsent: _voiceConsent, uid: _uid, ...safe } = record;
        return { ...safe, id: doc.id };
      }),
      nextCursor: page.size === PAGE_SIZE ? page.docs.at(-1).id : null,
    };
  }
  if (action === "summary") {
    const counts = await Promise.all(TENANT_DATA_COLLECTIONS.map(async (name) => {
      if (name === "migrationState") {
        const snapshot = await tenant.get();
        meter.firestoreReads++;
        return [name, snapshot.get("legacyMigration") ? 1 : 0];
      }
      return [name, await collectionCount(tenant.collection(name), meter)];
    }));
    const result = Object.fromEntries(counts);
    return { tenantId: tid, counts: result };
  }
  if (action === "page") {
    const name = collectionName(req.data?.collection);
    if (name === "migrationState") {
      const snap = await tenant.get();
      meter.firestoreReads++;
      const value = snap.get("legacyMigration");
      return {
        collection: name,
        total: value ? 1 : 0,
        records: value ? [{ id: "legacyMigration", label: "Estado e cursor da importação", date: value.completedAt || value.startedAt || "" }] : [],
        nextCursor: null,
      };
    }
    const cursor = req.data?.cursor;
    if (cursor != null && (typeof cursor !== "string" || !cursor || cursor.includes("/")))
      fail("Cursor inválido.", "invalid-argument");
    let query = tenant.collection(name).orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    if (cursor) query = query.startAfter(cursor);
    const [page, total] = await Promise.all([
      query.get(),
      collectionCount(tenant.collection(name), meter),
    ]);
    meter.firestoreReads += Math.max(1, page.size);
    return {
      collection: name,
      total,
      records: page.docs.map((doc) => ({
        id: doc.id,
        label: displayLabel(doc.data(), doc.id),
        date: doc.get("date") || doc.get("createdAt") || "",
      })),
      nextCursor: page.size === PAGE_SIZE ? page.docs.at(-1).id : null,
    };
  }
  if (action === "delete") {
    if (req.data?.confirmation !== "APAGAR DADOS")
      fail("Confirmação de segurança inválida.", "invalid-argument");
    const selections = req.data?.selections;
    if (!selections || typeof selections !== "object" || Array.isArray(selections))
      fail("Selecione ao menos uma tabela.", "invalid-argument");
    const names = Object.keys(selections);
    if (!names.length || names.some((name) => !TENANT_DATA_COLLECTIONS.includes(name)))
      fail("Seleção de tabelas inválida.", "invalid-argument");
    const deleted = {};
    for (const name of names) {
      if (name === "migrationState") {
        const mode = selections[name]?.mode || "all";
        const ids = Array.isArray(selections[name]?.ids) ? selections[name].ids : [];
        if (mode === "all" || (mode === "except" && !ids.includes("legacyMigration")) ||
          (mode === "selected" && ids.includes("legacyMigration"))) {
          const snap = await tenant.get();
          meter.firestoreReads++;
          if (snap.get("legacyMigration")) {
            await tenant.update({ legacyMigration: FieldValue.delete() });
            meter.firestoreWrites++;
            deleted[name] = 1;
          } else deleted[name] = 0;
        } else deleted[name] = 0;
      } else {
        deleted[name] = await deleteCollection(db, tenant, uid, name, selections[name], meter);
      }
    }
    await tenant.collection("audit").add({
      action: "tenantData.delete",
      actorUid: uid,
      tenantId: tid,
      deleted,
      createdAt: FieldValue.serverTimestamp(),
    });
    await tenant.update({ workspaceRevision: FieldValue.increment(1) });
    meter.firestoreWrites += 2;
    return { ok: true, deleted, total: Object.values(deleted).reduce((sum, value) => sum + value, 0) };
  }
  fail("Ação de gerenciamento de dados desconhecida.", "invalid-argument");
}

