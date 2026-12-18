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
