// Simulação local: valores monetários em centavos, nunca em ponto flutuante.
const MAX_QUANTITY = 1_000_000;
const MAX_UNIT_CENTS = 99_999_999_999;
export function quoteUnitCents(value) {
  const match = String(value ?? "").trim().match(/^(\d{1,9})(?:[,.](\d{0,2}))?$/);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  return cents <= MAX_UNIT_CENTS ? cents : null;
}
export function quotePriceText(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_UNIT_CENTS) return "";
  return String(Math.floor(cents / 100)) + "," + String(cents % 100).padStart(2, "0");
}
export function quoteLine(quantity, unitPrice, name = "") {
  const text = String(quantity ?? "").trim();
  const units = /^\d{1,7}$/.test(text) ? Number(text) : 0;
  const unitCents = quoteUnitCents(unitPrice);
  if (units <= 0 || units > MAX_QUANTITY || unitCents === null) return null;
  const total = units * unitCents;
  if (!Number.isSafeInteger(total)) return null;
  return { quantity: units, unitCents, totalCents: total, name: String(name || "").trim() };
}
export function quoteTotal(lines) {
  const total = lines.reduce((sum, line) => sum + line.totalCents, 0);
  return Number.isSafeInteger(total) ? total : null;
}
export function quoteInput(value, field) {
  const text = String(value ?? "").replace(".", ",");
  const pattern = field === "quantity" ? /^\d{0,7}$/ : /^\d{0,9}(?:,\d{0,2})?$/;
  return pattern.test(text) ? text : null;
}
export function quoteKeypadInput(value, key, field, replace = false) {
  if (key === "clear") return "";
  if (key === "backspace") return replace ? "" : value.slice(0,-1);
  if (!/^[0-9,]$/.test(key) || (field === "quantity" && key === ",")) return value;
  const base = replace ? "" : value;
  const next = key === "," && !base ? "0," : base + key;
  return quoteInput(next, field) ?? value;
}
