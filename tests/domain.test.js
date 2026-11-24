import { test } from "node:test";
import assert from "node:assert/strict";
import {
  baseQuantity,
  can,
  rolePermissions,
  cents,
  forecast,
} from "../src/domain/policy.js";
test("três fardos de doze entram como 36 e uma venda de dois fardos deixa 12", () => {
  const received = baseQuantity(3, 12);
  assert.equal(received, 36);
  assert.equal(received - baseQuantity(2, 12), 12);
});
test("recusa quantidades fracionadas, negativas e overflow", () => {
  for (const q of [0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])
    assert.throws(() => baseQuantity(q, 12));
});
test("vendedor não autoriza baixa restrita; gerente pode", () => {
  assert.equal(
    can(
      { role: "seller", permissions: rolePermissions("seller") },
      "sales.approve",
    ),
    false,
  );
  assert.equal(
    can(
      { role: "manager", permissions: rolePermissions("manager") },
      "sales.approve",
    ),
    true,
  );
});
test("capacidade personalizada prevalece sobre nome do perfil", () => {
  assert.equal(
    can({ role: "manager", permissions: [] }, "products.write"),
    false,
  );
  assert.equal(
    can({ role: "seller", permissions: ["products.write"] }, "products.write"),
    true,
  );
});
test("centavos evitam persistir valores monetários fracionados", () => {
  assert.equal(cents("19.90"), 1990);
  assert.throws(() => cents(-1));
});
test("projeção ordena vencimentos, desconta saídas e preserva entrada original", () => {
  const input = [
    { due: "2026-12-03", kind: "expense", amount: 400 },
    { due: "2026-12-01", kind: "income", amount: 1000 },
  ];
  assert.deepEqual(
    forecast(input, 200).map((e) => e.balance),
    [1200, 800],
  );
  assert.equal(input[0].due, "2026-12-03");
});
