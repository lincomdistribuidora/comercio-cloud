import { anonymousCardAllowed, customPaymentId, paymentChoices } from "./paymentPrices.js";

/** Formato antigo também é aceito quando a venda não possui a lista de pagamentos. */
export function existingSalePayments(sale) {
  if (Array.isArray(sale.payments)) return sale.payments;
  if (sale.payment === "credit" || (!sale.payment && sale.status === "pending")) return [];
  return [{ method:sale.payment || "cash", amount:sale.total }];
}

export function sameSalePayments(a, b) {
  return a.length === b.length && a.every((row, i) =>
    row.method === b[i]?.method && row.amount === b[i]?.amount);
}

/** Valida uma substituição sem recalcular o preço já acordado na venda. */
export function prepareSalePaymentEdit(sale, input, settings, total, now) {
  const previous = existingSalePayments(sale);
  const validAmount = n => Number.isSafeInteger(n) && n > 0 && n <= 1e11;
  if (previous.some(row => !row || typeof row.method !== "string" || !validAmount(row.amount)))
    throw Error("Pagamentos antigos exigem revisão financeira.");
  const choices = new Map(paymentChoices([], settings).map(row => [row.id, row]));
  if (!Array.isArray(input) || input.length > 30) throw Error("Pagamentos inválidos.");
  const payments = input.map((row, index) => {
    if (!row || !validAmount(row.amount) || typeof row.method !== "string") throw Error("Pagamento inválido.");
    const old = previous[index];
    if (old?.method === row.method && old.amount === row.amount) return { ...old };
    const choice = choices.get(row.method);
    const custom = !Array.isArray(settings.paymentMethods) && typeof row.label === "string" &&
      row.label.length <= 60 && row.method.startsWith("custom-") && customPaymentId(row.label) === row.method;
    if (!choice && !custom) throw Error("Forma de pagamento desabilitada ou inválida.");
    return { method:row.method, amount:row.amount, recordedAt:now,
      ...(custom ? { label:row.label.trim() } : choice?.label && row.method.startsWith("custom-") ? { label:choice.label } : {}) };
  });
  const paid = payments.reduce((sum, row) => sum + row.amount, 0);
  if (!Number.isSafeInteger(paid) || paid > total) throw Error("Os pagamentos ultrapassam o total da venda.");
  if (!sale.customerId && paid !== total) throw Error("Uma venda sem cliente identificado precisa estar integralmente paga.");
  if (!anonymousCardAllowed(settings, sale.customerId, payments))
    throw Error("A empresa exige cliente identificado para pagamentos em cartão.");
  return { previous, payments, paid, changed:!sameSalePayments(previous, payments) };
}
