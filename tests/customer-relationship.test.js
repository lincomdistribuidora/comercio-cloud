import test from "node:test";
import assert from "node:assert/strict";
import { buildWhatsAppUrl, normalizeWhatsAppNumber, FIRST_CONTACT_TEMPLATE } from "../src/domain/customerRelationship.js";
import { rolePermissions } from "../src/domain/policy.js";

test("normaliza telefone brasileiro para o formato internacional do WhatsApp", () => {
  assert.equal(normalizeWhatsAppNumber("(27) 99999-1234"), "5527999991234");
  assert.equal(normalizeWhatsAppNumber("+55 27 99999-1234"), "5527999991234");
  assert.equal(normalizeWhatsAppNumber("123"), "");
});

test("gera link público do WhatsApp com mensagem de apresentação codificada", () => {
  const message = FIRST_CONTACT_TEMPLATE({ name: "Maria" });
  const url = buildWhatsAppUrl("(27) 99999-1234", message);
  assert.match(url, /^https:\/\/wa\.me\/5527999991234\?text=/);
  assert.ok(decodeURIComponent(url.split("?text=")[1]).includes("Vanessa Laudisse"));
  assert.ok(decodeURIComponent(url.split("?text=")[1]).includes("Maria"));
  assert.ok(!decodeURIComponent(url.split("?text=")[1]).includes("�"));
  assert.ok(!decodeURIComponent(url.split("?text=")[1]).includes("😊"));
});

test("não gera link quando o cliente não tem telefone válido", () => {
  assert.equal(buildWhatsAppUrl("", "Olá"), "");
});

test("perfil corretor recebe permissões para carteira, conversas e anexos", () => {
  const permissions = rolePermissions("broker");
  assert.ok(permissions.includes("customers.manage"));
  assert.ok(!permissions.includes("files.manage"));
});
