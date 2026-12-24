import { buildWhatsAppUrl } from "./customerRelationship.js";

/** Caminhos públicos de acesso são limitados aos slugs gerados pela empresa. */
export function employeeLoginPath(value = "") {
  const path = String(value).replace(/^#\/?/, "").replace(/^\/+/, "").split("?")[0];
  return /^[a-z0-9-]+\/[a-z0-9-]+\/login$/.test(path) ? "/" + path : "";
}

/** O hash permite abrir e recarregar o login em hospedagens estáticas. */
export function employeeLoginUrl(path) {
  const valid = employeeLoginPath(path);
  return valid ? "/#" + valid : "";
}

export function employeePathFromLocation(location) {
  const hash = employeeLoginPath(location?.hash);
  return hash || employeeLoginPath(location?.pathname);
}

/** A seleção sempre usa associações autorizadas retornadas pelo servidor. */
export function requestedMembership(rows, path) {
  const valid = employeeLoginPath(path);
  return valid ? rows.find(row => employeeLoginPath(row.loginPath) === valid) : undefined;
}



// Somente e-mail é usado como preenchimento sugerido no fragmento, nunca a senha.
export function employeeInvitationUrl(path, email, origin) {
  const login = employeeLoginUrl(path);
  const address = String(email || "").trim();
  if (!login || address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return "";
  return origin + login + "?email=" + encodeURIComponent(address);
}
export function employeeLoginEmail(location) {
  if (!employeePathFromLocation(location)) return "";
  const hash = String(location?.hash || "");
  const address = new URLSearchParams(hash.includes("?") ? hash.split("?").slice(1).join("?") : "").get("email") || "";
  return address.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? address : "";
}
export function employeeWhatsAppInvitation(employee, path, origin, storeName) {
  if (!employee?.active || !employee.storePasswordEnabled) return "";
  const link = employeeInvitationUrl(path, employee.email, origin);
  if (!link) return "";
  return buildWhatsAppUrl(employee.phone, `Olá, ${employee.name || "tudo bem"}! Seu acesso à loja ${storeName || "Órbita"} está pronto.\n\nLink: ${link}\nE-mail: ${employee.email}\nUse a senha da loja combinada com o responsável. Por segurança, a senha não está neste link nem nesta mensagem.`);
}
