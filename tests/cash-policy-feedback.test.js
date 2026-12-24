import test from "node:test";
import assert from "node:assert/strict";
import { cashPolicyErrorMessage } from "../src/domain/cashPolicyFeedback.js";
import { OFFLINE_COMMANDS } from "../functions/src/domain/offlineCommands.js";

test("falhas de servidor e transporte não são apresentadas como simples falta de internet", () => {
  for (const code of ["functions/internal", "functions/unavailable", "functions/deadline-exceeded"]) {
    assert.match(cashPolicyErrorMessage({ code }, "online"), /Não foi possível confirmar/);
    assert.match(cashPolicyErrorMessage({ code }, "offline"), /confira a regra/);
  }
});
test("modo offline, sessão e permissão têm orientações distintas", () => {
  assert.match(cashPolicyErrorMessage(null, "manual"), /Conecte-se/);
  assert.match(cashPolicyErrorMessage({code:"functions/unauthenticated"}), /Entre novamente/);
  assert.match(cashPolicyErrorMessage({code:"functions/permission-denied"}), /Sem permissão/);
  assert.match(cashPolicyErrorMessage({code:"functions/failed-precondition"}), /condições do estabelecimento/);
});
test("alteração da regra de caixa nunca entra na fila offline", () => {
  assert.equal(OFFLINE_COMMANDS.has("cashPolicy"), false);
});
