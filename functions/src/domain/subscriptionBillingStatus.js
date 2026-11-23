import { billingLifecycleStatus } from "./billingLifecycle.js";
/** Compatibilidade com consumidores antigos; o ciclo agendado persiste os estados no Firestore. */
export function subscriptionBillingStatus({ plan, billingStatus, dueAt, billing, subscription }, now = Date.now()) {
  if (plan === "free") return { status: "free", daysOverdue: null };
  const current = billing || subscription || { status: billingStatus, dueAt };
  return billingLifecycleStatus(current, now);
}
