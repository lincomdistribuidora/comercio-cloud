/** Agrupa registros no calendário local, sem alterar a ordem ou os dados da origem. */
export function customerPeriods(rows, values) {
  const years = new Map();
  for (const row of [...rows].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))) {
    const date = new Date(row.date);
    if (!Number.isFinite(date.getTime())) continue;
    const year = date.getFullYear(), month = date.getMonth();
    if (!years.has(year)) years.set(year, { year, totals: {}, months: new Map() });
    const y = years.get(year);
    if (!y.months.has(month)) y.months.set(month, { month, totals: {}, rows: [] });
    const m = y.months.get(month);
    m.rows.push(row);
    for (const [key, value] of Object.entries(values(row))) {
      y.totals[key] = (y.totals[key] || 0) + value;
      m.totals[key] = (m.totals[key] || 0) + value;
    }
  }
  return [...years.values()].sort((a, b) => b.year - a.year).map((y) => ({ ...y, months: [...y.months.values()].sort((a, b) => b.month - a.month) }));
}
/** Diferença do registro (pagamentos na compra menos valor comprado), não saldo atual. */
export function purchaseValues(sale) {
  const spent = sale.total;
  const received = (sale.payments || []).reduce((n, p) => n + p.amount, 0);
  return { spent, received, difference: received - spent };
}
