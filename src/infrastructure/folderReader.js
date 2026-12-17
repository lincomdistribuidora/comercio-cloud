import { syncStore } from "./syncStore.js";
const safeTenant = (tenant) => String(tenant).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0,100);
async function folder(uid, tenant) {
  const prefs = (await syncStore.get(`sync-prefs:${uid}:${tenant}`))?.value;
  if (!prefs?.folder) return null;
  const handle = (await syncStore.get(`folder:${uid}:${tenant}`))?.value;
  if (!handle || await handle.queryPermission({ mode:"read" }) !== "granted") return null;
  return handle.getDirectoryHandle("orbita-" + safeTenant(tenant));
}
export async function readFolderBackup(uid, tenant) {
  try {
    const root = await folder(uid,tenant);
    if (!root) return null;
    const file = await (await root.getFileHandle("dados.json")).getFile();
    const backup = JSON.parse(await file.text());
    return backup.format === "orbita-backup-v1" && backup.source?.tenantId === tenant ? backup : null;
  } catch { return null; }
}
export async function readFolderMedia(uid, tenant, category, scope, id) {
  try {
    const root = await folder(uid,tenant);
    if (!root) return null;
    const file = await (await root.getFileHandle("dados.json")).getFile();
    const backup = JSON.parse(await file.text());
    if (backup.source?.tenantId !== tenant || !Array.isArray(backup.media)) return null;
    const item = backup.media.find(m => m.id === id && m.category === category && (m.scopeId || "") === (scope || ""));
    if (!item || !/^midias\/[^/\\]+$/.test(item.file) || item.file.includes("..")) return null;
    const photos = await root.getDirectoryHandle("midias");
    return (await photos.getFileHandle(item.file.slice(7))).getFile();
  } catch { return null; }
}
