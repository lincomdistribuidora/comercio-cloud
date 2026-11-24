import { test } from "node:test";
import assert from "node:assert/strict";
import { customerPeriods, purchaseValues } from "../src/domain/customerPeriods.js";

test("compras agrupam ano/mês decrescentes com totais e pagamentos sem mercadorias", () => {
  const sales = [
    { id: "old", date: "2025-12-10T12:00:00Z", total: 1000, payments: [] },
    { id: "new", date: "2026-10-02T12:00:00Z", total: 3000, payments: [{ amount: 1000 }, { amount: 500 }] },
    { id: "receipt", date: "2026-10-03T12:00:00Z", total: 0, payments: [{ amount: 2000 }], historical: true },
    { id: "sep", date: "2026-09-01T12:00:00Z", total: 500, payments: [{ amount: 500 }] },
  ];
  const original = structuredClone(sales), result = customerPeriods(sales, purchaseValues);
  assert.deepEqual(result.map((y) => y.year), [2026, 2025]);
  assert.deepEqual(result[0].months.map((m) => m.month), [9, 8]);
  assert.deepEqual(result[0].totals, { spent: 3500, received: 4000, difference: 500 });
  assert.deepEqual(result[0].months[0].rows.map((s) => s.id), ["receipt", "new"]);
  assert.deepEqual(result[1].totals, { spent: 1000, received: 0, difference: -1000 });
  assert.deepEqual(sales, original);
});

test("agrupamento usa calendário local e separa diferença histórica de saldo atual", () => {
  const date = new Date(2026, 0, 1, 0, 10).toISOString();
  const result = customerPeriods([{ date, total: 1000, payments: [], outstanding: 0 }], purchaseValues);
  assert.equal(result[0].year, 2026);
  assert.equal(result[0].months[0].month, 0);
  assert.equal(result[0].totals.difference, -1000);
  assert.deepEqual(customerPeriods([], purchaseValues), []);
});
