import test from "node:test";
import assert from "node:assert/strict";
import { productFieldCompletion, inventoryStockTone, REQUIRED_PRODUCT_FIELDS } from "../src/domain/productCompletion.js";
test("destaque de preenchimento respeita requisitos existentes e considera zero preenchido", () => {
  for (const field of REQUIRED_PRODUCT_FIELDS) assert.equal(productFieldCompletion(field, " "), "required");
  assert.equal(productFieldCompletion("cost", 0), "");
  assert.equal(productFieldCompletion("minStock", "0"), "");
  assert.equal(productFieldCompletion("sku", ""), "optional");
  assert.equal(productFieldCompletion("category", ""), "optional");
  assert.equal(productFieldCompletion("imageSearch", ""), "");
});
test("estoque informado compara quantidade contada ao mínimo sem confundir vazio com zero", () => {
  assert.equal(inventoryStockTone("", 36), "");
  assert.equal(inventoryStockTone(30, 36), "low");
  assert.equal(inventoryStockTone(36, 36), "low");
  assert.equal(inventoryStockTone(37, 36), "good");
  assert.equal(inventoryStockTone(0, 36), "empty");
  assert.equal(inventoryStockTone(-1, 36), "empty");
  assert.equal(inventoryStockTone(1, ""), "");
  assert.equal(inventoryStockTone(1, 0), "good");
});
