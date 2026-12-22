import test from "node:test";
import assert from "node:assert/strict";
import { allocateTender, cashBalances } from "../functions/src/domain/cashRegister.js";

test("dinheiro calcula troco sem aumentar o valor pago", () => {
  assert.deepEqual(allocateTender("cash", 10000, 7350), { amount:7350, change:2650 });
  assert.deepEqual(allocateTender("cash", 2000, 7350), { amount:2000, change:0 });
  assert.equal(allocateTender("pix", 10000, 7350), null);
  assert.equal(allocateTender("cash", 10000, 0), null);
  assert.equal(allocateTender("cash", 1.5, 100), null);
});

test("conferência separa formas, entradas, saídas e movimentos", () => {
  const result = cashBalances({ cash:10000, pix:0 }, [
    { method:"cash", amount:7350, kind:"income", status:"paid" },
    { method:"pix", amount:4000, kind:"income", status:"paid" },
    { method:"credit_card", amount:2000, kind:"income", status:"planned" },
    { method:"cash", amount:500, kind:"expense", status:"paid" }
  ], [
    { method:"cash", kind:"withdrawal", amount:1000 },
    { method:"pix", kind:"deposit", amount:200 }
  ]);
  assert.equal(result.cash.expected, 15850);
  assert.equal(result.pix.expected, 4200);
  assert.equal(result.credit_card, undefined);
});
