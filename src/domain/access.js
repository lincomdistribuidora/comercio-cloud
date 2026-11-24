/** Tipos de identificador configuráveis por estabelecimento. */
export const LOGIN_METHODS = ["email", "phone", "username"];
export const PLATFORM_ADMIN_EMAIL = "lincomdistribuidora@gmail.com";
/** Normaliza o identificador sem mudar sua interpretação entre cadastro e login. */
export function normalizeIdentifier(method, value = "") {
  const text = String(value).trim().normalize("NFKC");
  if (!text) return "";
  if (method === "email") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
      throw new Error("E-mail inválido.");
    return text.toLowerCase();
  }
  if (method === "username") {
    const username = text.toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username))
      throw new Error(
        "Username deve ter 3 a 32 caracteres: letras sem acento, números, ponto, hífen ou sublinhado.",
      );
    return username;
  }
  if (method === "phone") {
    const phone = text.replace(/[\s().-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(phone))
      throw new Error(
        "Telefone deve incluir + e código do país, por exemplo +5527999999999.",
      );
    return phone;
  }
  throw new Error("Identificador de acesso inválido.");
}
/** Exige ao menos um método; métodos desconhecidos nunca são aceitos. */
export function validateLoginMethods(methods) {
  if (
    !Array.isArray(methods) ||
    !methods.length ||
    methods.some((m) => !LOGIN_METHODS.includes(m))
  )
    throw new Error("Selecione pelo menos uma forma de acesso.");
  return [...new Set(methods)];
}
/** Normaliza campos opcionais e exige ao menos um identificador habilitado na loja. */
export function employeeIdentifiers(payload, methods) {
  const result = Object.fromEntries(
    LOGIN_METHODS.map((m) => [m, normalizeIdentifier(m, payload[m] || "")]),
  );
  if (!methods.some((m) => result[m]))
    throw new Error(
      "Informe pelo menos um identificador habilitado no estabelecimento.",
    );
  return result;
}
/** Valida a senha de desenvolvimento antes de derivar uma credencial. */
export function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  )
    throw new Error("A senha deve ter de 8 a 128 caracteres.");
  return password;
}
