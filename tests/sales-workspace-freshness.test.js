import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG_MAX_AGE_MS, catalogQueueStatus, catalogWorkspaceForMember, mergePreparedWorkspace, workspaceNeedsRefresh, workspaceRevalidationMs, workspaceSyncDetail } from "../src/domain/salesWorkspaceFreshness.js";
import { saleStockTone, activeSaleItemType } from "../src/domain/saleCatalogDisplay.js";
import { updateCartProduct } from "../src/domain/saleCart.js";

test("PDV online mantém os 13 produtos e o caixa remoto mesmo com cópia offline de mesma revisão", () => {
  const remote = { revision:8, products:Array.from({length:13}, (_,id)=>({id})), settings:{cashRegisterStatus:{today:"2026-12-24",policyVersion:2}} };
  const prepared = { revision:8, products:remote.products.slice(0,4), settings:{} };
  assert.equal(mergePreparedWorkspace("sales", remote, prepared), remote);
  assert.equal(mergePreparedWorkspace("products", remote, prepared),remote);
  assert.equal(mergePreparedWorkspace("stock", remote, prepared),remote);
});
test("revalida revisão, ausência de caixa e virada de dia; PDV tem intervalo próprio", () => {
  const today = "2026-12-24";
  const cached = {revision:8,updatedAt:Date.now(),value:{products:[],settings:{cashRegisterStatus:{today,policyVersion:0}}}};
  assert.equal(workspaceNeedsRefresh("sales",cached,8,today),false);
  assert.equal(workspaceNeedsRefresh("sales",cached,9,today),true);
  assert.equal(workspaceNeedsRefresh("sales",{revision:8,value:{settings:{}}},8,today),true);
  assert.equal(workspaceNeedsRefresh("sales",cached,8,"2026-12-25"),true);
  assert.equal(workspaceNeedsRefresh("sales",null,8,today),true);
  assert.equal(workspaceRevalidationMs("sales",false),30_000);
  assert.equal(workspaceRevalidationMs("products",false),30_000);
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

test("uma revisão igual não mantém o catálogo antigo indefinidamente", () => {
  const today = "2026-12-24", now = 2_000_000;
  const cached = {revision:8,updatedAt:now-CATALOG_MAX_AGE_MS,value:{products:[{id:"old"}],settings:{cashRegisterStatus:{today,policyVersion:0}}}};
  assert.equal(workspaceNeedsRefresh("sales",cached,8,today,now),true);
  assert.equal(workspaceNeedsRefresh("products",cached,8,today,now),true);
  assert.equal(workspaceNeedsRefresh("sales",{...cached,updatedAt:now-1},8,today,now),false);
  assert.equal(workspaceNeedsRefresh("sales",{...cached,updatedAt:now,value:{settings:cached.value.settings}},8,today,now),true);
});
test("horário da consulta e horário do catálogo recebido são independentes", () => {
  const cached = {revision:8,validatedAt:1234,updatedAt:1000,value:{products:[{id:"1"},{id:"2",archived:true}]}};
  const status = workspaceSyncDetail("uid:tenant:sales","sales",cached);
  assert.equal(status.catalogCheckedAt,1234);
  assert.equal(status.catalogFetchedAt,1000);
  assert.equal(status.catalogCount,1);
  const failed = workspaceSyncDetail("uid:tenant:sales","sales",{...cached,failedSince:1500},"failed");
  assert.equal(failed.catalogFetchedAt,1000);
  assert.equal(failed.status,"failed");
});

test("cadastros locais pendentes e bloqueio da fila são identificados sem confundir catálogo remoto", () => {
  assert.deepEqual(catalogQueueStatus([
    {action:"product",status:"pending"},{action:"product",status:"synced"},
    {action:"supplier",status:"failed"},{action:"deleteItem",status:"pending",payload:{collection:"products"}},
    {action:"deleteItem",status:"pending",payload:{collection:"suppliers"}},
    {action:"productImage",status:"failed"}
  ]),{pending:2,failed:1,blocked:true});
});


test("menu de conexão usa catálogo autorizado independentemente da página atual", () => {
  const owner = { role:"owner" };
  const seller = { role:"seller", permissions:["sales.create"] };
  for (const page of ["products","stock","overview","backup"]) {
    assert.equal(catalogWorkspaceForMember(owner,page),page==="stock"?"stock":"products");
    assert.equal(catalogWorkspaceForMember(seller,page),"sales");
  }
  assert.equal(catalogWorkspaceForMember(owner,"sales"),"sales");
  assert.equal(catalogWorkspaceForMember(seller,"sales"),"sales");
  assert.equal(catalogWorkspaceForMember({role:"seller",permissions:[]},"sales"),"");
  assert.equal(catalogWorkspaceForMember({role:"manager"},"products"),"");
  assert.equal(catalogWorkspaceForMember(null,"products"),"");
});
