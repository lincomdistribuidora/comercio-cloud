const ACTIVE_SUPPORT_STATUSES = new Set(["open", "in_progress", "waiting_user"]);

export function supportTicketUpdatedAt(ticket) {
  const value = ticket?.updatedAt || ticket?.createdAt;
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value.toDate === "function") return value.toDate().getTime();
  if (typeof value.seconds === "number") return value.seconds * 1000;
  if (typeof value._seconds === "number") return value._seconds * 1000;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function unreadSupportTickets(tickets, seenByTicket = {}) {
  return (Array.isArray(tickets) ? tickets : []).filter((ticket) =>
    supportTicketUpdatedAt(ticket) > (Number(seenByTicket[ticket.id]) || 0)
  );
}

export function shouldShowSupportShortcut(tickets, seenByTicket = {}) {
  return (Array.isArray(tickets) ? tickets : []).some((ticket) =>
    ACTIVE_SUPPORT_STATUSES.has(ticket.status)
  ) || unreadSupportTickets(tickets, seenByTicket).length > 0;
}

export function markSupportTicketsSeen(tickets, seenByTicket = {}) {
  const next = { ...seenByTicket };
  for (const ticket of Array.isArray(tickets) ? tickets : []) {
    if (!ticket?.id) continue;
    next[ticket.id] = supportTicketUpdatedAt(ticket);
  }
  return next;
}
