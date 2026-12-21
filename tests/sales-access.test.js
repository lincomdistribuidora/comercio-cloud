import test from "node:test";
import assert from "node:assert/strict";
import { salesSubscriptionAllowed } from "../src/domain/salesAccess.js";

test("consulta vendas apenas em páginas e perfis autorizados", () => {
  assert.equal(salesSubscriptionAllowed(undefined, "sales"), false);
  assert.equal(salesSubscriptionAllowed({ role:"seller", permissions:[] }, "sales"), false);
  assert.equal(salesSubscriptionAllowed({ role:"seller", permissions:["sales.create"] }, "sales"), true);
  assert.equal(salesSubscriptionAllowed({ role:"seller", permissions:["sales.create"] }, "reports"), false);
  assert.equal(salesSubscriptionAllowed({ role:"owner" }, "sales"), true);
  assert.equal(salesSubscriptionAllowed({ role:"owner" }, "reports"), true);
  assert.equal(salesSubscriptionAllowed({ role:"owner" }, "communication"), false);
});
