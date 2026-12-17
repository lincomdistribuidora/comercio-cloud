import { syncTransaction } from "./syncStore.js";

// Blobs pendentes não são removidos pelo cache de miniaturas.
const prefix = (uid, tenant) => JSON.stringify(["media", uid, tenant]).slice(0, -1) + ",";
const key = (uid, tenant, category, scope, id) => prefix(uid, tenant) + JSON.stringify([category, scope || "", id]) + "]";
const get = (k) => syncTransaction("meta", "readonly", (s) => s.get(k));
const put = (k, value) => syncTransaction("meta", "readwrite", (s) => s.put({ key: k, value }));
const remove = (k) => syncTransaction("meta", "readwrite", (s) => s.delete(k));
export const offlineMediaStore = {
  async get(uid, tenant, category, scope, id) {
    return (await get(key(uid, tenant, category, scope, id)))?.value || null;
  },
  async put(uid, tenant, item) {
    await put(key(uid, tenant, item.category, item.scopeId, item.id), item);
  },
  async remove(uid, tenant, category, scope, id) {
    await remove(key(uid, tenant, category, scope, id));
  },
  async list(uid, tenant) {
    const rows = await syncTransaction("meta", "readonly", (s) => s.getAll());
    return rows.filter((row) => row.key.startsWith(prefix(uid, tenant))).map((row) => row.value);
  },
};
