import test from "node:test";
import assert from "node:assert/strict";
import { updateCartProduct } from "../src/domain/saleCart.js";

test("alterar quantidades mantém a posição e a data de inclusão", () => {
  const items = [
    { key:"a", productId:"a", quantity:1, addedAt:"first" },
    { key:"b", productId:"b", quantity:2 },
    { key:"s", serviceId:"s", quantity:1 }
  ];
  const updated = updateCartProduct(items, "a", 3, "now", () => "new");
  assert.deepEqual(updated.map(i => i.key), ["a","b","s"]);
  assert.equal(updated[0].addedAt, "first");
  assert.equal(updated[0].editedAt, "now");
  assert.equal(items[0].quantity, 1);
  assert.deepEqual(updateCartProduct(updated, "b", 0, "later", () => "new").map(i => i.key), ["a","s"]);
});

test("produto novo entra no fim e linhas repetidas são consolidadas", () => {
  const items = [{key:"a", productId:"a"}, {key:"duplicate", productId:"a"}];
  const merged = updateCartProduct(items, "a", 4, "now", () => "new");
  const updated = updateCartProduct(merged, "b", 1, "later", () => "b");
  assert.deepEqual(updated.map(i => i.key), ["a","b"]);
  assert.equal(updated[1].addedAt, "later");
});
