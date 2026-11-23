import test from "node:test";
import assert from "node:assert/strict";
import { createBillingPayment, applyBillingEvent, nextMonthlyPeriod } from "../src/domain/paymentLifecycle.js";

function payment(method = "pix", recurrence = "one-time") {
  return createBillingPayment({
    id:"pay-1", payerType:"tenant", payerId:"owner-1", tenantId:"tenant-1",
    planId:"pro", amountCents:10000, gatewayFeeCents:400, method, recurrence,
  });
}

test("separa pagador, tenant, método e recorrência na criação da cobrança", () => {
  const result = payment("boleto");
  assert.equal(result.payerType, "tenant");
  assert.equal(result.method, "boleto");
  assert.equal(result.status, "pending");
  assert.throws(() => payment("pix", "monthly"), /cartão/);
  assert.equal(payment("card", "monthly").recurrence, "monthly");
});

test("evento aprovado cria alocação 50/20/30 e repetição é idempotente", () => {
  const pending = payment();
  const event = {id:"evt-1", type:"payment.approved"};
  const first = applyBillingEvent(pending, event);
  assert.equal(first.payment.status, "paid");
  assert.deepEqual([
    first.payment.allocation.partnerCents,
    first.payment.allocation.bonusReserveCents,
    first.payment.allocation.operationCents,
  ], [4800,1920,2880]);
  const replay = applyBillingEvent(first.payment, event);
  assert.equal(replay.replayed, true);
  assert.equal(replay.payment, first.payment);
});

test("falha não pode ser convertida em pagamento aprovado depois", () => {
  const failed = applyBillingEvent(payment(), {id:"evt-fail", type:"payment.rejected"}).payment;
  assert.throws(() => applyBillingEvent(failed, {id:"evt-ok", type:"payment.approved"}), /Transição/);
});

test("estorno parcial aguarda confirmação do provedor e total não excede o original", () => {
  const paid = applyBillingEvent(payment(), {id:"evt-ok", type:"payment.approved"}).payment;
  const partial = applyBillingEvent(paid, {id:"evt-refund", type:"payment.partially_refunded", refundGrossCents:5000}).payment;
  assert.equal(partial.status, "partially_refunded");
  assert.equal(partial.refund.status, "reversal-pending-provider-confirmation");
  const full = applyBillingEvent(partial, {id:"evt-full", type:"payment.refunded", refundGrossCents:10000}).payment;
  assert.equal(full.status, "refunded");
  assert.equal(full.refund.partnerReversalCents, paid.allocation.partnerCents);
  assert.throws(() => applyBillingEvent(partial, {id:"evt-duplicate-refund", type:"payment.partially_refunded", refundGrossCents:5000}), /aumentar/);
});

test("calcula próximo período mensal em UTC e rejeita data inválida", () => {
  assert.deepEqual(nextMonthlyPeriod("2026-11-23T12:00:00.000Z"), {start:"2026-11-23",end:"2026-12-23"});
  assert.deepEqual(nextMonthlyPeriod("2026-01-31T12:00:00.000Z"), {start:"2026-01-31",end:"2026-02-28"});
  assert.throws(() => nextMonthlyPeriod("invalid"));
});
