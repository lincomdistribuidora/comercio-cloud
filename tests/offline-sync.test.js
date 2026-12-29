import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { queueCommand, queueItems, flushQueue, retryQueueItem, discardQueueItem } from "../src/application/offlineSync.js";
import { projectPendingArchives } from "../src/domain/offlineProjection.js";
import { validCommandId } from "../functions/src/domain/offlineCommands.js";

test("fila persiste, isola usuários e preserva a ordem após falha de rede", async () => {
  const first = await queueCommand("u1", "t1", "supplier", { name: "A" });
  await queueCommand("u1", "t1", "supplier", { name: "B" });
  await queueCommand("u2", "t1", "supplier", { name: "Outro" });
  const before = await queueItems("u1", "t1");
  assert.equal(before.length, 2);
  assert.ok(validCommandId(before[0].commandId));
  assert.equal((await queueItems("u2", "t1")).length, 1);
  await flushQueue("u1", "t1", async () => { throw { code: "functions/unavailable" }; }, () => "u1");
  assert.equal((await queueItems("u1", "t1"))[0].status, "pending");
  const sent = [];
  await flushQueue("u1", "t1", async (item) => { sent.push(item.payload.name); return { ok: true }; }, () => "u1");
  assert.deepEqual(sent, ["A", "B"]);
  assert.equal((await queueItems("u1", "t1"))[0].seq, first);
  assert.equal((await queueItems("u1", "t1"))[0].status, "synced");
  assert.equal((await queueItems("u2", "t1"))[0].status, "pending");
});

test("falha de validação bloqueia a fila até decisão explícita", async () => {
  const seq = await queueCommand("u3", "t2", "deleteItem", { collection: "suppliers", id: "s1" });
  await queueCommand("u3", "t2", "supplier", { name: "B" });
  await flushQueue("u3", "t2", async () => { throw Error("Sem permissão"); }, () => "u3");
  assert.deepEqual((await queueItems("u3", "t2")).map((r) => r.status), ["failed", "pending"]);
  await assert.rejects(() => retryQueueItem("outro", "t2", seq));
  await retryQueueItem("u3", "t2", seq);
  await flushQueue("u3", "t2", async () => { throw Error("Sem permissão"); }, () => "u3");
  await discardQueueItem("u3", "t2", seq);
  assert.equal((await queueItems("u3", "t2")).length, 1);
});

test("projeção local preserva dados originais e não aplica falhas", () => {
  const data = { suppliers: [{ id: "s1", name: "Fornecedor" }] };
  const projected = projectPendingArchives(data, [
    { action: "deleteItem", status: "pending", payload: { collection: "suppliers", id: "s1" } },
  ]);
  assert.equal(projected.suppliers[0].archived, true);
  assert.equal(data.suppliers[0].archived, undefined);
  assert.equal(projectPendingArchives(data, [
    { action: "deleteItem", status: "failed", payload: { collection: "suppliers", id: "s1" } },
  ]), data);
});


test("política de estoque pendente preserva as demais configurações", () => {
  const data = { settings: { name: "Empresa", allowNegativeStock: false } };
  const projected = projectPendingArchives(data, [
    { action: "stockPolicy", status: "pending", payload: { allowNegativeStock: true, name: "Outro" } },
  ]);
  assert.equal(projected.settings.allowNegativeStock, true);
  assert.equal(projected.settings.name, "Empresa");
  assert.equal(projected.settings.pendingSync, true);
  assert.equal(data.settings.allowNegativeStock, false);
});

test("53 operações são preservadas e a revisão só confirma o produto selecionado", async () => {
  const { resolveProductConflict, exportPendingQueue } = await import("../src/application/offlineSync.js");
  const { productEditSnapshot, LEGACY_CONFLICT_MESSAGE } = await import("../functions/src/domain/productEditConflict.js");
  const uid="play-test", tenant="company-test";
  const seq=await queueCommand(uid,tenant,"product",{id:"p1",name:"Produto novo",price:200},1);
  await queueCommand(uid,tenant,"inventoryCount",{productId:"p1",expectedStock:2,counted:10});
  for(let i=0;i<51;i++) await queueCommand(uid,tenant,"product",{name:"Produto "+i});
  await flushQueue(uid,tenant,async()=>{throw Object.assign(Error(LEGACY_CONFLICT_MESSAGE),{code:"functions/failed-precondition"});},()=>uid);
  const before=await exportPendingQueue(uid,tenant);
  assert.equal(before.operations.length,53);
  const first=before.operations[0];
  assert.equal(first.status,"failed");
  await assert.rejects(()=>retryQueueItem(uid,tenant,seq));
  await assert.rejects(()=>resolveProductConflict("other",tenant,seq,first.commandId,{id:"p1"}));
  await assert.rejects(()=>resolveProductConflict(uid,tenant,seq,first.commandId,{id:"other"}));
  const reviewed={id:"p1",name:"Original",price:100,stock:3};
  await resolveProductConflict(uid,tenant,seq,first.commandId,reviewed);
  let sent=[];
  await flushQueue(uid,tenant,async item=>{
    sent.push(item.action);
    if(item.action==="inventoryCount") throw Object.assign(Error("Saldo mudou"),{code:"functions/failed-precondition"});
    assert.equal(item.commandId,first.commandId);
    assert.equal(item.payload.baseProduct,productEditSnapshot(reviewed));
    return {ok:true};
  },()=>uid);
  assert.deepEqual(sent,["product","inventoryCount"]);
  const remaining=await exportPendingQueue(uid,tenant);
  assert.equal(remaining.operations.length,52);
  assert.equal(remaining.operations[0].status,"failed");
  assert.equal(remaining.operations[0].payload.expectedStock,2);
});

test("base do produto não reage a venda ou contagem, mas reage a preço, custo e arquivamento", async () => {
  const { productEditSnapshot } = await import("../functions/src/domain/productEditConflict.js");
  const p={name:"A",price:100,cost:80,stock:10,paymentPrices:[{method:"pix",price:90}]};
  assert.equal(productEditSnapshot(p),productEditSnapshot({...p,stock:5,updatedAt:"new",paymentPrices:[{price:90,method:"pix"}]}));
  for(const change of [{price:200},{cost:100},{archived:true},{name:"B"},{imageId:"other"}])
    assert.notEqual(productEditSnapshot(p),productEditSnapshot({...p,...change}));
});
