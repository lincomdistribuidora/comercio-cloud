import { noteSyncEvent } from "./syncDiagnostics.js";
import { syncStore } from "../infrastructure/syncStore.js";
import { isNetworkFailure, offlineEnabledKey, queueItems } from "./offlineSync.js";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore.js";
import { offlineMediaStore } from "../infrastructure/offlineMediaStore.js";
import { exportFolder } from "./folderExport.js";
import { connectionState } from "./connectionMode.js";
import { readFolderBackup } from "../infrastructure/folderReader.js";

const key = (kind, uid, tenant) => `${kind}:${uid}:${tenant}`;
const defaults = { cache: true, folder: false };
export async function syncPreferences(uid, tenant) {
  return { ...defaults, ...(await syncStore.get(offlineEnabledKey(uid, tenant)))?.value };
}
export async function saveSyncPreferences(uid, tenant, preferences) {
  await syncStore.put(offlineEnabledKey(uid, tenant), { cache: preferences.cache === true, folder: preferences.folder === true });
  if (!preferences.cache) {
    await syncStore.delete(key("snapshot", uid, tenant));
    await syncStore.delete(`offline-workspace:${uid}:${tenant}`);
  }
  if (!preferences.cache && !preferences.folder) {
    for (const item of await offlineMediaStore.list(uid,tenant)) {
      if (item.status === "saved") await offlineMediaStore.remove(uid,tenant,item.category,item.scopeId,item.id);
    }
    await syncStore.delete(key("media-revision",uid,tenant));
  }
  globalThis.dispatchEvent?.(new Event("orbita:device-sync-settings"));
}
export async function selectSyncFolder(uid, tenant) {
  if (!globalThis.showDirectoryPicker) throw Error("Este navegador não permite selecionar uma pasta. Use o Chrome ou Edge no computador.");
  const handle = await globalThis.showDirectoryPicker({ mode: "readwrite", id: "orbita-backup" });
  if (await handle.requestPermission({ mode: "readwrite" }) !== "granted") throw Error("Permissão da pasta não concedida.");
  await syncStore.put(key("folder", uid, tenant), handle);
  const preferences = await syncPreferences(uid, tenant);
  await saveSyncPreferences(uid, tenant, { ...preferences, folder: true });
  return handle.name;
}
export async function grantSyncFolder(uid, tenant) {
  const handle = (await syncStore.get(key("folder", uid, tenant)))?.value;
  if (!handle || await handle.requestPermission({ mode: "readwrite" }) !== "granted")
    throw Error("Permissão da pasta não concedida.");
  globalThis.dispatchEvent?.(new Event("orbita:device-sync-settings"));
}
export async function folderStatus(uid, tenant) {
  const handle = (await syncStore.get(key("folder", uid, tenant)))?.value;
  if (!handle) return { name: "", permission: "missing" };
  return { name: handle.name, permission: await handle.queryPermission({ mode: "readwrite" }) };
}
export async function readDeviceBackup(uid, tenant) {
  const prefs = await syncPreferences(uid, tenant);
  const cached = prefs.cache && (await syncStore.get(key("snapshot", uid, tenant)))?.value;
  if (cached?.source?.tenantId === tenant) return cached;
  return prefs.folder ? readFolderBackup(uid,tenant) : null;
}
const running = new Map();
export function syncDevice(uid, tenant, repository, force = false) {
  const scope = key("device", uid, tenant);
  if (running.has(scope)) return running.get(scope);
  const task = (async () => {
    if (repository.currentUid() !== uid) return;
    const prefs = await syncPreferences(uid, tenant);
    if (!prefs.cache && !prefs.folder) return;
    let backup = await readDeviceBackup(uid, tenant);
    if (connectionState() === "online") {
      try {
        const info = await repository.backupInfo(tenant);
        if (force || !backup || backup.source?.revision !== info.revision) {
          backup = await repository.exportBackup(tenant);
          if (repository.currentUid() !== uid) return;
          if (prefs.cache) await syncStore.put(key("snapshot", uid, tenant), backup);
        }
      } catch (error) {
        if (!isNetworkFailure(error) || !backup) throw error;
      }
    }
    if (!backup || repository.currentUid() !== uid) return;
    if (connectionState() === "online") {
      const mediaRevision = (await syncStore.get(key("media-revision", uid, tenant)))?.value;
      if (force || mediaRevision !== backup.source.revision) {
        await firebaseMediaStore.cacheAll(tenant, backup);
        if (repository.currentUid() !== uid) return;
        await syncStore.put(key("media-revision", uid, tenant), backup.source.revision);
      }
    }
    const media = await offlineMediaStore.list(uid, tenant);
    const pendingOperations = (await queueItems(uid, tenant)).filter((item) => item.status !== "synced")
      .map(({ commandId, action, payload, baseRevision, createdAt, status, error }) => ({ commandId, action, payload, baseRevision, createdAt, status, error }));
    if (prefs.folder) {
      const handle = (await syncStore.get(key("folder", uid, tenant)))?.value;
      if (!handle || await handle.queryPermission({ mode: "readwrite" }) !== "granted")
        {
          noteSyncEvent(uid, tenant, "folder", "folder-permission");
          throw Object.assign(Error("Autorize novamente o acesso à pasta para atualizar o JSON."), { code: "folder-permission" });
        }
      const signature = JSON.stringify([backup.source.revision, pendingOperations,
        media.map(({ id, category, scopeId, status }) => [id, category, scopeId, status])]);
      const previous = (await syncStore.get(key("file-signature", uid, tenant)))?.value;
      if (force || previous !== signature) {
        await exportFolder(handle, backup, pendingOperations, media);
        await syncStore.put(key("file-signature", uid, tenant), signature);
        noteSyncEvent(uid, tenant, "folder");
      }
    }
    noteSyncEvent(uid, tenant, "backup");
    await syncStore.put(key("device-status", uid, tenant), { at: new Date().toISOString(), revision: backup.source.revision });
  })().catch(async (error) => {
    if (error.code !== "folder-permission") noteSyncEvent(uid, tenant, "backup", error.code || "unknown");
    const statusKey = key("device-status",uid,tenant);
    const previous = (await syncStore.get(statusKey))?.value || {};
    await syncStore.put(statusKey, { ...previous, error:error.message });
    throw error;
  }).finally(() => running.delete(scope));
  running.set(scope, task);
  return task;
}
export async function deviceSyncStatus(uid, tenant) {
  return (await syncStore.get(key("device-status", uid, tenant)))?.value || null;
}
