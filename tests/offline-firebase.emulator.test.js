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

test("Firebase emulado: revisão do produto ignora escritas alheias, mas protege edição e contagem", { skip: !enabled }, async () => {
  process.env.GCLOUD_PROJECT = "demo-orbita";
  const backend = await import("../functions/src/index.js");
  const { productEditSnapshot } = await import("../functions/src/domain/productEditConflict.js");
  const db = requireFunctions("firebase-admin/firestore").getFirestore();
  const auth = { uid:"product-review-"+randomUUID(), token:{name:"Dono"} };
  const tenantId = await backend.command.run({auth,data:{action:"onboard",payload:{name:"Revisão de produto",sector:"distributor"}}});
  const tenant=db.collection("tenants").doc(tenantId);
  const run=(action,payload,baseRevision)=>backend.command.run({auth,data:{tenantId,action,payload,actorUid:auth.uid,commandId:randomUUID(),baseRevision}});
  const productId=randomUUID();
  await run("product",{id:productId,name:"Original",price:100,cost:50,packSize:1});
  const ref=tenant.collection("products").doc(productId);
  const old=(await ref.get()).data(), baseRevision=(await tenant.get()).get("workspaceRevision");
  await run("supplier",{name:"Outro registro"});
  await assert.rejects(run("product",{id:productId,name:"Legado",price:120},baseRevision), /empresa mudou/);
  await run("product",{id:productId,name:"Revisado",price:120,baseProduct:productEditSnapshot(old)},baseRevision);
  assert.equal((await ref.get()).get("name"),"Revisado");
  await assert.rejects(run("product",{id:productId,name:"Antigo",price:130,baseProduct:productEditSnapshot(old)},baseRevision), /produto mudou/);
});

test("Firebase emulado: somente o solicitante autoriza, captura e diagnóstico não entram na listagem, revogação bloqueia", { skip: !enabled }, async () => {
  process.env.GCLOUD_PROJECT = "demo-orbita";
  const backend = await import("../functions/src/index.js");
  const auth = { uid:"assist-client-"+randomUUID(), token:{name:"Dono"} };
  const admin = { uid:"assist-admin", token:{email:"yuri.takeo.miyazaki@gmail.com",email_verified:true} };
  const tenantId=await backend.command.run({auth,data:{action:"onboard",payload:{name:"Suporte teste"}}});
  const call=(who,action,extra={})=>backend.supportTickets.run({auth:who,data:{action,...extra}});
  const { id:ticketId }=await call(auth,"create",{tenantId,type:"existing_issue",title:"Teste assistido",priority:"normal",category:"Teste",description:"Sem dados reais"});
  const grant={ticketId,consent:true,scopes:["diagnostics","guided"],pages:["sales"],minutes:15};
  await assert.rejects(call(admin,"assistGrant",grant));
  await call(auth,"assistGrant",grant);
  await call(auth,"assistDiagnostic",{ticketId,page:"sales",diagnostics:{pending:53,failed:1}});
  assert.equal((await call(admin,"assistRead",{ticketId})).session.diagnostics.content.pending,53);
  const row=(await call(admin,"list")).tickets.find(row=>row.id===ticketId);
  assert.equal(row.assistance,undefined);
  await call(admin,"assistRequest",{ticketId,page:"sales",operation:"refreshCatalog"});
  const request=(await call(auth,"assistRead",{ticketId})).session.request;
  await assert.rejects(call(admin,"assistAccept",{ticketId,requestId:request.id}));
  await call(auth,"assistAccept",{ticketId,requestId:request.id});
  await call(auth,"assistResult",{ticketId,requestId:request.id,result:{code:"ok",count:13}});
  await call(auth,"assistRevoke",{ticketId});
  assert.equal((await call(admin,"assistRead",{ticketId})).session.diagnostics,undefined);
  await assert.rejects(call(admin,"assistRequest",{ticketId,page:"sales",operation:"refreshCatalog"}));
});
