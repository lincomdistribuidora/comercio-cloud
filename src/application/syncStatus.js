import { syncStore } from "../infrastructure/syncStore.js";

// Consultas locais compartilhadas: não dependem dos executores de sincronização
// nem do Firebase. Preservam as chaves usadas pelos gravadores existentes.
export const queueScope = (uid, tenantId) => `${uid}:${tenantId}`;
export const deviceSyncKey = (kind, uid, tenant) => `${kind}:${uid}:${tenant}`;

export async function queueItems(uid, tenantId) {
  return (await syncStore.all()).filter((r) => r.scope === queueScope(uid, tenantId));
}
export async function folderStatus(uid, tenant) {
  const handle = (await syncStore.get(deviceSyncKey("folder", uid, tenant)))?.value;
  if (!handle) return { name: "", permission: "missing" };
  return { name: handle.name, permission: await handle.queryPermission({ mode: "readwrite" }) };
}
export async function deviceSyncStatus(uid, tenant) {
  return (await syncStore.get(deviceSyncKey("device-status", uid, tenant)))?.value || null;
}
