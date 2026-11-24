const DAY = 86400000;
const asDate = value => {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
export function addCalendarMonths(value, months) {
  const date = new Date(value);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, last));
  return date;
}
export function billingLifecycleStatus(billing = {}, now = Date.now()) {
  const canceledByCustomer = billing.canceledByCustomer === true || billing.cancellation?.reason === "customer_request";
  if (canceledByCustomer) return { status: "canceled_by_customer", daysOverdue: null, cancelReason: "customer_request" };
  if (billing.status === "canceled" || billing.status === "cancelled")
    return { status: "canceled", daysOverdue: null, cancelReason: billing.cancelReason || "administrative" };
  const dueAt = asDate(billing.dueAt);
  if (billing.trialType === "partner_test") {
    const expiresAt = asDate(billing.trialExpiresAt);
    if (!expiresAt) return { status: "unconfigured", daysOverdue: null, cancelReason: null };
    const graceEndsAt = new Date(expiresAt.getTime() + 3 * DAY);
    if (now <= expiresAt.getTime()) return { status: "active", daysOverdue: 0, trial: true, cancelAt: graceEndsAt.toISOString() };
    if (now <= graceEndsAt.getTime()) return { status: "pending", daysOverdue: Math.floor((now - expiresAt.getTime()) / DAY), trial: true, cancelAt: graceEndsAt.toISOString() };
    return { status: "canceled", daysOverdue: Math.floor((now - expiresAt.getTime()) / DAY), trial: true, cancelReason: "test_trial_expired" };
  }
  if (!dueAt) return { status: "unconfigured", daysOverdue: null, cancelReason: null };
  const daysOverdue = Math.max(0, Math.floor((now - dueAt.getTime()) / DAY));
  if (now <= dueAt.getTime()) return { status: "active", daysOverdue: 0, cancelReason: null };
  const cancelAt = addCalendarMonths(dueAt, 3);
  if (now >= cancelAt.getTime()) return { status: "canceled", daysOverdue, cancelReason: "non_payment", cancelAt: cancelAt.toISOString() };
  return { status: "pending", daysOverdue, cancelReason: null, cancelAt: cancelAt.toISOString() };
}
export function normalizeBillingCancellation({ requestedAt, paidThrough, actorUid }) {
  return {
    status: "canceled_by_customer",
    canceledByCustomer: true,
    cancelReason: "customer_request",
    cancellation: { reason: "customer_request", requestedAt, actorUid: actorUid || null },
    renewalsEnabled: false,
    accessUntil: paidThrough || requestedAt,
  };
}
export function usageCostCents(totals = {}, rates = {}) {
  const fields = ["functionCalls", "firestoreReads", "firestoreWrites", "metaCalls", "responseBytes"];
  return fields.reduce((sum, field) => {
    const count = Number.isFinite(totals[field]) ? Math.max(0, Math.floor(totals[field])) : 0;
    const rate = Number.isSafeInteger(rates[field]) && rates[field] >= 0 ? rates[field] : 0;
    return sum + count * rate;
  }, 0);
}
export const BILLING_DAY_MS = DAY;
