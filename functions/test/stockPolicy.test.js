import test from "node:test";
import assert from "node:assert/strict";
import { canSellWithStock } from "../src/domain/stockPolicy.js";

test("permite venda quando o saldo cobre a quantidade", () => {
  assert.equal(canSellWithStock(8, 8), true);
  assert.equal(canSellWithStock(10, 3), true);
});

test("bloqueia venda com saldo insuficiente por padrão", () => {
  assert.equal(canSellWithStock(2, 3), false);
  assert.equal(canSellWithStock(0, 1), false);
  assert.equal(canSellWithStock(-1, 1), false);
});

test("permite saldo negativo somente quando a política está explicitamente ativa", () => {
  assert.equal(canSellWithStock(2, 3, true), true);
  assert.equal(canSellWithStock(0, 1, true), true);
  assert.equal(canSellWithStock(-1, 1, true), true);
  assert.equal(canSellWithStock(2, 3, "true"), false);
});

test("rejeita quantidades e saldos inválidos", () => {
  assert.equal(canSellWithStock(2.5, 1, true), false);
  assert.equal(canSellWithStock(2, 0, true), false);
  assert.equal(canSellWithStock(2, -1, true), false);
  assert.equal(canSellWithStock(Number.NaN, 1, true), false);
});
