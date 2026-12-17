import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { offlineMediaStore } from "../src/infrastructure/offlineMediaStore.js";
import { projectPendingArchives } from "../src/domain/offlineProjection.js";

test("Mídias pendentes são persistidas separadamente por usuário e empresa", async () => {
  const blob = new Blob(["imagem"], { type:"image/jpeg" });
  const item = {id:"foto", category:"products", scopeId:"", blob, status:"upload"};
  await offlineMediaStore.put("u1","t1",item);
  assert.equal(await (await offlineMediaStore.get("u1","t1","products","","foto")).blob.text(), "imagem");
  assert.equal(await offlineMediaStore.get("u2","t1","products","","foto"), null);
  assert.equal((await offlineMediaStore.list("u1","t2")).length, 0);
  await offlineMediaStore.remove("u1","t1","products","","foto");
});
test("Produto com foto aparece como pendente sem alterar o estoque confirmado", () => {
  const data = { products:[] };
  const projected = projectPendingArchives(data, [{status:"pending",action:"product",
    payload:{id:"p1",name:"Bebida",imageId:"foto"}}]);
  assert.equal(projected.products[0].imageId, "foto");
  assert.equal(projected.products[0].pendingSync, true);
  assert.equal(projected.products[0].stock, 0);
  assert.equal(data.products.length, 0);
});
