import { cashModuleEnabled } from "./industryCatalog.js";
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone:"America/Sao_Paulo", year:"numeric", month:"2-digit", day:"2-digit"
});

export function cashBusinessDate(value = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = Object.fromEntries(dateFormatter.formatToParts(date).map(p => [p.type, p.value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}

export function cashRequired(settings) {
  return cashModuleEnabled(settings) && settings?.cashRegisterRequired !== false;
}

export function cashAvailability(session, now) {
  const today = cashBusinessDate(now);
  const day = session?.businessDate || cashBusinessDate(session?.openedAt);
  return { today, businessDate:day, open:session?.status === "open" && !!day && day === today,
    sessionId:session?.status === "open" && day === today ? session.sessionId : "",
    previousDay:session?.status === "open" && !!day && day !== today };
}

/** Funcionários operam apenas no dia e na sessão corrente quando o caixa é obrigatório. */
export function cashSaleError(settings, member, session, now, sale = null) {
  if (member?.role === "owner") return "";
  const state = cashAvailability(session, now);
  if (cashRequired(settings) && !state.open)
    return "O caixa está fechado para hoje. Entre em contato com o proprietário para abrir o caixa.";
  if (sale) {
    if (cashBusinessDate(sale.date) !== state.today)
      return "Você só pode editar vendas do dia atual do caixa.";
    if (cashRequired(settings) && (sale.cashSessionId
      ? sale.cashSessionId !== session.sessionId
      : !sale.date || new Date(sale.date) < new Date(session.openedAt)))
      return "Esta venda pertence a outro caixa. Consulte o proprietário.";
  }
  return "";
}

export function cashDateRange(from, to) {
  const valid = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s + "T12:00:00Z")) && new Date(s + "T12:00:00Z").toISOString().slice(0,10) === s;
  if (!valid(from) || !valid(to) || from > to) throw Error("Período inválido.");
  // Meia-noite civil em São Paulo, incluindo diferenças históricas de horário de verão.
  const boundary = day => {
    let time = Date.parse(day + "T00:00:00Z");
    for (let i = 0; i < 4; i++) {
      const localDay = cashBusinessDate(time);
      const localHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone:"America/Sao_Paulo", hour:"2-digit", hourCycle:"h23" }).format(new Date(time)));
      const delta = (Date.parse(day + "T00:00:00Z") - Date.parse(localDay + "T00:00:00Z")) - localHour * 3600000;
      if (!delta) break;
      time += delta;
    }
    return new Date(time).toISOString();
  };
  const next = new Date(Date.parse(to + "T12:00:00Z") + 86400000).toISOString().slice(0,10);
  return { start:boundary(from), end:boundary(next) };
}

/** A decisão usa a configuração e a sessão lidas na transação do servidor. */
export function cashCheckoutError(settings, session, now, { queued, policyVersion, sessionId } = {}) {
  if (queued) return "A venda exige conexão e a versão atualizada do Órbita. Atualize a tela.";
  const state = cashAvailability(session, now);
  if (cashRequired(settings) && !state.open)
    return "O caixa está fechado para hoje. Entre em contato com o proprietário.";
  if (policyVersion !== (settings?.cashPolicyVersion || 0) ||
      (cashRequired(settings) && sessionId !== state.sessionId))
    return "A configuração ou o caixa mudou. Atualize a tela e confira a venda.";
  return "";
}
