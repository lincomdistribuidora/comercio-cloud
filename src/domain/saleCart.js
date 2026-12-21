// Mantém a posição original do produto ao alterar sua quantidade.
export function updateCartProduct(items, productId, quantity, timestamp, createKey) {
  let found = false;
  const updated = [];
  for (const item of items) {
    if (item.productId !== productId) {
      updated.push(item);
    } else if (!found) {
      found = true;
      if (quantity > 0) updated.push({ ...item, quantity, pack: "unit", editedAt: timestamp });
    }
  }
  if (!found && quantity > 0) {
    updated.push({ key: createKey(), productId, quantity, pack: "unit", addedAt: timestamp, editedAt: timestamp });
  }
  return updated;
}
