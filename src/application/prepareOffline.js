import { syncStore } from "../infrastructure/syncStore.js";
import { bundleKey } from "./offlineWorkspace.js";
import { connectionState, withDeadline } from "./connectionMode.js";

const progress = (detail) => globalThis.dispatchEvent?.(new CustomEvent("orbita:offline-preparation", { detail }));
const running = new Map();
export function prepareOfflineWorkspace(uid, tenant, call, currentUid, force = false, prepareMedia = async () => 0) {
  const key = bundleKey(uid,tenant);
  if (running.has(key)) return running.get(key);
  const task = (async () => {
    if (connectionState() !== "online") return false;
    const request = async (data) => (await withDeadline(call({ tenantId:tenant, ...data }), 12000)).data;
    const info = await request({ page:"offline" });
    const previous = (await syncStore.get(key))?.value;
    if (!force && previous?.revision === info.revision && previous?.accessSignature === info.accessSignature && !previous?.mediaFailures) return true;
    const data = {};
    let count = 0;
    progress({ uid, tenant, status:"preparing", count });
    for (const collection of info.collections) {
      data[collection] = [];
      let cursor = null;
      do {
        if (currentUid() !== uid || connectionState() !== "online") return false;
        const page = await request({ page:"offline", collection, cursor });
        if (page.revision !== info.revision || page.accessSignature !== info.accessSignature) throw Error("Os dados mudaram durante a preparação. Tente novamente.");
        data[collection].push(...page.records);
        count += page.records.length;
        cursor = page.nextCursor;
        progress({ uid, tenant, status:"preparing", count });
      } while (cursor);
    }
    const overview = await request({ page:"overview" });
    if (overview.revision !== info.revision) throw Error("Os dados mudaram durante a preparação. Tente novamente.");
    if (currentUid() !== uid || connectionState() !== "online") return false;
    const mediaFailures = await prepareMedia(tenant,uid,{ ...data, settings:info.settings });
    if (currentUid() !== uid || connectionState() !== "online") return false;
    await syncStore.put(key, { tenantId:tenant, revision:info.revision, settings:info.settings, mediaFailures,
      subscription:info.subscription, accessSignature:info.accessSignature, overview:overview.overview, data, preparedAt:new Date().toISOString() });
    progress({ uid, tenant, status:mediaFailures ? "partial" : "ready", count, mediaFailures });
    return true;
  })().catch(error => { progress({ uid, tenant, status:"failed", error:error.message }); throw error; })
    .finally(() => running.delete(key));
  running.set(key,task);
  return task;
}
