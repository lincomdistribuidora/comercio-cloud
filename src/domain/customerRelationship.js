export const FIRST_CONTACT_TEMPLATE = ({ name }) =>
  "Olá, " + (String(name || "").trim() || "tudo bem") + "! Tudo bem? 😊\n\n" +
  "Meu nome é Vanessa Laudisse, sou corretora de imóveis. Estou entrando em contato para me apresentar e me colocar à disposição para ajudar você a encontrar um imóvel que combine com o que procura.\n\n" +
  "Você já tem alguma região ou tipo de imóvel em mente?";

export function normalizeWhatsAppNumber(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  return /^\d{12,15}$/.test(digits) ? digits : "";
}

export function buildWhatsAppUrl(phone, message) {
  const number = normalizeWhatsAppNumber(phone);
  if (!number) return "";
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(message || "");
}
