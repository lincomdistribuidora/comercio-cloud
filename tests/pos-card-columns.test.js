import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_POS_CARD_COLUMNS, posCardColumns } from "../src/domain/posCardColumns.js";

test("a grade do PDV usa quatro colunas por padrão", () => {
  assert.equal(DEFAULT_POS_CARD_COLUMNS, 4);
  for (const value of [null, undefined, "", "abc", 0, 9, 2.5]) assert.equal(posCardColumns(value), 4);
});
test("a preferência aceita uma a oito colunas", () => {
  for (let n = 1; n <= 8; n++) assert.equal(posCardColumns(String(n)), n);
});
