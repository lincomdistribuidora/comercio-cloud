import { createCipheriv, createHash, randomBytes } from "node:crypto";

function validCpf(value) {
  const digits = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(digits) || /^([0-9])\1{10}$/.test(digits)) return false;
  const calc = length => {
    const sum = digits.slice(0, length).split("").reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const result = (sum * 10) % 11;
    return result === 10 ? 0 : result;
  };
  return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]);
}

function validCnpj(value) {
  const digits = value.replace(/\D/g, "");
  if (!/^\d{14}$/.test(digits) || /^([0-9])\1{13}$/.test(digits)) return false;
  const digit = (base, weights) => {
    const sum = base.split("").reduce((total, char, index) => total + Number(char) * weights[index], 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  const first = digit(digits.slice(0, 12), [5,4,3,2,9,8,7,6,5,4,3,2]);
  const second = digit(digits.slice(0, 12) + first, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return first === Number(digits[12]) && second === Number(digits[13]);
}

export function normalizePixKey(type, value) {
  if (typeof value !== "string") throw new Error("Informe uma chave Pix.");
  const key = value.trim();
  const digits = key.replace(/\D/g, "");
  const valid = type === "cpf" ? validCpf(digits)
    : type === "cnpj" ? validCnpj(digits)
    : type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)
    : type === "phone" ? /^\+?[0-9]{10,15}$/.test(key)
    : type === "random" ? /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)
    : false;
  if (!valid || key.length > 100) throw new Error("Informe uma chave Pix válida para o tipo selecionado.");
  return type === "cpf" || type === "cnpj" ? digits : key;
}

export function maskPixKey(type, key) {
  if (type === "email") return key.replace(/^(.).+(@.*)$/, "$1•••$2");
  return key.length > 6 ? key.slice(0, 3) + "••••" + key.slice(-3) : "••••";
}

export function encryptPixKey(key, keyHex) {
  if (!/^[0-9a-f]{64}$/i.test(keyHex || "")) throw new Error("Chave de criptografia inválida.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  const encrypted = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    fingerprint: createHash("sha256").update(key.toLowerCase()).digest("hex"),
  };
}
