/** Resume lançamentos válidos em centavos; não confunde previsão com dinheiro recebido. */
export function financeSummary(entries) {
  return entries.reduce(
    (s, e) => {
      if (!Number.isSafeInteger(e.amount) || e.amount < 0) return s;
      const income = e.kind === "income";
      if (e.status === "paid") s[income ? "income" : "expense"] += e.amount;
      else if (e.status === "planned")
        s[income ? "receivable" : "payable"] += e.amount;
      return s;
    },
    { income: 0, expense: 0, receivable: 0, payable: 0 },
  );
}
/** Série diária ou mensal de caixa realizado; meses/dias vazios permanecem visíveis. */
export function cashSeries(entries, period, annual = false) {
  const count = annual
    ? 12
    : new Date(
        Number(period.slice(0, 4)),
        Number(period.slice(5, 7)),
        0,
      ).getDate();
  let cumulative = 0;
  return Array.from({ length: count }, (_, i) => {
    const key = annual
      ? period + "-" + String(i + 1).padStart(2, "0")
      : period + "-" + String(i + 1).padStart(2, "0");
    const totals = financeSummary(
      entries.filter((e) => e.due?.startsWith(key)),
    );
    cumulative += totals.income - totals.expense;
    return { label: String(i + 1), ...totals, balance: cumulative };
  });
}
