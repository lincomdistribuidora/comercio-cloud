/** Meios recebidos: cartão de crédito nunca significa fiado. Valores em centavos. */
export const PAYMENT_METHODS = ["cash", "pix", "credit_card", "debit_card"];
/** Rejeita arredondamentos, valores negativos e meios de pagamento desconhecidos. */
export function validPayments(payments) {
  if (!Array.isArray(payments) || payments.length > 30)
    throw new Error("Pagamentos inválidos.");
  return payments.map((p) => {
    if (
      !PAYMENT_METHODS.includes(p.method) ||
      !Number.isSafeInteger(p.amount) ||
      p.amount <= 0 ||
      p.amount > 1e11
    )
      throw new Error("Pagamento inválido.");
    return { method: p.method, amount: p.amount };
  });
}
/** Extrato imutável: positivo é crédito do cliente; negativo é dívida. */
export function customerSummary(data, customerId) {
  let balance = 0;
  const events = (data.customerLedger || []).filter(
    (e) => e.customerId === customerId,
  );
  const statement = events.map((e) => ({
    ...e,
    balance: (balance += e.amount),
  }));
  const sales = data.sales.filter(
    (s) => s.customerId === customerId && s.status === "completed",
  );
  return {
    balance,
    debt: Math.max(0, -balance),
    credit: Math.max(0, balance),
    spent: sales.reduce((n, s) => n + s.total, 0),
    received:
      sales
        .filter((s) => s.historical)
        .reduce(
          (n, s) => n + (s.payments || []).reduce((n, p) => n + p.amount, 0),
          0,
        ) +
      events
        .filter((e) => e.kind === "payment")
        .reduce((n, e) => n + e.amount, 0),
    statement,
    sales,
  };
}
/** Distribui créditos e recebimentos pela dívida mais antiga, sem gerar caixa novamente. */
export function reconcileCustomer(data, customerId) {
  const events = data.customerLedger.filter((e) => e.customerId === customerId);
  const charges = events
    .filter((e) => e.amount < 0)
    .map((e) => ({ ...e, remaining: -e.amount }));
  let available = 0;
  for (const credit of events.filter((e) => e.amount > 0)) {
    let amount = credit.amount;
    if (credit.allocationSaleId)
      for (const charge of charges.filter(
        (e) => e.saleId === credit.allocationSaleId,
      )) {
        const used = Math.min(amount, charge.remaining);
        charge.remaining -= used;
        amount -= used;
      }
    available += amount;
  }
  for (const sale of data.sales.filter((s) => s.customerId === customerId))
    sale.outstanding = 0;
  for (const charge of charges) {
    const used = Math.min(available, charge.remaining);
    available -= used;
    charge.remaining -= used;
    if (charge.kind === "sale") {
      const sale = data.sales.find((s) => s.id === charge.saleId);
      if (sale) sale.outstanding += charge.remaining;
    }
  }
  data.entries = data.entries.filter(
    (e) => !(e.category === "receivable" && e.customerId === customerId),
  );
  for (const sale of data.sales.filter(
    (s) =>
      s.customerId === customerId &&
      s.status === "completed" &&
      s.outstanding > 0,
  )) {
    data.entries.push({
      id: "due-" + sale.id,
      saleId: sale.id,
      customerId,
      description: "Saldo a receber • " + sale.product,
      amount: sale.outstanding,
      kind: "income",
      status: "planned",
      due: sale.date.slice(0, 10),
      category: "receivable",
    });
  }
}
