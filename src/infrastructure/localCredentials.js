import { validatePassword } from "../domain/access.js";
const ITERATIONS = 210000;
/** Codifica bytes sem depender de Node ou bibliotecas de criptografia no navegador. */
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
/** Deriva PBKDF2/SHA-256; credenciais locais não são contas Firebase. */
async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations,
        salt: new Uint8Array(
          salt.match(/../g).map((byte) => parseInt(byte, 16)),
        ),
      },
      key,
      256,
    ),
  );
}
/** Cria sal aleatório por senha. Nunca persiste a senha em texto claro. */
export async function createCredential(password) {
  validatePassword(password);
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return {
    algorithm: "PBKDF2-SHA256",
    iterations: ITERATIONS,
    salt,
    hash: await derive(password, salt, ITERATIONS),
  };
}
/** Verifica a credencial local; credenciais ausentes recusam o login. */
export async function verifyCredential(password, credential) {
  if (!credential || typeof password !== "string") return false;
  const actual = await derive(password, credential.salt, credential.iterations);
  let difference = actual.length ^ credential.hash.length;
  for (let i = 0; i < actual.length; i++)
    difference |= actual.charCodeAt(i) ^ credential.hash.charCodeAt(i);
  return difference === 0;
}
