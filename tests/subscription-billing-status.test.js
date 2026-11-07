import test from "node:test";
import assert from "node:assert/strict";
import { subscriptionBillingStatus } from "../functions/src/domain/subscriptionBillingStatus.js";

const day = 86400000;
const now = Date.parse("2026-11-07T12:00:00.000Z");
const due = (days) => new Date(now - days * day).toISOString();

test("plano gratuito não recebe situação de inadimplência", () => {
  assert.deepEqual(subscriptionBillingStatus({ plan: "free" }, now), {
    status: "free", daysOverdue: null,
  });
});

test("plano pago sem vencimento fica sem cobrança configurada", () => {
  assert.deepEqual(subscriptionBillingStatus({ plan: "basic" }, now), {
    status: "unconfigured", daysOverdue: null,
  });
});

test("até 30 dias de atraso permanece ativo", () => {
  assert.equal(subscriptionBillingStatus({ plan: "basic", dueAt: due(30) }, now).status, "active");
});

test("de 31 a 60 dias fica pendente", () => {
  assert.equal(subscriptionBillingStatus({ plan: "basic", dueAt: due(31) }, now).status, "pending");
  assert.equal(subscriptionBillingStatus({ plan: "basic", dueAt: due(60) }, now).status, "pending");
});

test("acima de 60 dias fica cancelado", () => {
  assert.equal(subscriptionBillingStatus({ plan: "basic", dueAt: due(61) }, now).status, "canceled");
});

test("vencimento futuro não conta como atraso", () => {
  assert.deepEqual(subscriptionBillingStatus({ plan: "basic", dueAt: due(-5) }, now), {
    status: "active", daysOverdue: 0,
  });
});

test("status cancelado explícito é preservado", () => {
  assert.equal(subscriptionBillingStatus({ plan: "pro", billingStatus: "canceled" }, now).status, "canceled");
});
