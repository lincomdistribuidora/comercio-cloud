import { syncStore } from "../infrastructure/syncStore.js";
import { diagnosticCode, sanitizeSyncDiagnostics } from "../../functions/src/domain/supportDiagnostics.js";
import { isProductReviewable } from "../../functions/src/domain/productEditConflict.js";
import { connectionState } from "./connectionMode.js";
import packageJson from "../../package.json" with { type: "json" };

const key = (uid, tenant, stage) => `diagnostic:${uid}:${tenant}:${stage}`;
const stages = ["catalog", "queue", "backup", "folder", "media"];
export function noteSyncEvent(uid, tenant, stage, errorCode = "ok", extra = {}) {
  if (!uid || !tenant || !stages.includes(stage)) return;
  // Only fixed technical metadata; no error text, payload, identities or paths.
  void syncStore.put(key(uid, tenant, stage), {
    stage, code: diagnosticCode(errorCode), at: new Date().toISOString(),
    ...(stage === "catalog" ? { count: extra.count, revision: extra.revision } : {}),
  }).catch(() => {});
}
export async function collectSyncDiagnostics(uid, tenant) {
  const { queueItems } = await import("./offlineSync.js");
  const { folderStatus, deviceSyncStatus } = await import("./deviceSync.js");
  const [items, folder, backup, ...records] = await Promise.all([
    queueItems(uid, tenant).catch(() => null),
    folderStatus(uid, tenant).catch(() => null),
    deviceSyncStatus(uid, tenant).catch(() => null),
    ...stages.map(stage => syncStore.get(key(uid, tenant, stage)).catch(() => null)),
  ]);
  const events = records.map(record => record?.value).filter(Boolean);
  const catalog = events.find(event => event.stage === "catalog");
  const first = items?.find(item => item.status === "failed");
  return sanitizeSyncDiagnostics({
    version: packageJson.version, capturedAt: new Date().toISOString(), connection: connectionState(),
    browserOnline: globalThis.navigator?.onLine !== false,
    pending: items?.filter(item => item.status === "pending").length,
    failed: items?.filter(item => item.status === "failed").length,
    firstFailure: first ? { action:first.action, code:first.errorCode, createdAt:first.createdAt,
      revisionConflict:isProductReviewable(first) } : null,
    folderPermission: folder?.permission, backupAt: backup?.at,
    catalogCount: catalog?.count, catalogRevision: catalog?.revision, events,
  });
}
