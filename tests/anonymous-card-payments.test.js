import test from "node:test";
import assert from "node:assert/strict";
import { anonymousCardAllowed } from "../functions/src/domain/paymentPrices.js";

test("cartões sem cliente exigem autorização explícita da empresa", () => {
  for (const method of ["debit_card", "credit_card"]) {
    const payments = [{ method, amount:100 }];
    assert.equal(anonymousCardAllowed({}, "", payments), false);
    assert.equal(anonymousCardAllowed({ allowAnonymousCardPayments:false }, "", payments), false);
    assert.equal(anonymousCardAllowed({ allowAnonymousCardPayments:true }, "", payments), true);
    assert.equal(anonymousCardAllowed({}, "customer-id", payments), true);
  }
  assert.equal(anonymousCardAllowed({}, "", [{ method:"pix" }, { method:"cash" }]), true);
  assert.equal(anonymousCardAllowed({}, "", [{ method:"cash" }, { method:"credit_card" }]), false);
});
