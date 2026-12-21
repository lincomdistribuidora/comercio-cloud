import { readSaleDraft } from "./saleDraft.js";

export const saleDraftKey = (base, id) => id === "initial" ? base : base + ":" + id;
export function readSaleWorkspace(storage, base) {
  try {
    const value = JSON.parse(storage?.getItem(base + ":workspace") || "null");
    if (value?.sales?.length && value.sales.every(s => typeof s.id === "string" && typeof s.name === "string") &&
      value.sales.some(s => s.id === value.active)) return value;
  } catch { /* Recupera o rascunho anterior se os metadados estiverem inválidos. */ }
  return { active: "initial", nextNumber: 2, sales: [{ id: "initial", name: "Venda 1" }] };
}
export function addSale(workspace, id) {
  const number = workspace.nextNumber || workspace.sales.length + 1;
  return { ...workspace, active: id, nextNumber: number + 1,
    sales: [...workspace.sales, { id, name: "Venda " + number }] };
}
export function closeSale(workspace, id) {
  const sales = workspace.sales.filter(s => s.id !== id);
  return { ...workspace, sales, active: workspace.active === id ? sales[0]?.id || "" : workspace.active };
}
export function parkedSaleStatus(storage, base, id, active) {
  if (id === active) return "open";
  return readSaleDraft(storage, saleDraftKey(base, id)) ? "pending" : "open";
}
export function catalogFocus({ type, filter, product, recentIds, iconKey, normalize }) {
  if (type === "recent") {
    if (recentIds.includes(product.id)) return { type, filter };
    return { type: "category", filter: filter ? normalize(product.category) : "" };
  }
  const target = type === "icon" ? iconKey(product) : normalize(product.category);
  return { type, filter: filter && filter !== target ? target : filter };
}

/** O seletor só é necessário quando algum rascunho contém itens. */
export function saleWorkspaceItems(storage, base, workspace) {
  return Object.fromEntries(workspace.sales.map(sale => [
    sale.id, Boolean(readSaleDraft(storage, saleDraftKey(base, sale.id))?.items.length),
  ]));
}
/** Reutiliza um rascunho vazio para evitar várias vendas sem itens. */
export function emptySaleId(storage, base, workspace) {
  return workspace.sales.find(sale => !readSaleDraft(storage, saleDraftKey(base, sale.id)))?.id || "";
}

/** Somente lançamentos efetivos tornam um rascunho visível no seletor. */
export function saleActivity(draft) {
  return { items: Array.isArray(draft?.items) ? draft.items.length : 0,
    payments: Array.isArray(draft?.payments) ? draft.payments.length : 0 };
}
export function hasSaleActivity(activity) {
  return Boolean(activity && (activity.items > 0 || activity.payments > 0));
}
export function saleWorkspaceActivity(storage, base, workspace) {
  return Object.fromEntries(workspace.sales.map(sale => [
    sale.id, saleActivity(readSaleDraft(storage, saleDraftKey(base, sale.id))),
  ]));
}
