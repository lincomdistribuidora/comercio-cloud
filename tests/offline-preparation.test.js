import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { connectionState, setManualOffline, markUnavailable, withDeadline } from "../src/application/connectionMode.js";
import { prepareOfflineWorkspace } from "../src/application/prepareOffline.js";
import { readOfflinePage } from "../src/application/offlineWorkspace.js";
import { projectPendingArchives } from "../src/domain/offlineProjection.js";

test("Modo manual prevalece sobre a conectividade e timeout sinaliza indisponibilidade", async () => {
  setManualOffline(true);
  assert.equal(connectionState(),"manual");
  setManualOffline(false);
  markUnavailable(true);
  assert.equal(connectionState(),"offline");
  markUnavailable(false);
  await assert.rejects(withDeadline(new Promise(() => {}), 5), { code:"functions/unavailable" });
});
test("Preparação pagina dados autorizados e disponibiliza telas sem rede", async () => {
  const calls = [];
  const call = async ({page, collection, cursor}) => {
    calls.push({page,collection,cursor});
    if (page === "overview") return {data:{revision:4,overview:{productsCount:2}}};
    if (!collection) return {data:{revision:4,accessSignature:"a",collections:["products"],settings:{name:"Loja"}}};
    return {data:{revision:4,accessSignature:"a",records:[{id:cursor || "p1"}],nextCursor:cursor ? null : "p2"}};
  };
  await prepareOfflineWorkspace("u","t",call,() => "u",true);
  const page = await readOfflinePage("u","t","products");
  assert.deepEqual(page.products.map(p => p.id),["p1","p2"]);
  assert.equal(page.settings.name,"Loja");
  assert.equal(await readOfflinePage("other","t","products"),null);
  assert.ok(calls.some(c => c.cursor === "p2"));
});
test("Mudança de revisão não substitui cópia anterior", async () => {
  const call = async ({collection}) => ({data:collection
    ? {revision:5,accessSignature:"a",records:[],nextCursor:null}
    : {revision:4,accessSignature:"a",collections:["products"],settings:{}}});
  await assert.rejects(prepareOfflineWorkspace("u","t",call,() => "u",true),/mudaram/);
  assert.equal((await readOfflinePage("u","t","products")).products.length,2);
});
test("Venda offline projeta estoque e mantém dados originais", () => {
  const data = { settings:{}, products:[{id:"p",name:"Suco",price:500,stock:10,packSize:2}], sales:[] };
  const projected = projectPendingArchives(data,[{status:"pending",action:"sale",createdAt:"2026-12-17",
    payload:{requestId:"s",items:[{productId:"p",quantity:2,pack:"package"}]}}]);
  assert.equal(projected.products[0].stock,6);
  assert.equal(projected.sales[0].total,2000);
  assert.equal(projected.sales[0].pendingSync,true);
  assert.equal(data.products[0].stock,10);
});
