const calendar = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
});
const monthName = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", month: "long" });

function timestamp(report) {
  return report.createdAt ? new Date(report.createdAt).getTime() : NaN;
}

export function groupQualityReports(reports) {
  const sorted = [...reports].sort((a, b) =>
    (Number.isFinite(timestamp(b)) ? timestamp(b) : -Infinity) -
    (Number.isFinite(timestamp(a)) ? timestamp(a) : -Infinity));
  const years = new Map();
  for (const report of sorted) {
    const date = timestamp(report);
    const valid = Number.isFinite(date);
    const parts = valid ? Object.fromEntries(calendar.formatToParts(date).map(part => [part.type, part.value])) : {};
    const yearKey = parts.year ?? "unknown";
    const monthKey = parts.month ?? "unknown";
    const dayKey = parts.day ?? "unknown";
    if (!years.has(yearKey)) years.set(yearKey, { key: yearKey, label: parts.year ?? "Data não informada", count: 0, months: new Map() });
    const year = years.get(yearKey);
    if (!year.months.has(monthKey)) year.months.set(monthKey, { key: monthKey, label: valid ? monthName.format(date) : "Mês não informado", count: 0, days: new Map() });
    const month = year.months.get(monthKey);
    if (!month.days.has(dayKey)) month.days.set(dayKey, { key: dayKey, label: valid ? parts.day + "/" + parts.month + "/" + parts.year : "Dia não informado", reports: [] });
    const day = month.days.get(dayKey);
    day.reports.push(report);
    year.count++;
    month.count++;
  }
  return { sorted, years: [...years.values()].map(year => ({ ...year, months: [...year.months.values()].map(month => ({ ...month, days: [...month.days.values()] })) })) };
}
