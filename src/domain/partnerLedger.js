import { allocateMarketplacePayment } from "./marketplaceLedger.js";

export const PARTNER_REVENUE_SPLIT = Object.freeze({
  partnerBps: 5000,
  bonusReserveBps: 2000,
  operationBps: 3000,
});

/** Calcula a participação do parceiro somente sobre o líquido pós-tarifa. */
export function allocatePartnerRevenue({ grossCents, gatewayFeeCents }) {
  return allocateMarketplacePayment({ grossCents, gatewayFeeCents });
}

/**
 * Ranking de desempenho por receita líquida confirmada gerada por clientes
 * indicados. A primeira metade recebe peso 2 e a segunda metade peso 1.
 */
export function rankPartnersByNetRevenue(partners) {
  if (!Array.isArray(partners)) throw new Error("Informe a lista de parceiros.");
  const normalized = partners.map((partner) => {
    if (!partner || typeof partner.id !== "string" || !partner.id.trim())
      throw new Error("Todo parceiro precisa de um identificador.");
    if (!Number.isSafeInteger(partner.netRevenueCents) || partner.netRevenueCents < 0)
      throw new Error("A receita líquida deve ser informada em centavos inteiros não negativos.");
    return { id: partner.id, netRevenueCents: partner.netRevenueCents };
  });
  const sorted = [...normalized].sort((a, b) =>
    a.netRevenueCents === b.netRevenueCents
      ? a.id.localeCompare(b.id, "pt-BR")
      : a.netRevenueCents > b.netRevenueCents ? -1 : 1,
  );
  const firstHalfSize = Math.ceil(sorted.length / 2);
  return sorted.map((partner, index) => ({
    ...partner,
    rank: index + 1,
    weight: index < firstHalfSize ? 2 : 1,
  }));
}

/** Distribui a reserva anual proporcionalmente aos pesos, sem perder centavos. */
export function distributeAnnualBonusPool(partners, reserveCents) {
  if (!Number.isSafeInteger(reserveCents) || reserveCents < 0)
    throw new Error("A reserva anual deve ser informada em centavos inteiros não negativos.");
  const ranking = rankPartnersByNetRevenue(partners);
  if (!ranking.length || reserveCents === 0)
    return ranking.map((partner) => ({ ...partner, bonusCents: 0 }));
  const totalWeight = ranking.reduce((sum, partner) => sum + partner.weight, 0);
  const rows = ranking.map((partner) => {
    const numerator = BigInt(reserveCents) * BigInt(partner.weight);
    const denominator = BigInt(totalWeight);
    return {
      ...partner,
      bonusCents: Number(numerator / denominator),
      remainder: numerator % denominator,
    };
  });
  let remaining = reserveCents - rows.reduce((sum, partner) => sum + partner.bonusCents, 0);
  const byRemainder = [...rows].sort((a, b) =>
    a.remainder === b.remainder ? a.rank - b.rank : a.remainder > b.remainder ? -1 : 1,
  );
  for (let index = 0; remaining > 0; index++, remaining--)
    byRemainder[index % byRemainder.length].bonusCents++;
  return rows.map(({ remainder: _remainder, ...partner }) => partner);
}
