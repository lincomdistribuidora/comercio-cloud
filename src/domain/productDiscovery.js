const normalized = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
/** Busca em todos os dados operacionais do produto, sem depender de acentos. */
export function searchProducts(products, query = "", category = "") {
  const terms = normalized(query).trim().split(/\s+/).filter(Boolean);
  return products.filter(
    (p) =>
      !p.archived &&
      (!category || p.category === category) &&
      terms.every((term) =>
        normalized(
          [
            p.name,
            p.invoiceName,
            p.description,
            p.sku,
            p.barcode,
            p.category,
            p.variant,
            p.productFamily,
            p.packName,
            p.packSize,
            p.unit,
            p.stock,
            p.price,
            p.cost,
            p.minStock,
            p.productIcon,
          ].join(" "),
        ).includes(term),
      ),
  );
}
/** Cinco favoritos do cliente e até cinco produtos recentes da loja, sem repetir IDs. */
export function productRecommendations(data, customerId) {
  const products = Array.isArray(data?.products) ? data.products : [];
  const sales = Array.isArray(data?.sales) ? data.sales : [];
  const available = new Set(
    products.filter((p) => !p.archived).map((p) => p.id),
  );
  const counts = new Map(),
    recent = [];
  for (const sale of [...sales]
    .filter((s) => s.status === "completed")
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))) {
    for (const item of sale.items || []) {
      if (!available.has(item.productId)) continue;
      if (customerId && sale.customerId === customerId)
        counts.set(
          item.productId,
          (counts.get(item.productId) || 0) + item.quantity,
        );
      if (!recent.includes(item.productId)) recent.push(item.productId);
    }
  }
  const favorites = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([id]) => id);
  return {
    favorites,
    recent: recent.filter((id) => !favorites.includes(id)).slice(0, 5),
  };
}
