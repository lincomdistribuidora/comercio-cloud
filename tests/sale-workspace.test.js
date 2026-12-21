import test from "node:test";
import assert from "node:assert/strict";
import { addSale, closeSale, readSaleWorkspace, saleDraftKey, parkedSaleStatus, catalogFocus, saleWorkspaceItems, emptySaleId, saleActivity, hasSaleActivity, saleWorkspaceActivity } from "../src/domain/saleWorkspace.js";

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
}
test("vendas simultâneas mantêm rascunhos separados e recuperam a venda anterior", () => {
  const store = storage(), base = "seller";
  store.setItem(base, JSON.stringify({ items:[{productId:"p"}], payments:[] }));
  const initial = readSaleWorkspace(store, base);
  const next = addSale(initial, "second");
  store.setItem(base + ":workspace", JSON.stringify(next));
  assert.deepEqual(readSaleWorkspace(store, base), next);
  assert.equal(saleDraftKey(base, "initial"), base);
  assert.notEqual(saleDraftKey(base, "second"), base);
  assert.equal(parkedSaleStatus(store, base, "initial", "second"), "pending");
  assert.equal(parkedSaleStatus(store, base, "second", "second"), "open");
  assert.equal(closeSale(next, "second").active, "initial");
});
test("foco preserva o tipo de filtro e retorna de últimas vendas quando necessário", () => {
  const product = { id:"p", category:"Bebidas", icon:"drink" };
  const args = { product, recentIds:[], normalize:s => s.toLowerCase(), iconKey:p => p.icon };
  assert.deepEqual(catalogFocus({ ...args, type:"icon", filter:"" }), {type:"icon",filter:""});
  assert.deepEqual(catalogFocus({ ...args, type:"icon", filter:"cart" }), {type:"icon",filter:"drink"});
  assert.deepEqual(catalogFocus({ ...args, type:"recent", filter:"" }), {type:"category",filter:""});
  assert.deepEqual(catalogFocus({ ...args, type:"recent", filter:"", recentIds:["p"] }), {type:"recent",filter:""});
});

test("opções aparecem somente quando algum rascunho tem itens", () => {
  const store = storage(), base = "seller";
  const workspace = addSale(readSaleWorkspace(store, base), "second");
  assert.deepEqual(saleWorkspaceItems(store, base, workspace), { initial:false, second:false });
  assert.equal(emptySaleId(store, base, workspace), "initial");
  store.setItem(base, JSON.stringify({ items:[{productId:"p"}], payments:[] }));
  assert.deepEqual(saleWorkspaceItems(store, base, workspace), { initial:true, second:false });
  assert.equal(emptySaleId(store, base, workspace), "second");
  store.setItem(base, JSON.stringify({ items:[], payments:[{amount:100}] }));
  assert.equal(saleWorkspaceItems(store, base, workspace).initial, false);
});

test("seletor inclui somente rascunhos com itens ou pagamentos lançados", () => {
  const store = storage(), base = "seller";
  const workspace = addSale(readSaleWorkspace(store, base), "second");
  store.setItem(base, JSON.stringify({ items:[], payments:[{amount:100}] }));
  store.setItem(saleDraftKey(base, "second"), JSON.stringify({ items:[], payments:[], customerId:"c", pendingAmount:"10" }));
  const activity = saleWorkspaceActivity(store, base, workspace);
  assert.deepEqual(activity.initial, {items:0,payments:1});
  assert.equal(hasSaleActivity(activity.initial), true);
  assert.equal(hasSaleActivity(activity.second), false);
  assert.equal(hasSaleActivity(saleActivity({items:[{}],payments:[]})), true);
});
