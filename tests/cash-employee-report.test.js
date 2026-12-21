import test from "node:test";
import assert from "node:assert/strict";
import { cashEmployeeReport } from "../functions/src/domain/cashEmployeeReport.js";
import { cashBusinessDate } from "../functions/src/domain/cashPolicy.js";
test("separa vendas, cancelamentos, edições e movimentos por responsável", () => {
  const date = "2026-12-21T15:00:00Z";
  const rows = cashEmployeeReport([
    {cashSessionId:"s", date, actorUid:"a", status:"completed", payments:[{method:"cash",amount:500}], editHistory:[{actorUid:"b",date}]},
    {cashSessionId:"s", date, actorUid:"a", status:"cancelled", cancelledBy:"b", cancelledAt:date},
    {date, actorUid:"a", status:"completed", payments:[{method:"pix",amount:100}]}
  ], [{movements:[{actorUid:"b",date,kind:"withdrawal",amount:200}]}], "2026-12-01", "2026-12-31", cashBusinessDate);
  const a = rows.find(r => r.uid === "a"), b = rows.find(r => r.uid === "b");
  assert.equal(a.sales, 1); assert.deepEqual(a.payments, {cash:500});
  assert.equal(b.edits, 1); assert.equal(b.cancelled, 1); assert.equal(b.withdrawals, 200);
});
