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
/** Mesa tem uma venda global e apenas a parte atribuída aparece em cada conta de cliente. */
export function customerPurchases(data, customerId) {
  const sales = Array.isArray(data?.sales) ? data.sales : [];
  return sales
    .filter((s) => s.status === "completed")
    .flatMap((sale) => {
      if (sale.customerId === customerId) return [sale];
      const allocation = sale.allocations?.find(
        (a) => a.customerId === customerId,
      );
      return allocation
        ? [
            {
              ...sale,
              customerId,
              total: allocation.amount,
              outstanding: allocation.outstanding,
              payments: allocation.payments,
              tableAllocation: true,
            },
          ]
        : [];
    });
}
/** Extrato imutável: positivo é crédito do cliente; negativo é dívida. */
export function customerSummary(data, customerId) {
  let balance = 0;
  const events = (Array.isArray(data?.customerLedger) ? data.customerLedger : []).filter(
    (e) => e.customerId === customerId,
  );
  const statement = events.map((e) => ({
    ...e,
    balance: (balance += e.amount),
  }));
  const sales = customerPurchases(data, customerId);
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
        .filter((e) => e.kind === "payment" || e.kind === "paymentReversal")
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
  for (const sale of data.sales) {
    const allocation = sale.allocations?.find(
      (a) => a.customerId === customerId,
    );
    if (allocation) allocation.outstanding = 0;
  }
  for (const charge of charges) {
    const used = Math.min(available, charge.remaining);
    available -= used;
    charge.remaining -= used;
    if (charge.kind === "sale") {
      const sale = data.sales.find((s) => s.id === charge.saleId);
      if (sale) {
        const allocation = sale.allocations?.find(
          (a) => a.customerId === customerId,
        );
        if (allocation) allocation.outstanding += charge.remaining;
        else sale.outstanding += charge.remaining;
      }
    }
  }
  for (const sale of data.sales.filter((s) => s.allocations))
    sale.outstanding = sale.allocations.reduce((n, a) => n + a.outstanding, 0);
  data.entries = data.entries.filter(
    (e) => !(e.category === "receivable" && e.customerId === customerId),
  );
  for (const sale of customerPurchases(data, customerId).filter(
    (s) => s.outstanding > 0,
  )) {
    data.entries.push({
      id: "due-" + sale.id + (sale.tableId ? "-" + customerId : ""),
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
