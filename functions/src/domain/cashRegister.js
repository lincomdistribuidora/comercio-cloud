/** Valores monetários são sempre inteiros em centavos. */
export function allocateTender(method, tendered, remaining) {
  if (!Number.isSafeInteger(tendered) || tendered <= 0 ||
      !Number.isSafeInteger(remaining) || remaining <= 0 ||
      (method !== "cash" && tendered > remaining)) return null;
  const amount = Math.min(tendered, remaining);
  return { amount, change: tendered - amount };
}

export function cashBalances(opening, entries, movements) {
  const balances = {};
  const add = (method, field, amount) => {
    if (typeof method !== "string" || !/^(cash|pix|debit_card|credit_card|custom-[a-z0-9-]{1,60})$/.test(method) ||
        !Number.isSafeInteger(amount) || amount < 0) return;
    if (!Object.hasOwn(balances, method))
      balances[method] = { opening:0, income:0, expense:0, deposits:0, withdrawals:0, expected:0 };
    const row = balances[method];
    row[field] += amount;
    row.expected = row.opening + row.income - row.expense + row.deposits - row.withdrawals;
  };
  for (const [method, amount] of Object.entries(opening || {})) add(method, "opening", amount);
  for (const entry of entries || []) {
    if (entry.status === "paid" && ["income", "expense"].includes(entry.kind))
      add(entry.method, entry.kind, entry.amount);
  }
  for (const movement of movements || []) {
    if (movement.kind === "deposit" || movement.kind === "withdrawal")
      add(movement.method, movement.kind === "deposit" ? "deposits" : "withdrawals", movement.amount);
  }
  return balances;
}
