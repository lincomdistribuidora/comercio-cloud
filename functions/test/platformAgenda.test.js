import test from "node:test";
import assert from "node:assert/strict";
import {
  parseLocalMinute, localMinute, validateSlot, validateRequest, normalizePhone,
  MIN_LEAD_MS, DAY_MS, defaultAgendaRange, agendaReply,
} from "../src/domain/platformAgenda.js";

const now = Date.parse("2026-12-20T16:00:00Z"); // 13h em São Paulo
const request = {
  localTime: "2026-12-20T14:00", name: "Gabriel", email: "gabriel@example.com",
  phone: "", channels: ["email"], message: "Vamos conversar?", public: false,
};
test("converte horário civil de São Paulo independentemente do fuso do processo", () => {
  assert.equal(parseLocalMinute(request.localTime), now + MIN_LEAD_MS);
  assert.equal(localMinute(now), "2026-12-20T13:00");
  assert.equal(parseLocalMinute("2026-02-30T14:00"), null);
});
test("intervalo padrão inclui sete dias antes e depois da data de São Paulo", () => {
  assert.deepEqual(defaultAgendaRange(Date.parse("2026-12-20T01:00:00Z")), {
    from: "2026-12-12", to: "2026-12-26",
  });
});
test("publicação pendente exige autorização explícita", () => {
  assert.equal(validateRequest({ ...request, public: true }, now).value.publishPending, false);
  assert.equal(validateRequest({ ...request, public: true, publishPending: true }, now).value.publishPending, true);
  assert.equal(validateRequest({ ...request, public: false, publishPending: true }, now).value.publishPending, false);
});
test("respostas incluem decisão, horário, assunto, mensagem original e nota", () => {
  const item = { name: "Gabriel", startAt: now + MIN_LEAD_MS, subject: "Parceria", message: "Vamos conversar?" };
  const reply = agendaReply(item, "approved", "Confirmado");
  for (const part of ["Gabriel", "20/12/2026 às 14:00", "Parceria", "Vamos conversar?", "Confirmado"])
    assert.ok(reply.includes(part));
  assert.match(agendaReply(item, "declined"), /Não foi possível aceitar/);
});
test("exige uma hora completa no instante da solicitação", () => {
  assert.equal(validateSlot(request.localTime, now).ms, now + MIN_LEAD_MS);
  assert.ok(validateSlot(request.localTime, now + 1).error);
  assert.ok(validateSlot("2026-12-20T13:30", now).error);
  assert.ok(validateSlot("2026-12-20T14:15", now).error);
  assert.ok(validateSlot(localMinute(now + 91 * DAY_MS), now).error);
});
test("valida contatos, canais e visibilidade", () => {
  const result = validateRequest(request, now);
  assert.equal(result.value.public, false);
  assert.equal(result.value.startAt, now + MIN_LEAD_MS);
  assert.ok(validateRequest({ ...request, email: "" }, now).error);
  assert.ok(validateRequest({ ...request, channels: ["whatsapp"] }, now).error);
  assert.ok(validateRequest({ ...request, email: "inválido" }, now).error);
  assert.ok(validateRequest({ ...request, message: "" }, now).error);
  assert.equal(normalizePhone("(27) 99999-1234"), "5527999991234");
  assert.equal(normalizePhone("+55 27 99999-1234"), "5527999991234");
  assert.ok(validateRequest({ ...request, email: "", phone: "(27) 99999-1234", channels: ["whatsapp"], public: true }, now).value.public);
});
