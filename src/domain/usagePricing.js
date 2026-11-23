export const USAGE_RATE_UNITS = Object.freeze({
  functionCalls: 1000,
  firestoreReads: 1000,
  firestoreWrites: 1000,
  metaCalls: 1000,
  responseBytes: 1_000_000_000,
});

export const USAGE_RATE_LABELS = Object.freeze({
  functionCalls: "por 1.000 chamadas de Functions",
  firestoreReads: "por 1.000 leituras do Firestore",
  firestoreWrites: "por 1.000 gravações do Firestore",
  metaCalls: "por 1.000 chamadas à Meta",
  responseBytes: "por GB de resposta observado",
});

/**
 * Preços são centavos por unidade de cobrança. Métricas sem preço configurado
 * permanecem explicitamente não precificadas e impedem fechar uma cobrança.
 */
export function calculateUsageCharge({ totals = {}, rates = {}, invoiceFeeCents = 0, paymentMethod = "card" }) {
  if (!Number.isSafeInteger(invoiceFeeCents) || invoiceFeeCents < 0)
    throw new Error("A tarifa de emissão deve ser um inteiro não negativo em centavos.");
  if (!["card", "pix", "boleto"].includes(paymentMethod))
    throw new Error("Meio de pagamento inválido.");
  let usageCents = 0;
  const lines = [];
  const unpricedFields = [];
  for (const [field, units] of Object.entries(USAGE_RATE_UNITS)) {
    const quantity = Number.isSafeInteger(totals[field]) && totals[field] >= 0 ? totals[field] : 0;
    const rate = rates[field];
    if (!Number.isSafeInteger(rate) || rate < 0) {
      unpricedFields.push(field);
      continue;
    }
    const amountCents = Math.round(quantity * rate / units);
    usageCents += amountCents;
    lines.push({ field, quantity, rateCentsPerUnit: rate, divisor: units, amountCents });
  }
  const appliedInvoiceFeeCents = paymentMethod === "boleto" && usageCents > 0 ? invoiceFeeCents : 0;
  return {
    currency: "BRL",
    usageCents,
    invoiceFeeCents: appliedInvoiceFeeCents,
    totalCents: usageCents + appliedInvoiceFeeCents,
    lines,
    unpricedFields,
    complete: unpricedFields.length === 0,
    billable: unpricedFields.length === 0 && usageCents + appliedInvoiceFeeCents > 0,
  };
}
