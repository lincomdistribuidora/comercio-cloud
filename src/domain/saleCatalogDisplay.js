// Estoque negativo também requer atenção imediata; cadastros antigos sem mínimo usam zero.
export function saleStockTone(product) {
  const stock = Number(product.stock), minimum = Number(product.minStock ?? 0);
  if (product.stock == null || !Number.isFinite(stock)) return "unknown";
  if (stock <= 0) return "empty";
  if (!Number.isFinite(minimum)) return "unknown";
  return stock <= minimum ? "low" : "good";
}

export function activeSaleItemType(preferred, productCount, serviceCount) {
  if (productCount && !serviceCount) return "product";
  if (serviceCount && !productCount) return "service";
  return preferred;
}
