import { test } from "node:test";
import assert from "node:assert/strict";
import { greetingPeriod, sessionDisplayName } from "../src/domain/greeting.js";
test("saudação respeita limites de manhã, tarde e noite", () => {
  for (const [hour, period] of [
    [0, "evening"],
    [4, "evening"],
    [5, "morning"],
    [11, "morning"],
    [12, "afternoon"],
    [17, "afternoon"],
    [18, "evening"],
    [23, "evening"],
  ])
    assert.equal(greetingPeriod(hour), period);
});
test("identidade visível prioriza a sessão e usa nome de membro ou identificador como alternativa", () => {
  assert.equal(
    sessionDisplayName(
      { name: "Gabriel Souza", email: "gabriel@test.com" },
      { name: "Cliente da compra" },
    ),
    "Gabriel",
  );
  assert.equal(sessionDisplayName({ displayName: "Carla Silva" }), "Carla");
  assert.equal(
    sessionDisplayName(
      { email: "gabriel@test.com" },
      { name: "Gabriel Souza" },
    ),
    "Gabriel",
  );
  assert.equal(
    sessionDisplayName({ email: "gabriel@test.com" }),
    "gabriel@test.com",
  );
  assert.equal(sessionDisplayName({ username: "gabriel" }), "gabriel");
});
