import { OFFLINE_COMMANDS } from "./offlineCommands.js";
const stages = ["catalog", "queue", "backup", "folder", "media"];
const codes = ["ok", "unavailable", "deadline-exceeded", "permission-denied", "unauthenticated",
  "failed-precondition", "invalid-argument", "not-found", "already-exists", "resource-exhausted",
  "internal", "aborted", "network-request-failed", "folder-permission", "unknown"];
export function diagnosticCode(code) {
  const value = String(code || "").split("/").at(-1);
  return codes.includes(value) ? value : "unknown";
}
const count = value => Number.isSafeInteger(value) && value >= 0 ? Math.min(value, 1000000) : null;
const date = value => typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) ? value : null;
export function sanitizeSyncDiagnostics(raw) {
  const value = raw && typeof raw === "object" ? raw : {};
  const first = value.firstFailure;
  return {
    version: typeof value.version === "string" && /^\d+\.\d+\.\d+$/.test(value.version) ? value.version : "",
    capturedAt: date(value.capturedAt),
    connection: ["online","offline","manual"].includes(value.connection) ? value.connection : "unknown",
    browserOnline: value.browserOnline === true,
    pending: count(value.pending), failed: count(value.failed),
    firstFailure: first && OFFLINE_COMMANDS.has(first.action) ? {
      action: first.action, code: diagnosticCode(first.code), createdAt: date(first.createdAt),
      revisionConflict: first.revisionConflict === true,
    } : null,
    folderPermission: ["granted","denied","prompt","missing"].includes(value.folderPermission) ? value.folderPermission : "unknown",
    backupAt: date(value.backupAt), catalogCount: count(value.catalogCount), catalogRevision: count(value.catalogRevision),
    events: stages.flatMap(stage => {
      const event = (Array.isArray(value.events) ? value.events : []).find(event => event?.stage === stage);
      return event ? [{ stage, code: diagnosticCode(event.code), at: date(event.at) }] : [];
    }),
  };
}
