import test from "node:test";
import assert from "node:assert/strict";
import { cashBusinessDate, cashAvailability, cashRequired, cashSaleError, cashDateRange } from "../functions/src/domain/cashPolicy.js";
const now = "2026-12-22T01:30:00Z";
const session = { sessionId:"a", status:"open", openedAt:"2026-12-21T15:00:00Z", businessDate:"2026-12-21" };
const seller = { role:"seller" };
test("dia comercial segue São Paulo e caixa antigo não abre o dia seguinte", () => {
  assert.equal(cashBusinessDate(now), "2026-12-21");
  assert.equal(cashAvailability(session, now).open, true);
  assert.equal(cashAvailability(session, "2026-12-22T03:01:00Z").previousDay, true);
  assert.equal(cashAvailability(session, "2026-12-22T03:01:00Z").open, false);
});
test("exige caixa por padrão e protege edição de outras sessões e dias", () => {
  assert.equal(cashRequired({}), true);
  assert.equal(cashRequired({cashRegisterRequired:false}), false);
  assert.ok(cashSaleError({}, seller, null, now));
  assert.equal(cashSaleError({}, seller, session, now), "");
  assert.ok(cashSaleError({}, seller, session, now, {date:"2026-12-20T15:00:00Z"}));
  assert.ok(cashSaleError({}, seller, session, now, {date:now, cashSessionId:"b"}));
  assert.equal(cashSaleError({}, seller, session, now, {date:now, cashSessionId:"a"}), "");
  assert.equal(cashSaleError({}, {role:"owner"}, null, now), "");
  assert.ok(cashSaleError({cashRegisterRequired:false}, seller, null, now, {date:"2026-12-20T15:00:00Z"}));
});
test("intervalo inclui o último dia inteiro no fuso comercial", () => {
  assert.deepEqual(cashDateRange("2026-12-01", "2026-12-31"), {
    start:"2026-12-01T03:00:00.000Z", end:"2027-01-01T03:00:00.000Z"
  });
  assert.throws(() => cashDateRange("2026-02-30", "2026-03-01"));
});
