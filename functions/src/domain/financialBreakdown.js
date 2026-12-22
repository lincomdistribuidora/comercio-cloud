import { cashBusinessDate, cashDateRange } from "./cashPolicy.js";

export function financialMonth(month) {
  if (typeof month !== "string" || !/^\d{4}(-(?:0[1-9]|1[0-2]))?$/.test(month)) throw Error("Período inválido.");
  const [year, n] = month.split("-").map(Number);
  if (year < 2000 || year > 2100) throw Error("Ano inválido.");
  const first = n ? month + "-01" : month + "-01-01";
  const last = n ? new Date(Date.UTC(year, n, 0)).toISOString().slice(0, 10) : month + "-12-31";
  return { first, last, ...cashDateRange(first, last) };
}

export function financialBreakdown(sales, entries, month) {
  const methods = {}, paidMethods = {}, costMethods = {}, days = {};
  const result = { count:0, total:0, historical:0, fixed:0, variable:0, average:0, days:[],
    methods, paidMethods, costMethods, unpaid:0, income:0, expense:0, receivable:0, payable:0 };
  const add = (map, key, amount, kind) => {
    if (!Number.isSafeInteger(amount) || amount < 0) return;
    key = typeof key === "string" && /^(cash|pix|debit_card|credit_card|card|custom-[a-z0-9-]{1,60})$/.test(key) ? key : "unknown";
    const row = map[key] ||= kind ? { income:0, expense:0 } : 0;
    if (kind) row[kind] += amount;
    else map[key] = row + amount;
  };
  for (const sale of sales) {
    const day = typeof sale.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sale.date) ? sale.date : cashBusinessDate(sale.date);
    if (sale.status !== "completed" || sale.legacyPaymentOnly || !day.startsWith(month)) continue;
    result.count++; result.total += sale.total || 0;
    if (sale.historical) result.historical += sale.total || 0;
    const d = days[day] ||= { day, total:0, count:0 }; d.total += sale.total || 0; d.count++;
    const payments = Array.isArray(sale.payments) ? sale.payments :
      sale.payment && sale.payment !== "credit" ? [{ method:sale.payment, amount:sale.total }] : [];
    let received = 0;
    for (const p of payments) if (Number.isSafeInteger(p.amount) && p.amount > 0) {
      add(methods, p.method, p.amount); received += p.amount;
    }
    result.unpaid += Math.max(0, (sale.total || 0) - received);
  }
  for (const entry of entries) {
    if (!entry.due?.startsWith(month) || !Number.isSafeInteger(entry.amount) || entry.amount < 0) continue;
    const income = entry.kind === "income";
    if (entry.status === "paid") {
      result[income ? "income" : "expense"] += entry.amount;
      add(paidMethods, entry.method, entry.amount, income ? "income" : "expense");
      if (!income && ["fixed","variable"].includes(entry.category)) {
        const id = typeof entry.method === "string" && /^(cash|pix|debit_card|credit_card|card|custom-[a-z0-9-]{1,60})$/.test(entry.method) ? entry.method : "unknown";
        const cost = costMethods[id] ||= { fixed:0, variable:0 };
        cost[entry.category] += entry.amount;
      }
    } else if (entry.status === "planned") result[income ? "receivable" : "payable"] += entry.amount;
    if (!income && entry.category === "fixed") result.fixed += entry.amount;
    if (!income && entry.category === "variable") result.variable += entry.amount;
  }
  result.average = result.count ? Math.round(result.total / result.count) : 0;
  result.days = Object.values(days).sort((a,b) => b.day.localeCompare(a.day));
  return result;
}
