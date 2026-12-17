import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const enabled = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const requireFunctions = createRequire(new URL("../functions/package.json", import.meta.url));
test("Firebase emulado: reenvio não duplica fornecedor e arquivamento respeita o dono", { skip: !enabled }, async () => {
  process.env.GCLOUD_PROJECT = "demo-orbita";
  const backend = await import("../functions/src/index.js");
  const db = requireFunctions("firebase-admin/firestore").getFirestore();
  const auth = { uid: "offline-owner-" + randomUUID(), token: { name: "Dono" } };
  const tenantId = await backend.command.run({ auth, data: { action: "onboard", payload: { name: "Teste offline" } } });
  const commandId = randomUUID();
  const data = { tenantId, action: "supplier", payload: { name: "Fornecedor" }, commandId, actorUid: auth.uid };
  await backend.command.run({ auth, data });
  await backend.command.run({ auth, data });
  const suppliers = db.collection("tenants").doc(tenantId).collection("suppliers");
  const snapshot = await suppliers.get();
  assert.equal(snapshot.size, 1);
  const id = snapshot.docs[0].id;
  await assert.rejects(backend.command.run({ auth, data: { ...data, payload: { name: "Alterado" } } }));
  await backend.command.run({ auth, data: {
    tenantId, action: "deleteItem", payload: { collection: "suppliers", id },
    commandId: randomUUID(), actorUid: auth.uid,
  } });
  assert.equal((await suppliers.doc(id).get()).get("archived"), true);
  await assert.rejects(backend.command.run({
    auth: { uid: "other", token: {} },
    data: { ...data, commandId: randomUUID() },
  }));
  const info = await backend.tenantData.run({ auth, data: { tenantId, action: "backupInfo" } });
  assert.equal(info.tenantId, tenantId);
  assert.equal(info.settings.ownerUid, undefined);
  const page = await backend.tenantData.run({ auth, data: { tenantId, action: "backupPage", collection: "suppliers" } });
  assert.equal(page.records[0].id, id);
});
