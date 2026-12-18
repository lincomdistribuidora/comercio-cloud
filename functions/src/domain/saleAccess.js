/** Vendedores veem e alteram apenas suas vendas, salvo liberação da empresa. */
export function canViewSale(member, settings, sale, uid) {
  if (member?.role !== "seller") return true;
  return sale?.actorUid === uid || settings?.sellerViewAllSales === true;
}
export function canEditSale(member, settings, sale, uid) {
  if (!member?.active) return false;
  if (member.role === "owner") return true;
  if (!member.permissions?.includes("sales.create")) return false;
  if (sale?.actorUid === uid) return true;
  if (member.role === "seller") return settings?.sellerViewAllSales === true && settings?.sellerEditAllSales === true;
  return member.permissions?.includes("sales.approve") === true;
}
/** Mantém timestamps do rascunho como informação do dispositivo, limitando valores inválidos. */
export function draftTime(value, fallback) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) return fallback;
  const n = Date.parse(value), end = Date.parse(fallback);
  return Number.isFinite(n) && n <= end + 300000 && n >= end - 30 * 86400000 ? value : fallback;
}
