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

export function matchesSponsorPaymentOwner(payment, ownerUid, ownerEmail = "") {
  if (payment?.ownerUid === ownerUid) return true;
  if (payment?.ownerUid) return false;
  const email = String(ownerEmail || "").trim().toLowerCase();
  return Boolean(email) && String(payment?.payerEmail || "").trim().toLowerCase() === email;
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

export async function findActiveSponsorPromotion(db, ownerUid, now = Date.now(), ownerEmail = "") {
  const payments = new Map();
  const ownedSnapshot = await db.collection("sponsorPayments")
    .where("ownerUid", "==", ownerUid)
    .get();
  for (const doc of ownedSnapshot.docs) payments.set(doc.id, doc.data());

  // Compatibilidade com pagamentos antigos que foram gravados antes de ownerUid
  // ser persistido. Só aceita o e-mail verificado da sessão e nunca atravessa
  // um pagamento que já esteja vinculado a outro UID.
  const normalizedEmail = String(ownerEmail || "").trim().toLowerCase();
  if (normalizedEmail) {
    const emailCandidates = [...new Set([String(ownerEmail).trim(), normalizedEmail])];
    for (const email of emailCandidates) {
      const legacySnapshot = await db.collection("sponsorPayments")
        .where("payerEmail", "==", email)
        .get();
      for (const doc of legacySnapshot.docs) {
        const payment = doc.data();
        if (matchesSponsorPaymentOwner(payment, ownerUid, normalizedEmail)) payments.set(doc.id, payment);
      }
    }
  }

  const active = [...payments.values()]
    .map((payment) => ({ payment, until: sponsorPromotionEnd(payment) }))
    .filter((item) => item.until != null && item.until > now && item.payment.billingStatus !== "expired")
    .sort((a, b) => b.until - a.until)[0];
  return active ? { active: true, until: active.until } : { active: false, until: null };
}
