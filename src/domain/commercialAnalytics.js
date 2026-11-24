import { localDateKey } from "./saleDateFilter.js";
/** Competência comercial separada do caixa: histórico importado não gera novas entradas financeiras. */
export function commercialAnalytics(data, month) {
  const sales = data.sales.filter(
    (s) =>
      s.status === "completed" &&
      !s.legacyPaymentOnly &&
      localDateKey(s.date).startsWith(month),
  );
  const total = sales.reduce((n, s) => n + s.total, 0);
  const historical = sales
    .filter((s) => s.historical)
    .reduce((n, s) => n + s.total, 0);
  const fixed = data.entries
    .filter(
      (e) =>
        e.kind === "expense" &&
        e.category === "fixed" &&
        e.due?.startsWith(month),
    )
    .reduce((n, e) => n + e.amount, 0);
  const variable = data.entries
    .filter(
      (e) =>
        e.kind === "expense" &&
        e.category === "variable" &&
        e.due?.startsWith(month),
    )
    .reduce((n, e) => n + e.amount, 0);
  const days = new Map();
  for (const sale of sales) {
    const day = localDateKey(sale.date);
    const old = days.get(day) || { day, total: 0, count: 0 };
    old.total += sale.total;
    old.count++;
    days.set(day, old);
  }
  return {
    count: sales.length,
    total,
    historical,
    fixed,
    variable,
    average: sales.length ? Math.round(total / sales.length) : 0,
    days: [...days.values()].sort((a, b) => b.day.localeCompare(a.day)),
  };
}
