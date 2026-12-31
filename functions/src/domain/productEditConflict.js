// Comparar os campos que o cadastro substitui. Estoque e timestamps não são
// parte da edição; compra, venda e contagem têm proteções próprias.
export const PRODUCT_EDIT_FIELDS = [
  "name", "sku", "category", "description", "invoiceName", "namingMode",
  "barcode", "variant", "productFamily", "productIcon", "productColor",
  "unit", "packName", "packSize", "price", "cost", "minStock",
  "imageId", "imageSource", "paymentPrices", "discountEnabled", "archived",
];
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value ?? null;
}
export function productEditSnapshot(product) {
  if (!product) return null;
  return JSON.stringify(PRODUCT_EDIT_FIELDS.map(key => canonical(product[key])));
}
export const PRODUCT_CONFLICT_MESSAGE = "O produto mudou desde a edição. Revise o cadastro antes de reenviar.";
export const LEGACY_CONFLICT_MESSAGE = "A empresa mudou desde a edição. Atualize os dados e revise o cadastro antes de reenviar.";
export function isProductReviewable(item) {
  return item?.action === "product" && item.status === "failed" && !!item.payload?.id &&
    (!item.payload.openingInventory || item.error === LEGACY_CONFLICT_MESSAGE) && (!item.errorCode || ["functions/failed-precondition", "failed-precondition"].includes(item.errorCode)) &&
    [PRODUCT_CONFLICT_MESSAGE, LEGACY_CONFLICT_MESSAGE].includes(item.error);
}

// A base nula é um cadastro com ID reservado no dispositivo: só pode criar.
export function productBaseConflict(base, exists, previous) {
  if (base === undefined) return false;
  if (base === null) return exists;
  return !exists || previous?.archived === true || productEditSnapshot(previous) !== base;
}
export function isInventoryReviewable(item) {
  return item?.action === "inventoryCount" && item.status === "failed" &&
    ["functions/aborted", "aborted"].includes(item.errorCode) &&
    !!item.payload?.productId && item.payload.kind === "count";
}

// O recibo fica no próprio estabelecimento e contém somente a base pós-gravação.
// Uma edição de outro dispositivo, outro ator ou outro produto invalida a cadeia.
export function recoveryChainConflict(receipt, uid, productId, existing) {
  return !receipt || receipt.actorUid!==uid || receipt.productRecovery?.id!==productId ||
    typeof receipt.productRecovery?.base!=="string" || productBaseConflict(receipt.productRecovery.base,!!existing,existing);
}
