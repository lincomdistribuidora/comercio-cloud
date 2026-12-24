import test from "node:test";
import assert from "node:assert/strict";
import { workspaceSnapshot } from "../src/workspace.js";
import { cashBusinessDate } from "../src/domain/cashPolicy.js";
import { MemoryFirestore } from "./memoryFirestore.js";

test("PDV recebe todo catálogo autorizado, mínimo e estado atual do caixa, independentemente da paginação visual", async () => {
  const db = new MemoryFirestore();
  const tenant = "tenants/tenant-a";
  db.seed(tenant, { ownerUid:"owner", sectors:["distributor"], enabledModules:["products","sales"],
    workspaceRevision:27, cashPolicyVersion:3, cashRegisterRequired:true, salePageSize:4 });
  db.seed(tenant + "/members/seller", {active:true, role:"seller", permissions:["sales.create"]});
  db.seed(tenant + "/cashRegister/current", {status:"open", businessDate:cashBusinessDate(), sessionId:"cash-1"});
  for (let i = 0; i < 13; i++) db.seed(tenant + "/products/p" + i, {name:"Produto " + i, stock:i, minStock:4, price:100, cost:50});
  const req = {auth:{uid:"seller"},data:{tenantId:"tenant-a",page:"sales"}};
  const snapshot = await workspaceSnapshot(db,req,{firestoreReads:0});
  assert.equal(snapshot.products.length,13);
  assert.ok(snapshot.products.every(product => product.minStock === 4 && !Object.hasOwn(product,"cost")));
  assert.equal(snapshot.settings.salePageSize,4);
  assert.equal(snapshot.settings.cashRegisterStatus.sessionId,"cash-1");
  assert.equal(snapshot.settings.cashRegisterStatus.policyVersion,3);
  assert.deepEqual(await workspaceSnapshot(db,{...req,data:{...req.data,checkOnly:true}},{firestoreReads:0}),{revision:27});
  db.seed(tenant + "/members/seller",{active:true,role:"seller",permissions:[]});
  await assert.rejects(workspaceSnapshot(db,{...req,data:{...req.data,checkOnly:true}},{firestoreReads:0}),{code:"permission-denied"});
});
