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

test("recuperação explícita de 51 cadastros antigos leva 4 produtos confirmados a 55, preservando ID e ordem das contagens", async () => {
  const { planMissingProducts, recoverMissingProducts } = await import("../src/application/offlineSync.js");
  const { LEGACY_CONFLICT_MESSAGE, productBaseConflict } = await import("../functions/src/domain/productEditConflict.js");
  const uid="recovery-owner", tenant="recovery-store";
  const server = new Map(Array.from({length:4},(_,i)=>["existing-"+i,{id:"existing-"+i,name:"Confirmado "+i,stock:10}]));
  const movements = new Set();
  for(let i=0;i<51;i++){
    const id="legacy-"+i;
    await queueCommand(uid,tenant,"product",{id,name:"Local "+i,price:100},28);
    await queueCommand(uid,tenant,"inventoryCount",{productId:id,requestId:"count-"+i,expectedStock:0,counted:i+1,kind:"opening"});
  }
  const send = async item=>{
    if(item.action==="product"){
      if(item.payload.baseProduct===undefined)throw Object.assign(Error(LEGACY_CONFLICT_MESSAGE),{code:"functions/failed-precondition"});
      assert.equal(item.payload.baseProduct,null);
      assert.equal(productBaseConflict(item.payload.baseProduct,server.has(item.payload.id),server.get(item.payload.id)),false);
      server.set(item.payload.id,{...item.payload,stock:0});
    } else {
      const row=server.get(item.payload.productId);
      assert.equal(row.stock,item.payload.expectedStock);
      assert.ok(!movements.has(item.payload.requestId));
      movements.add(item.payload.requestId); row.stock=item.payload.counted;
    }
    return {ok:true};
  };
  assert.equal(await flushQueue(uid,tenant,send,()=>uid),0);
  const pending=await queueItems(uid,tenant);
  assert.equal(projectPendingArchives({products:[...server.values()]},pending).products.length,55);
  const plan=planMissingProducts(pending,[...server.values()]);
  assert.equal(plan.length,51);
  await assert.rejects(recoverMissingProducts("another",tenant,[...server.values()],plan));
  assert.equal(await recoverMissingProducts(uid,tenant,[...server.values()],plan),51);
  const updated=await queueItems(uid,tenant);
  assert.deepEqual(updated.map(item=>item.commandId),pending.map(item=>item.commandId));
  assert.equal(await flushQueue(uid,tenant,send,()=>uid),102);
  assert.equal(server.size,55);
  assert.equal(movements.size,51);
  assert.equal(server.get("legacy-50").stock,51);
  assert.equal(await flushQueue(uid,tenant,send,()=>uid),0);
  assert.ok((await queueItems(uid,tenant)).every(item=>item.status==="synced"));
  assert.equal(productBaseConflict(null,true,{id:"legacy-50"}),true);
  assert.equal(productBaseConflict(null,true,{archived:true}),true);
});

test("recuperação bloqueia registros arquivados, códigos duplicados e alvo alterado; novos cadastros são create-only", async()=>{
  const {planMissingProducts,recoverMissingProducts}=await import("../src/application/offlineSync.js");
  const uid="duplicates",tenant="store";
  await queueCommand(uid,tenant,"product",{id:"archived",name:"Antigo"},1);
  await queueCommand(uid,tenant,"product",{id:"dup",name:"Mesmo código",barcode:"789"},1);
  await queueCommand(uid,tenant,"product",{id:"missing",name:"Novo"},1);
  await queueCommand(uid,tenant,"product",{name:"Nova criação"},1);
  const items=await queueItems(uid,tenant);
  const remote=[{id:"archived",archived:true},{id:"other",name:"Existing",barcode:"789"}];
  const plan=planMissingProducts(items,remote);
  assert.deepEqual(plan.map(row=>[row.id,row.duplicate]),[["dup","Existing"],["missing",""]]);
  await assert.rejects(recoverMissingProducts(uid,tenant,remote,plan));
  await assert.rejects(recoverMissingProducts(uid,tenant,[...remote,{id:"missing"}],plan.slice(1)));
  assert.equal(items.at(-1).payload.baseProduct,null);
  assert.equal(items.at(-1).baseRevision,undefined);
});

test("revisão da contagem mantém a quantidade física e ID, sem alterar saldo automaticamente",async()=>{
  const {resolveInventoryConflict}=await import("../src/application/offlineSync.js");
  const uid="inventory-review",tenant="store";
  const seq=await queueCommand(uid,tenant,"inventoryCount",{productId:"p",requestId:"count",expectedStock:10,counted:11,kind:"count"});
  await flushQueue(uid,tenant,async()=>{throw Object.assign(Error("O estoque mudou."),{code:"functions/aborted"});},()=>uid);
  const [item]=await queueItems(uid,tenant);
  await assert.rejects(retryQueueItem(uid,tenant,seq));
  await assert.rejects(resolveInventoryConflict(uid,tenant,seq,item.commandId,{id:"wrong",stock:9}));
  await resolveInventoryConflict(uid,tenant,seq,item.commandId,{id:"p",stock:9});
  const [updated]=await queueItems(uid,tenant);
  assert.equal(updated.commandId,item.commandId);
  assert.equal(updated.payload.expectedStock,9);
  assert.equal(updated.payload.counted,11);
  assert.equal(updated.payload.requestId,"count");
  assert.equal(updated.status,"pending");
});

test("falha de Storage só impede comandos que referenciam o upload pendente",async()=>{
  const {referencesPendingMedia}=await import("../src/application/offlineSync.js");
  const ids=new Set(["image-1"]);
  assert.equal(referencesPendingMedia({name:"Bebida",price:200},ids),false);
  assert.equal(referencesPendingMedia({imageId:"image-1"},ids),true);
  assert.equal(referencesPendingMedia({attachments:[{id:"image-1"}]},ids),true);
  assert.equal(referencesPendingMedia({name:"image-10"},ids),false);
});

test("fila legada com 89 operações: 55 IDs, quatro existentes, 51 ausentes e alterações encadeadas", async()=>{
  const {planLegacyCatalogRecovery,recoverLegacyCatalog}=await import("../src/application/offlineSync.js");
  const {productEditSnapshot,productBaseConflict,recoveryChainConflict,LEGACY_CONFLICT_MESSAGE}=await import("../functions/src/domain/productEditConflict.js");
  const uid="legacy-owner",tenant="legacy-store",server=new Map(),receipts=new Map();
  for(let n=0;n<4;n++)server.set("p"+n,{id:"p"+n,name:"Remoto "+n,price:100,stock:10});
  const originals=[];
  for(let n=0;n<55;n++){
    const id="p"+n;
    await queueCommand(uid,tenant,"product",{id,name:"Local "+n,price:200,...(n>=4&&n<54?{openingInventory:{counted:10,reason:"Inicial"}}:{})},n<4?1:undefined);
    if(n<10)await queueCommand(uid,tenant,"inventoryCount",{productId:id,kind:"count",expectedStock:10,counted:11});
  }
  for(let n=0;n<24;n++)await queueCommand(uid,tenant,"product",{id:"p"+n,name:"Editado "+n,price:300},1);
  await flushQueue(uid,tenant,async()=>{throw Object.assign(Error(LEGACY_CONFLICT_MESSAGE),{code:"functions/failed-precondition"});},()=>uid);
  const items=await queueItems(uid,tenant); originals.push(...items);
  assert.equal(items.length,89);
  const plan=planLegacyCatalogRecovery(items,[...server.values()]);
  assert.equal(plan.length,55);assert.equal(plan.filter(p=>p.kind==="create").length,51);
  const changed=[...server.values()].map(p=>p.id==="p0"?{...p,price:999}:p);
  await assert.rejects(recoverLegacyCatalog(uid,tenant,changed,plan));
  assert.equal(await recoverLegacyCatalog(uid,tenant,[...server.values()],plan),79);
  const sent=[];
  await flushQueue(uid,tenant,async item=>{
    const p=item.payload;sent.push(item.commandId);
    if(item.action==="inventoryCount"){
      const old=server.get(p.productId);
      assert.equal(old.stock,p.expectedStock);
      old.stock=p.counted;return {ok:true};
    }
    const old=server.get(p.id);
    if(p.recoveryPreviousCommandId){
      const receipt=receipts.get(p.recoveryPreviousCommandId);
      assert.equal(recoveryChainConflict(receipt,uid,p.id,old),false);
      assert.equal(recoveryChainConflict(receipt,"other",p.id,old),true);
      assert.equal(recoveryChainConflict(receipt,uid,p.id,{...old,price:999}),true);
    }else assert.equal(productBaseConflict(p.baseProduct,!!old,old),false);
    const next={...old,id:p.id,name:p.name,price:p.price,stock:old?.stock??p.openingInventory?.counted??0};
    server.set(p.id,next);receipts.set(item.commandId,{actorUid:uid,productRecovery:{id:p.id,base:productEditSnapshot(next)}});
    return {ok:true};
  },()=>uid);
  assert.deepEqual(sent,originals.map(item=>item.commandId));
  assert.equal(server.size,55);assert.equal(server.get("p0").stock,11);assert.equal(server.get("p0").price,300);
  assert.ok((await queueItems(uid,tenant)).every(item=>item.status==="synced"));
});
