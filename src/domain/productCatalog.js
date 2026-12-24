import { sortTableRows } from "./tableTools.js";

export const PRODUCT_SORT_OPTIONS = [
  ["name:asc", "Nome (A–Z)"], ["name:desc", "Nome (Z–A)"],
  ["category:asc", "Categoria (A–Z)"], ["category:desc", "Categoria (Z–A)"],
  ["sku:asc", "Código (crescente)"], ["sku:desc", "Código (decrescente)"],
  ["variant:asc", "Tamanho (crescente)"], ["variant:desc", "Tamanho (decrescente)"],
  ["price:asc", "Menor preço"], ["price:desc", "Maior preço"],
  ["stock:asc", "Menor estoque"], ["stock:desc", "Maior estoque"],
];

export const catalogCategoryKey = value => "category:" + String(value || "")
  .normalize("NFD").replace(/\p{M}/gu, "").trim().toLocaleLowerCase("pt-BR");

export function catalogCategoryGroups(products, matching, records, locale = "pt-BR") {
  const counts = new Map();
  for (const product of matching) {
    const key = catalogCategoryKey(product.category);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const groups = new Map();
  for (const product of products) {
    const key = catalogCategoryKey(product.category);
    if (groups.has(key)) continue;
    const record = records.get(key);
    groups.set(key, {
      label: record?.name || String(product.category || "").trim() || "Sem categoria",
      product: { productIcon: record?.iconId || product.productIcon || "cart" },
      count: counts.get(key) || 0,
    });
  }
  return [...groups.entries()].sort((a, b) => a[1].label.localeCompare(b[1].label, locale, { sensitivity: "base" }));
}

export function sortCatalogProducts(products, sort, locale = "pt-BR", price = product => product.price) {
  const [key, direction] = sort.split(":");
  // O nome visível e o preço efetivamente apresentado acompanham cada perfil.
  const rows = products.map(product => ({
    product,
    value: key === "name" ? (product.namingMode === "invoice" && product.invoiceName ? product.invoiceName : product.name)
      : key === "price" ? Number(price(product) ?? 0)
      : key === "stock" ? Number(product.stock ?? 0)
      : product[key],
  }));
  return sortTableRows(rows, "value", direction, locale).map(row => row.product);
}
