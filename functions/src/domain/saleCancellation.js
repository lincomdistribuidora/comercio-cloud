// Valores recebidos no fechamento original. Recebimentos posteriores exigem revisão financeira.
export function cancellationPayments(sale) {
  if (sale.status === "pending") return [];
  const payments = Array.isArray(sale.payments) ? sale.payments :
    sale.payment === "credit" ? [] : [{ method:sale.payment || "cash", amount:sale.total }];
  if (!Number.isSafeInteger(sale.total) || sale.total < 0 ||
      payments.some(p => !p || typeof p.method !== "string" || !Number.isSafeInteger(p.amount) || p.amount <= 0) ||
      payments.reduce((sum,p) => sum + p.amount, 0) > sale.total)
    throw Error("Pagamentos antigos exigem revisão financeira.");
  return payments;
}
