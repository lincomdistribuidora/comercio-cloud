/**
 * Regras monetárias centrais do marketplace Órbita.
 * Todos os valores são inteiros em centavos. A tarifa do gateway é deduzida
 * antes da divisão do valor líquido em 50% parceiro, 20% reserva e 30% operação.
 */
export const MARKETPLACE_SPLIT = Object.freeze({
  partnerBps: 5000,
  bonusReserveBps: 2000,
  operationBps: 3000,
});

function cents(value, label, { allowZero = false } = {}) {
  if (!Number.isSafeInteger(value) || value < (allowZero ? 0 : 1) || value > 100000000000)
    throw new Error(`${label} deve ser informado em centavos inteiros válidos.`);
  return value;
}

export function allocateMarketplacePayment({ grossCents, gatewayFeeCents }) {
  const gross = cents(grossCents, "Valor bruto");
  const fee = cents(gatewayFeeCents, "Tarifa do gateway", { allowZero: true });
  if (fee > gross) throw new Error("A tarifa do gateway não pode superar o valor bruto.");

  const net = gross - fee;
  const partnerCents = Math.round(net * MARKETPLACE_SPLIT.partnerBps / 10000);
  const bonusReserveCents = Math.round(net * MARKETPLACE_SPLIT.bonusReserveBps / 10000);
  // O resíduo de arredondamento fica na operação para preservar a soma exata.
  const operationCents = net - partnerCents - bonusReserveCents;

  return Object.freeze({
    currency: "BRL",
    grossCents: gross,
    gatewayFeeCents: fee,
    netCents: net,
    partnerCents,
    bonusReserveCents,
    operationCents,
    splitBasis: "net-after-gateway-fee",
    status: "calculated",
  });
}

/**
 * Calcula a reversão de um estorno parcial/total sem ultrapassar os valores
 * originalmente distribuídos. O valor estornado é rateado proporcionalmente
 * sobre o líquido original; o arredondamento residual é atribuído à operação.
 */
export function allocateMarketplaceRefund(allocation, refundGrossCents) {
  if (!allocation || allocation.status !== "calculated")
    throw new Error("Informe uma alocação válida.");
  const refundGross = cents(refundGrossCents, "Valor do estorno");
  if (refundGross > allocation.grossCents)
    throw new Error("O estorno não pode superar o pagamento original.");

  const refundableNet = Math.max(0, allocation.netCents);
  const refundNet = allocation.grossCents === 0
    ? 0
    : Math.min(refundableNet, Math.round(refundGross * refundableNet / allocation.grossCents));
  const partnerReversalCents = Math.min(allocation.partnerCents,
    Math.round(refundNet * allocation.partnerCents / (allocation.netCents || 1)));
  const bonusReversalCents = Math.min(allocation.bonusReserveCents,
    Math.round(refundNet * allocation.bonusReserveCents / (allocation.netCents || 1)));
  const operationReversalCents = Math.min(allocation.operationCents,
    refundNet - partnerReversalCents - bonusReversalCents);

  return Object.freeze({
    refundGrossCents: refundGross,
    refundNetCents: refundNet,
    partnerReversalCents,
    bonusReserveReversalCents: bonusReversalCents,
    operationReversalCents,
    status: "reversal-pending-provider-confirmation",
  });
}
