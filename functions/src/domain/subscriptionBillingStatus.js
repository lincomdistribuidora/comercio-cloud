/** Deriva a situação comercial a partir do vencimento registrado, sem executar cancelamentos. */
export function subscriptionBillingStatus({ plan, billingStatus, dueAt }, now = Date.now()) {
  if (plan === "free") return { status: "free", daysOverdue: null };
  if (billingStatus === "canceled" || billingStatus === "cancelled")
    return { status: "canceled", daysOverdue: null };

  let dueDate = null;
  if (dueAt?.toDate instanceof Function) dueDate = dueAt.toDate();
  else if (typeof dueAt?.seconds === "number") dueDate = new Date(dueAt.seconds * 1000);
  else if (dueAt) dueDate = new Date(dueAt);

  if (!dueDate || Number.isNaN(dueDate.getTime()))
    return { status: "unconfigured", daysOverdue: null };

  const daysOverdue = Math.max(0, Math.floor((now - dueDate.getTime()) / 86400000));
  return {
    status: daysOverdue <= 30 ? "active" : daysOverdue <= 60 ? "pending" : "canceled",
    daysOverdue,
  };
}
