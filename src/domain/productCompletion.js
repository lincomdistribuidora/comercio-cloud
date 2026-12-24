/** O destaque usa os mesmos critérios de preenchimento do cadastro, inclusive zero. */
export const REQUIRED_PRODUCT_FIELDS = ["name", "unit", "packName", "packSize", "price", "cost", "minStock"];
export const OPTIONAL_PRODUCT_FIELDS = ["sku", "category", "variant", "productFamily", "description", "invoiceName", "barcode"];
export function productFieldCompletion(name, value) {
  if (String(value ?? "").trim()) return "";
  if (REQUIRED_PRODUCT_FIELDS.includes(name)) return "required";
  if (OPTIONAL_PRODUCT_FIELDS.includes(name)) return "optional";
  return "";
}
export function inventoryStockTone(count, minimum) {
  if (count == null || !String(count).trim() || !Number.isSafeInteger(Number(count))) return "";
  if (Number(count) <= 0) return "empty";
  if (minimum == null || !String(minimum).trim() || !Number.isFinite(Number(minimum)) || Number(minimum) < 0) return "";
  return Number(count) <= Number(minimum) ? "low" : "good";
}
