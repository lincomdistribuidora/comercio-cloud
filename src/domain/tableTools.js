/** Ordenação estável, numérica para quantidades e localizada para textos; nunca altera a origem. */
export function sortTableRows(rows, key, direction = "asc", locale = "pt-BR") {
  const collator = new Intl.Collator(locale, {
    numeric: true,
    sensitivity: "base",
  });
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const av = key === "date" ? Date.parse(a.row[key]) : a.row[key];
      const bv = key === "date" ? Date.parse(b.row[key]) : b.row[key];
      const result =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : collator.compare(String(av ?? ""), String(bv ?? ""));
      return (direction === "desc" ? -result : result) || a.index - b.index;
    })
    .map(({ row }) => row);
}
/** Busca compartilhada pelos autocompletes; limita apenas a apresentação, não os dados pesquisados. */
export function autocompleteMatches(options, query) {
  const normalized = (text) =>
    String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const terms = normalized(query).trim().split(/\s+/).filter(Boolean);
  return options.filter((o) =>
    terms.every((term) =>
      normalized([o.label, o.searchText, o.description].join(" ")).includes(
        term,
      ),
    ),
  );
}
/** Histórico por calendário local, com dias e períodos mais recentes primeiro. */
export function movementGroups(rows) {
  const years = new Map();
  for (const row of sortTableRows(rows, "date", "desc")) {
    const date = new Date(row.date);
    if (!Number.isFinite(date.getTime())) continue;
    const year = date.getFullYear(),
      month = date.getMonth(),
      day = date.getDate();
    if (!years.has(year))
      years.set(year, { year, count: 0, months: new Map() });
    const y = years.get(year);
    y.count++;
    if (!y.months.has(month))
      y.months.set(month, { month, count: 0, days: new Map() });
    const m = y.months.get(month);
    m.count++;
    if (!m.days.has(day)) m.days.set(day, { day, rows: [] });
    m.days.get(day).rows.push(row);
  }
  return [...years.values()]
    .sort((a, b) => b.year - a.year)
    .map((y) => ({
      ...y,
      months: [...y.months.values()]
        .sort((a, b) => b.month - a.month)
        .map((m) => ({
          ...m,
          days: [...m.days.values()].sort((a, b) => b.day - a.day),
        })),
    }));
}
