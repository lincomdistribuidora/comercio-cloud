import { test } from "node:test";
import assert from "node:assert/strict";
import { localDateKey, saleInDateRange } from "../src/domain/saleDateFilter.js";

test("filtro inclui início/fim inteiros e usa calendário local em vez de UTC", () => {
  const day = new Date(2026, 10, 2, 0, 0, 0), late = new Date(2026, 10, 2, 23, 59, 59, 999);
  assert.equal(localDateKey(day), "2026-11-02");
  for (const date of [day.toISOString(), late.toISOString()]) assert.equal(saleInDateRange({ date }, "2026-11-02", "2026-11-02"), true);
  assert.equal(saleInDateRange({ date: new Date(2026, 10, 1, 23, 59).toISOString() }, "2026-11-02", "2026-11-02"), false);
  assert.equal(saleInDateRange({ date: new Date(2026, 10, 3).toISOString() }, "2026-11-02", "2026-11-02"), false);
  assert.equal(saleInDateRange({ date: day.toISOString() }, "2026-10-31", "2026-11-03"), true);
});
test("intervalo incompleto, invertido e data inválida não incluem vendas", () => {
  const sale = { date: "2026-11-02T12:00:00Z" };
  assert.equal(saleInDateRange(sale, "", "2026-11-02"), false);
  assert.equal(saleInDateRange(sale, "2026-11-03", "2026-11-02"), false);
  assert.equal(saleInDateRange({ date: "inválida" }, "2026-11-01", "2026-11-30"), false);
});
