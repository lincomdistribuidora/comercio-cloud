/** Chave do dia no fuso local; evita deslocar o calendário ao converter para UTC. */
export function localDateKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
/** Datas de início/fim são dias locais inclusivos; faixa incompleta/invertida não mostra registros. */
export function saleInDateRange(sale, start, end) {
  const key = localDateKey(sale.date);
  return !!(key && start && end && start <= end && key >= start && key <= end);
}
