/** Totais líquidos das vendas atuais atribuídos ao vendedor original. */
export function cashEmployeeReport(sales, sessions, from, to, businessDate) {
  const people = {};
  const events = (actor, event) => { if (actor) (actor.events ||= []).push(event); };
  const person = uid => {
    if (!uid) return null;
    return people[uid] ||= { uid, sales:0, cancelled:0, edits:0, deposits:0, withdrawals:0, payments:{} };
  };
  const inRange = date => { const day = businessDate(date); return day && day >= from && day <= to; };
  for (const sale of sales) {
    if (!sale.cashSessionId || !inRange(sale.date)) continue;
    const seller = sale.status === "completed" ? person(sale.actorUid) : null;
    if (seller) {
      seller.sales++;
      events(seller, { kind:"Venda", date:sale.date, amount:(sale.payments || []).reduce((sum, p) => sum + (Number.isSafeInteger(p.amount) ? p.amount : 0), 0) });
      for (const payment of sale.payments || []) {
        if (!Number.isSafeInteger(payment.amount) || payment.amount <= 0 || !payment.method) continue;
        seller.payments[payment.method] = (seller.payments[payment.method] || 0) + payment.amount;
      }
    }
    if (sale.status === "cancelled" && inRange(sale.cancelledAt)) {
      const actor = person(sale.cancelledBy || sale.actorUid);
      if (actor) { actor.cancelled++; events(actor, { kind:"Cancelamento", date:sale.cancelledAt }); }
    }
    for (const edit of sale.editHistory || []) if (inRange(edit.date)) {
      const actor = person(edit.actorUid);
      if (actor) { actor.edits++; events(actor, { kind:"Edição", date:edit.date }); }
    }
  }
  for (const session of sessions) for (const move of session.movements || []) {
    if (!inRange(move.date)) continue;
    const actor = person(move.actorUid);
    if (!actor || !Number.isSafeInteger(move.amount) || move.amount <= 0) continue;
    if (move.kind === "deposit") actor.deposits += move.amount;
    if (move.kind === "withdrawal") actor.withdrawals += move.amount;
    events(actor, { kind:move.kind === "deposit" ? "Reforço" : "Retirada", date:move.date, amount:move.amount });
  }
  return Object.values(people).map(row => {
    const all = (row.events || []).sort((a,b) => String(b.date).localeCompare(String(a.date)));
    return { ...row, events:all.slice(0,50), eventCount:all.length };
  });
}
