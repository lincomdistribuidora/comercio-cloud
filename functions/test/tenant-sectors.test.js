import test from "node:test";
import assert from "node:assert/strict";
import { tenantSectors, teamModuleEnabled } from "../src/domain/tenantSectors.js";

test("empresas antigas e novas usam o mesmo segmento na validação de equipe", () => {
  assert.deepEqual(tenantSectors({ sector:"distributor" }), ["distributor"]);
  assert.deepEqual(tenantSectors({ sectors:[], sector:"snack" }), ["snack_bar"]);
  assert.deepEqual(tenantSectors({ sectors:["real_estate"], sector:"distributor" }), ["real_estate"]);
  assert.equal(teamModuleEnabled(["products","team"], ["distributor"]), true);
  assert.equal(teamModuleEnabled(["products"], ["distributor"]), false);
  assert.equal(teamModuleEnabled(["transport_staff"], ["public_transport"]), true);
  assert.equal(teamModuleEnabled(["transport_staff"], ["distributor"]), false);
});
