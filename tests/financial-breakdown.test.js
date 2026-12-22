import test from "node:test";
import assert from "node:assert/strict";
import { cashCheckoutError } from "../functions/src/domain/cashPolicy.js";
import { financialMonth, financialBreakdown } from "../functions/src/domain/financialBreakdown.js";
const now = "2026-12-21T16:00:00.000Z";
const session = { status:"open", sessionId:"s", businessDate:"2026-12-21", openedAt:now };
test("checkout rejeita caixa fechado, fila antiga e política ou sessão desatualizada", () => {
  assert.ok(cashCheckoutError({}, null, now, {policyVersion:0, sessionId:"s"}));
  assert.ok(cashCheckoutError({cashRegisterRequired:false}, session, now, {queued:true,policyVersion:0}));
  assert.ok(cashCheckoutError({cashPolicyVersion:2}, session, now, {policyVersion:1,sessionId:"s"}));
  assert.ok(cashCheckoutError({}, session, now, {policyVersion:0,sessionId:"old"}));
  assert.equal(cashCheckoutError({}, session, now, {policyVersion:0,sessionId:"s"}), "");
  assert.equal(cashCheckoutError({cashRegisterRequired:false,cashPolicyVersion:2}, null, now, {policyVersion:2}), "");
});
test("períodos civis mensais e anuais", () => {
  assert.equal(financialMonth("2026-12").end, "2027-01-01T03:00:00.000Z");
  assert.equal(financialMonth("2026").first, "2026-01-01");
  assert.throws(() => financialMonth("2026-13"));
});
test("separa pagamentos mistos, saldo a prazo e lançamentos pagos", () => {
  const result = financialBreakdown([{date:now,status:"completed",total:1000,
    payments:[{method:"cash",amount:200},{method:"pix",amount:300},{method:"debit_card",amount:100}]}],
    [{due:"2026-12-21",kind:"expense",category:"fixed",status:"paid",amount:150,method:"pix"},
     {due:"2026-12-21",kind:"income",status:"planned",amount:400}], "2026-12");
  assert.equal(result.total, 1000); assert.equal(result.unpaid, 400);
  assert.deepEqual(result.methods, {cash:200,pix:300,debit_card:100});
  assert.equal(result.paidMethods.pix.expense, 150);
  assert.equal(result.costMethods.pix.fixed, 150);
  assert.equal(result.receivable, 400);
});
