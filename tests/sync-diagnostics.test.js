import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { collectSyncDiagnostics, noteSyncEvent } from "../src/application/syncDiagnostics.js";
import { queueCommand, queueItems, flushQueue } from "../src/application/offlineSync.js";
import { queueItems as readQueue, folderStatus, deviceSyncStatus } from "../src/application/syncStatus.js";
import { setManualOffline } from "../src/application/connectionMode.js";
import { syncStore } from "../src/infrastructure/syncStore.js";
import { LEGACY_CONFLICT_MESSAGE } from "../functions/src/domain/productEditConflict.js";

test("diagnóstico lê fila e backup existentes em modo offline, isolando usuário e empresa", async (t) => {
  const uid = "diagnostic-user", tenant = "diagnostic-tenant";
  const backupAt = "2026-01-01T12:00:00.000Z";
  const backup = { at: backupAt, revision: 12 };
  await syncStore.put("device-status:" + uid + ":" + tenant, backup);
  await syncStore.put("sync-prefs:" + uid + ":" + tenant, { cache: true, folder: true });
  await queueCommand(uid, tenant, "supplier", { name: "private supplier" });
  await queueCommand(uid, tenant, "product", { id: "private-id", name: "private product" });
  await queueCommand(uid, tenant, "sale", { name: "private sale" });
  await queueCommand("other-user", tenant, "supplier", {});
  await queueCommand(uid, "other-tenant", "supplier", {});
  await flushQueue(uid, tenant, async (item) => {
    if (item.action === "product") throw Object.assign(Error(LEGACY_CONFLICT_MESSAGE), { code: "functions/failed-precondition" });
    return { ok: true };
  }, () => uid);
  noteSyncEvent(uid, tenant, "catalog", "ok", { count: 55, revision: 12 });
  noteSyncEvent("other-user", tenant, "catalog", "ok", { count: 999, revision: 999 });
  setManualOffline(true);
  t.after(() => setManualOffline(false));

  assert.equal(queueItems, readQueue);
  const before = await queueItems(uid, tenant);
  assert.deepEqual(before.map(item => item.status), ["synced", "failed", "pending"]);
  const report = await collectSyncDiagnostics(uid, tenant);
  assert.equal(report.connection, "manual");
  assert.equal(report.pending, 1);
  assert.equal(report.failed, 1);
  assert.equal(report.firstFailure.action, "product");
  assert.equal(report.firstFailure.code, "failed-precondition");
  assert.equal(report.firstFailure.revisionConflict, true);
  assert.equal(report.backupAt, backupAt);
  assert.equal(report.folderPermission, "missing");
  assert.equal(report.catalogCount, 55);
  assert.equal(report.catalogRevision, 12);
  assert.equal(report.events.find(event => event.stage === "queue").code, "failed-precondition");
  assert.ok(!JSON.stringify(report).includes("private"));
  assert.deepEqual(await queueItems(uid, tenant), before);
  assert.deepEqual(await deviceSyncStatus(uid, tenant), backup);
  assert.equal(await deviceSyncStatus("other-user", tenant), null);
  assert.deepEqual((await syncStore.get("sync-prefs:" + uid + ":" + tenant)).value, { cache: true, folder: true });
  assert.equal((await collectSyncDiagnostics("other-user", tenant)).pending, 1);
  assert.equal((await collectSyncDiagnostics(uid, "other-tenant")).catalogCount, null);
});

test("consulta de pasta não solicita permissão nem altera o armazenamento; falhas ficam no diagnóstico", async (t) => {
  const uid = "folder-user", tenant = "folder-tenant";
  let permission = "prompt";
  const handle = { name: "private-folder", queryPermission: async (options) => {
    assert.deepEqual(options, { mode: "readwrite" });
    if (permission === "error") throw Error("private path");
    return permission;
  } };
  const get = syncStore.get;
  t.mock.method(syncStore, "get", (key) => key === "folder:" + uid + ":" + tenant
    ? Promise.resolve({ key, value: handle }) : get(key));
  for (const state of ["prompt", "denied", "granted"]) {
    permission = state;
    assert.deepEqual(await folderStatus(uid, tenant), { name: "private-folder", permission: state });
    const report = await collectSyncDiagnostics(uid, tenant);
    assert.equal(report.folderPermission, state);
    assert.ok(!JSON.stringify(report).includes("private-folder"));
  }
  permission = "error";
  assert.equal((await collectSyncDiagnostics(uid, tenant)).folderPermission, "unknown");
  assert.deepEqual(await folderStatus(uid, "other-tenant"), { name: "", permission: "missing" });
});
