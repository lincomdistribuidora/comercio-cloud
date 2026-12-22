import test from "node:test";
import assert from "node:assert/strict";
import { calculatorInput, initialCalculator } from "../src/domain/calculator.js";

const run = keys => keys.reduce(calculatorInput, initialCalculator());
test("operações básicas e encadeamento", () => {
  for (const [keys, expected] of [
    [["2", "+", "3", "="], "5"],
    [["7", "-", "9", "="], "-2"],
    [["6", "*", "4", "="], "24"],
    [["8", "/", "2", "="], "4"],
    [["2", "+", "3", "*", "4", "="], "20"],
    [["0", ".", "1", "+", "0", ".", "2", "="], "0.3"]
  ]) assert.equal(run(keys).display, expected);
});
test("divisão por zero, limpeza e recuperação", () => {
  const error = run(["1", "/", "0", "="]);
  assert.equal(error.error, true);
  assert.equal(calculatorInput(error, "5").display, "5");
  assert.deepEqual(calculatorInput(error, "clear"), initialCalculator());
  assert.equal(run(["0"]).touched, true);
});
