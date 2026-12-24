import test from "node:test";
import assert from "node:assert/strict";
import { hashStorePassword, verifyStorePassword, scopedEmployeeUid, employeePasswordAdministration, employeePasswordLogin } from "../src/employeePasswords.js";

test("senha da loja é derivada com sal e validada sem armazenar texto", async () => {
  const first = await hashStorePassword("SenhaLoja123");
  const second = await hashStorePassword("SenhaLoja123");
  assert.notEqual(first.hash, second.hash);
  assert.equal(await verifyStorePassword("SenhaLoja123", first), true);
  assert.equal(await verifyStorePassword("SenhaErrada123", first), false);
  await assert.rejects(hashStorePassword("curta"));
});
test("identidade de funcionário é isolada por empresa", () => {
  assert.equal(scopedEmployeeUid("a","u"), scopedEmployeeUid("a","u"));
  assert.notEqual(scopedEmployeeUid("a","u"), scopedEmployeeUid("b","u"));
});

test("Functions de senha usam a região do cliente", () => {
  for (const fn of [employeePasswordAdministration, employeePasswordLogin])
    assert.deepEqual(fn.__endpoint.region, ["southamerica-east1"]);
});


test("identificação pública por rota exata só expõe nome e logo, inclusive sem vitrine", async () => {
  const { readEmployeeLoginBranding } = await import("../src/employeePasswords.js");
  const { routeKey } = await import("../src/workspace.js");
  const { MemoryFirestore } = await import("./memoryFirestore.js");
  const db = new MemoryFirestore();
  const path = "/conta-a/loja-a/login", logoId = "11111111-1111-1111-1111-111111111111";
  const settings = {name:"Loja A",accountSlug:"conta-a",storeSlug:"loja-a",logoId,ownerUid:"private",publicSite:{enabled:false},cashPolicyVersion:7};
  db.seed("tenants/tenant-a",settings);
  db.seed("publicStoreRoutes/" + routeKey("/conta-a/loja-a/home"),{tenantId:"tenant-a"});
  const load = async (tenant,id) => {assert.equal(tenant,"tenant-a");assert.equal(id,logoId);return "logo-test";};
  assert.deepEqual(await readEmployeeLoginBranding(db,path,load),{name:"Loja A",logo:"logo-test"});
  assert.equal(await readEmployeeLoginBranding(db,"/conta-a/outra-loja/login",load),null);
  assert.deepEqual(await readEmployeeLoginBranding(db,path,async()=>{throw Error("sem mídia");}),{name:"Loja A",logo:""});
  db.seed("tenants/tenant-a",{...settings,archived:true});
  assert.equal(await readEmployeeLoginBranding(db,path,load),null);
});
