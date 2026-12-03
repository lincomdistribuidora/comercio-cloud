/** Situação usa unidades-base; mínimo zero desativa o alerta, mas estoque zero continua zerado. */
export function stockStatus(p) {
  return p.stock === 0
    ? "empty"
    : (p.minStock || 0) > 0 && p.stock <= (p.minStock || 0)
      ? "low"
      : "normal";
}
/** Inventário e sugestão de reposição; custo zero não é considerado margem confiável. */
export function inventoryReport(products = []) {
  const rows = Array.isArray(products) ? products : [];
  return rows.map((p) => ({
    ...p,
    minStock: p.minStock || 0,
    status: stockStatus(p),
    replenish: Math.max(0, (p.minStock || 0) - p.stock),
    costValue: p.stock * (p.cost || 0),
    saleValue: p.stock * p.price,
  }));
}
/** CSV UTF-8 seguro para planilhas, incluindo proteção de fórmulas em textos importados. */
export function reportCSV(headers, rows) {
  const cell = (v) => {
    let text = String(v ?? "");
    if (/^[\s]*[=+@-]/.test(text) && typeof v !== "number") text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")
  );
}
