import test from "node:test";
import assert from "node:assert/strict";
import { stockEntryReasons, validateStockEntryReasons } from "../functions/src/domain/stockReasons.js";

test("motivos de entrada padrão e personalizados por empresa", () => {
  assert.ok(stockEntryReasons({}).some(item => item.includes("produto novo")));
  assert.deepEqual(stockEntryReasons({ stockEntryReasons:[" Recebimento "] }), ["Recebimento"]);
  assert.throws(() => validateStockEntryReasons(["Entrada", "entrada"]));
  assert.throws(() => validateStockEntryReasons([""]));
  assert.throws(() => validateStockEntryReasons(["a".repeat(201)]));
});
