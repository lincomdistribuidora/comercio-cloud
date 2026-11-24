import test from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv } from "node:crypto";
import { normalizePixKey, maskPixKey, encryptPixKey } from "../src/domain/partnerPayout.js";

test("valida chaves Pix por tipo e rejeita documentos inválidos", () => {
  assert.equal(normalizePixKey("cpf", "529.982.247-25"), "52998224725");
  assert.equal(normalizePixKey("cnpj", "11222333000181"), "11222333000181");
  assert.equal(normalizePixKey("email", " financeiro@example.com "), "financeiro@example.com");
  assert.equal(normalizePixKey("phone", "+5527999999999"), "+5527999999999");
  assert.equal(normalizePixKey("random", "123e4567-e89b-42d3-a456-426614174000"), "123e4567-e89b-42d3-a456-426614174000");
  assert.throws(() => normalizePixKey("cpf", "11111111111"));
  assert.throws(() => normalizePixKey("cnpj", "11222333000180"));
  assert.throws(() => normalizePixKey("unknown", "abc"));
});

test("mascara a chave e cifra seu conteúdo com AES-256-GCM", () => {
  const key = "a".repeat(64);
  const plain = "financeiro@example.com";
  const encrypted = encryptPixKey(plain, key);
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(key,"hex"), Buffer.from(encrypted.iv,"base64"));
  decipher.setAuthTag(Buffer.from(encrypted.tag,"base64"));
  const decoded = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext,"base64")),
    decipher.final(),
  ]).toString("utf8");
  assert.equal(decoded, plain);
  assert.equal(maskPixKey("email", plain), "f•••@example.com");
  assert.match(encrypted.fingerprint, /^[a-f0-9]{64}$/);
  assert.throws(() => encryptPixKey(plain, "invalid"));
});
