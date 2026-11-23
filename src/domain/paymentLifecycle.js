import { allocateMarketplacePayment, allocateMarketplaceRefund } from "./marketplaceLedger.js";

export const PAYMENT_METHODS = Object.freeze(["card", "pix", "boleto"]);
export const PAYMENT_STATUSES = Object.freeze(["pending", "authorized", "paid", "failed", "canceled", "partially_refunded", "refunded"]);

const transitions = Object.freeze({
  pending: new Set(["authorized", "paid", "failed", "canceled"]),
  authorized: new Set(["paid", "failed", "canceled"]),
  paid: new Set(["partially_refunded", "refunded"]),
  partially_refunded: new Set(["partially_refunded", "refunded"]),
  failed: new Set(),
  canceled: new Set(),
  refunded: new Set(),
});

function validCents(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0 || value > 100000000000)
    throw new Error(label + " deve ser um valor positivo em centavos inteiros.");
  return value;
}

export function createBillingPayment({
  id, payerType, payerId, tenantId = null, planId = null, amountCents,
  gatewayFeeCents = 0, method, recurrence = "one-time", period = null,
}) {
  if (typeof id !== "string" || !id.trim()) throw new Error("Identificador do pagamento obrigatório.");
  if (!["tenant", "partner", "sponsor"].includes(payerType)) throw new Error("Tipo de pagador inválido.");
  if (typeof payerId !== "string" || !payerId.trim()) throw new Error("Identificador do pagador obrigatório.");
  if (!PAYMENT_METHODS.includes(method)) throw new Error("Meio de pagamento inválido.");
  if (!["one-time", "monthly"].includes(recurrence)) throw new Error("Recorrência inválida.");
  const grossCents = validCents(amountCents, "Valor");
  if (!Number.isSafeInteger(gatewayFeeCents) || gatewayFeeCents < 0 || gatewayFeeCents > grossCents)
    throw new Error("Tarifa do gateway inválida.");
  if (recurrence === "monthly" && method !== "card")
    throw new Error("Recorrência automática mensal exige cartão; Pix e boleto geram cobranças por vencimento.");
  return Object.freeze({
    id,
    payerType,
    payerId,
    tenantId,
    planId,
    grossCents,
    gatewayFeeCents,
    method,
    recurrence,
    period,
    currency: "BRL",
    status: "pending",
    processedEventIds: [],
    allocation: null,
    refund: null,
  });
}

export function applyBillingEvent(payment, event) {
  if (!payment || !PAYMENT_STATUSES.includes(payment.status)) throw new Error("Pagamento inválido.");
  if (!event || typeof event.id !== "string" || !event.id.trim()) throw new Error("Evento precisa de identificador idempotente.");
  if (payment.processedEventIds.includes(event.id))
    return { payment, replayed: true };
  const target = ({
    "payment.authorized": "authorized",
    "payment.approved": "paid",
    "payment.rejected": "failed",
    "payment.cancelled": "canceled",
    "payment.partially_refunded": "partially_refunded",
    "payment.refunded": "refunded",
  })[event.type];
  if (!target) throw new Error("Tipo de evento de pagamento desconhecido.");
  if (!transitions[payment.status].has(target)) {
    if (payment.status === target) return { payment: { ...payment, processedEventIds: [...payment.processedEventIds, event.id] }, replayed: false };
    throw new Error("Transição de pagamento não permitida: " + payment.status + " → " + target + ".");
  }
  let allocation = payment.allocation;
  let refund = payment.refund;
  if (target === "paid" && !allocation)
    allocation = allocateMarketplacePayment({ grossCents: payment.grossCents, gatewayFeeCents: payment.gatewayFeeCents });
  if (target === "partially_refunded" || target === "refunded") {
    if (!allocation) throw new Error("Pagamento ainda não possui alocação confirmada.");
    const refundGrossCents = event.refundGrossCents ?? payment.grossCents;
    const previousRefundGrossCents = payment.refund?.refundGrossCents || 0;
    if (refundGrossCents <= previousRefundGrossCents)
      throw new Error("O estorno acumulado deve aumentar em relação ao valor já estornado.");
    if (target === "partially_refunded" && refundGrossCents >= payment.grossCents)
      throw new Error("Use o evento de estorno total para devolver o pagamento integral.");
    if (target === "refunded" && refundGrossCents !== payment.grossCents)
      throw new Error("Estorno total deve corresponder ao valor bruto integral.");
    refund = allocateMarketplaceRefund(allocation, refundGrossCents);
  }
  return {
    payment: {
      ...payment,
      status: target,
      allocation,
      refund,
      processedEventIds: [...payment.processedEventIds, event.id],
    },
    replayed: false,
  };
}

export function nextMonthlyPeriod(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) throw new Error("Data de cobrança inválida.");
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 2, 0)).getUTCDate();
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, Math.min(start.getUTCDate(), lastDay)));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
