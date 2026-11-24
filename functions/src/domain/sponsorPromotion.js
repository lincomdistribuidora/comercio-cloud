const PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

function timestampMillis(value) {
  if (value && typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string" || typeof value === "number") {
    const parsed = typeof value === "number" ? value : Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (value && Number.isFinite(value.seconds)) return value.seconds * 1000;
  return null;
}

/** A divulgação tem 30 dias; mensalidades preservam os 3 dias de tolerância já contratados. */
export function sponsorPromotionEnd(payment) {
  if (!payment || payment.status !== "approved") return null;
  // Pagamentos aprovados por versões anteriores podem não ter confirmedAt.
  // createdAt é um fallback conservador: nunca estende a validade além de 30/33 dias da criação.
  const verifiedAt = timestampMillis(payment.confirmedAt);
  const startedAt = verifiedAt ?? timestampMillis(payment.createdAt);
  if (startedAt == null) return null;
  if (payment.sponsorshipType === "monthly") {
    return timestampMillis(payment.gracePeriodEndsAt) ??
      (verifiedAt != null ? timestampMillis(payment.expiresAt) : null) ??
      timestampMillis(payment.validUntil) ??
      startedAt + 33 * 24 * 60 * 60 * 1000;
  }
  return startedAt + PERIOD_MS;
}

export function isSponsorPromotionActive(payment, now = Date.now()) {
  const end = sponsorPromotionEnd(payment);
  return end != null && end > now && payment.billingStatus !== "expired";
}

export async function findActiveSponsorPromotion(db, ownerUid, now = Date.now()) {
  const snapshot = await db.collection("sponsorPayments")
    .where("ownerUid", "==", ownerUid)
    .get();
  const active = snapshot.docs
    .map((doc) => ({ payment: doc.data(), until: sponsorPromotionEnd(doc.data()) }))
    .filter((item) => item.until != null && item.until > now && item.payment.billingStatus !== "expired")
    .sort((a, b) => b.until - a.until)[0];
  return active ? { active: true, until: active.until } : { active: false, until: null };
}
