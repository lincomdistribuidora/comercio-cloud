import test from "node:test";
import assert from "node:assert/strict";
import { mergePreparedWorkspace, workspaceNeedsRefresh, workspaceRevalidationMs } from "../src/domain/salesWorkspaceFreshness.js";
import { saleStockTone, activeSaleItemType } from "../src/domain/saleCatalogDisplay.js";
import { updateCartProduct } from "../src/domain/saleCart.js";

test("PDV online mantém os 13 produtos e o caixa remoto mesmo com cópia offline de mesma revisão", () => {
  const remote = { revision:8, products:Array.from({length:13}, (_,id)=>({id})), settings:{cashRegisterStatus:{today:"2026-12-24",policyVersion:2}} };
  const prepared = { revision:8, products:remote.products.slice(0,4), settings:{} };
  assert.equal(mergePreparedWorkspace("sales", remote, prepared), remote);
  assert.equal(mergePreparedWorkspace("products", remote, prepared).products.length,4);
});
test("revalida revisão, ausência de caixa e virada de dia; PDV tem intervalo próprio", () => {
  const today = "2026-12-24";
  const cached = {revision:8,value:{settings:{cashRegisterStatus:{today,policyVersion:0}}}};
  assert.equal(workspaceNeedsRefresh("sales",cached,8,today),false);
  assert.equal(workspaceNeedsRefresh("sales",cached,9,today),true);
  assert.equal(workspaceNeedsRefresh("sales",{revision:8,value:{settings:{}}},8,today),true);
  assert.equal(workspaceNeedsRefresh("sales",cached,8,"2026-12-25"),true);
  assert.equal(workspaceNeedsRefresh("sales",null,8,today),true);
  assert.equal(workspaceRevalidationMs("sales",false),30_000);
  assert.equal(workspaceRevalidationMs("products",false),300_000);
});
test("estoque zero e negativo são críticos, mínimo positivo é amarelo, acima é verde", () => {
  for (const [stock,minStock,tone] of [[12,5,"good"],[5,5,"low"],[1,5,"low"],[0,5,"empty"],[-1,5,"empty"],[3,undefined,"good"],[undefined,5,"unknown"]])
    assert.equal(saleStockTone({stock,minStock}),tone);
});
test("produtos recebidos depois da abertura do PDV aparecem sem exigir recarga", () => {
  assert.equal(activeSaleItemType("service",13,0),"product");
  assert.equal(activeSaleItemType("product",0,2),"service");
  assert.equal(activeSaleItemType("service",13,2),"service");
});
test("remover produto mantém outras linhas e serviços", () => {
  const other = {productId:"b",quantity:1}, service = {serviceId:"s",quantity:1};
  const items = [{productId:"a",quantity:2},{productId:"a",quantity:3},other,service];
  assert.deepEqual(updateCartProduct(items,"a",0,"",()=>""),[other,service]);
});
