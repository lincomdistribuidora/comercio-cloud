export const AGENDA_ZONE = "America/Sao_Paulo";
export const MIN_LEAD_MS = 60 * 60 * 1000;
export const SLOT_MS = 30 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_DAYS = 90;

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: AGENDA_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function localMinute(ms) {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(ms))
    .filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  return parts.year + "-" + parts.month + "-" + parts.day + "T" + parts.hour + ":" + parts.minute;
}

// Converte a hora civil de São Paulo em instante, validando datas e mudanças de fuso.
export function parseLocalMinute(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const target = Date.parse(value + "Z");
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 16) !== value) return null;
  let guess = target;
  for (let i = 0; i < 4; i++) {
    const shown = localMinute(guess);
    if (shown === value) return guess;
    const shownUtc = Date.parse(shown + "Z");
    guess += target - shownUtc;
  }
  return localMinute(guess) === value ? guess : null;
}

export function validateSlot(value, now) {
  const ms = parseLocalMinute(value);
  if (ms === null || !/:(00|30)$/.test(value)) return { error: "Escolha um horário válido em intervalos de 30 minutos." };
  if (ms < now + MIN_LEAD_MS) return { error: "O horário deve ter pelo menos 1 hora de antecedência." };
  if (ms > now + MAX_DAYS * DAY_MS) return { error: "Escolha um horário nos próximos 90 dias." };
  return { ms };
}

export function agendaText(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function agendaSubject(value) {
  return agendaText(value, 120).replace(/[\r\n]+/g, " ") || "Reunião com a administração da Órbita";
}

export function shiftAgendaDay(day, amount) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function defaultAgendaRange(now) {
  const today = localMinute(now).slice(0, 10);
  return { from: shiftAgendaDay(today, -7), to: shiftAgendaDay(today, 7) };
}

const replyDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: AGENDA_ZONE, day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function agendaReply(item, status, note = "") {
  const parts = Object.fromEntries(replyDate.formatToParts(new Date(item.startAt))
    .filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  const when = parts.day + "/" + parts.month + "/" + parts.year + " às " + parts.hour + ":" + parts.minute;
  const subject = agendaSubject(item.subject);
  const decision = status === "approved"
    ? "Seu convite foi confirmado para " + when + " (horário de São Paulo)."
    : "Não foi possível aceitar seu convite para " + when + " (horário de São Paulo).";
  return [
    "Olá, " + item.name + "!",
    decision,
    "Assunto: " + subject,
    "Sua mensagem: " + item.message,
    agendaText(note, 2000),
    "Atenciosamente,\nAdministração da Órbita",
  ].filter(Boolean).join("\n\n");
}

export function validEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return "55" + digits;
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) return digits;
  return "";
}

export function validateRequest(input, now) {
  const slot = validateSlot(input.localTime, now);
  if (slot.error) return slot;
  const name = agendaText(input.name, 100);
  const message = agendaText(input.message, 2000);
  const email = agendaText(input.email, 254).toLowerCase();
  const rawPhone = agendaText(input.phone, 30);
  const phone = rawPhone ? normalizePhone(rawPhone) : "";
  if (!name || !message) return { error: "Informe nome e mensagem." };
  if (email && !validEmail(email)) return { error: "Informe um e-mail válido." };
  if (rawPhone && !phone) return { error: "Informe um WhatsApp com DDD válido." };
  if (!email && !phone) return { error: "Informe pelo menos um contato." };
  const channels = [...new Set(Array.isArray(input.channels) ? input.channels : [])]
    .filter(c => (c === "email" && email) || (c === "whatsapp" && phone));
  if (!channels.length) return { error: "Selecione ao menos um meio de resposta com contato informado." };
  return { value: {
    name, message, subject: agendaSubject(input.subject), email, phone, channels,
    public: input.public === true, publishPending: input.public === true && input.publishPending === true,
    startAt: slot.ms,
  } };
}
