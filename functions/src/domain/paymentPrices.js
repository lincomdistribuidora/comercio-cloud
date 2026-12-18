export const STANDARD_PAYMENT_METHODS = [
  { id:"cash", label:"Dinheiro" }, { id:"pix", label:"Pix" },
  { id:"debit_card", label:"Débito" }, { id:"credit_card", label:"Crédito" },
];
const validId = id => typeof id === "string" && /^(cash|pix|debit_card|credit_card|custom-[a-z0-9-]{1,60})$/.test(id);
export function customPaymentId(label) {
  const slug = String(label).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0,60);
  return slug ? "custom-" + slug : "";
}
export function validatePaymentMethods(value) {
  if (!Array.isArray(value) || !value.length || value.length > 24) throw Error("Formas de pagamento inválidas.");
  const seen = new Set();
  const rows = value.map(row => {
    if (!row || !validId(row.id) || seen.has(row.id) || typeof row.label !== "string" ||
        !row.label.trim() || row.label.trim().length > 60 || typeof row.active !== "boolean") throw Error("Forma de pagamento inválida.");
    seen.add(row.id);
    return { id:row.id, label:row.label.trim(), active:row.active };
  });
  if (!rows.some(row => row.active)) throw Error("Mantenha pelo menos uma forma de pagamento ativa.");
  return rows;
}
export function paymentChoices(products = [], settings = {}) {
  if (Array.isArray(settings.paymentMethods) && settings.paymentMethods.length)
    return settings.paymentMethods.filter(row => row.active !== false);
  const choices = new Map(STANDARD_PAYMENT_METHODS.map(row => [row.id, row]));
  for (const product of products) for (const row of product.paymentPrices || [])
    if (!choices.has(row.id)) choices.set(row.id, { id:row.id, label:row.label });
  return [...choices.values()];
}
export function discountPrice(base, discount) {
  if (!Number.isSafeInteger(base) || base < 0 || !discount || !Number.isSafeInteger(discount.value) || discount.value < 0)
    throw Error("Desconto inválido.");
  const { type, value } = discount;
  if (type === "amount" && value <= base) return base - value;
  if (type === "percent" && value <= 10000) return Math.round(base * (10000 - value) / 10000);
  throw Error("Desconto maior que o preço ou percentual inválido.");
}
export function validatePaymentPrices(value, basePrice) {
  if (!Array.isArray(value) || value.length > 24) throw Error("Tabela de preços inválida.");
  const seen = new Set();
  return value.map(row => {
    if (!row || !validId(row.id) || seen.has(row.id) || typeof row.label !== "string" ||
      !row.label.trim() || row.label.trim().length > 60 || !Number.isSafeInteger(row.price) ||
      row.price < 0 || row.price > 1e11) throw Error("Preço ou forma de pagamento inválidos.");
    seen.add(row.id);
    if (row.discount) {
      const price = discountPrice(basePrice, row.discount);
      return { id:row.id, label:row.label.trim(), price, discount:{ type:row.discount.type, value:row.discount.value } };
    }
    return { id:row.id, label:row.label.trim(), price:row.price };
  });
}
// Produtos antigos com ajustes de pagamento mantêm seu comportamento até a primeira edição.
export function productDiscountEnabled(product) {
  return typeof product?.discountEnabled === "boolean" ? product.discountEnabled : !!product?.paymentPrices?.length;
}
export function productUnitPrice(product, method = "") {
  if (!productDiscountEnabled(product)) return Number(product?.price) || 0;
  const row = Array.isArray(product?.paymentPrices) ? product.paymentPrices.find(item => item.id === method) : null;
  return row ? (row.discount ? discountPrice(Number(product.price) || 0, row.discount) : row.price) : Number(product?.price) || 0;
}
// Valores monetários em centavos. A embalagem pode exigir arredondamento por unidade.
export function unitFromPackage(packageCents, size) {
  if (!Number.isSafeInteger(packageCents) || packageCents < 0 || !Number.isSafeInteger(size) || size < 1) throw Error("Embalagem inválida.");
  return Math.round(packageCents / size);
}

export function salePriceSummary(product, method) {
  const original = Number(product?.price) || 0;
  const applied = productUnitPrice(product, method);
  return { original, applied, discounted:productDiscountEnabled(product) && applied < original };
}
export function salePageSize(value) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 1 && n <= 100 ? n : 20;
}

// O texto digitado pode usar vírgula ou ponto decimal. Valores internos usam centavos
// ou centésimos de percentual.
export function adjustmentValue(text) {
  const input = String(text ?? "").trim();
  if (!input) return null;
  if (!/^\d+(?:[.,]\d{0,2})?$/.test(input)) throw Error("Valor inválido.");
  const value = Math.round(Number(input.replace(",", ".")) * 100);
  if (!Number.isSafeInteger(value) || value > 1e11) throw Error("Valor inválido.");
  return value;
}
export function adjustmentPrice(base, mode, value) {
  if (!Number.isSafeInteger(base) || base < 0 || !Number.isSafeInteger(value) || value < 0)
    throw Error("Informe o preço original e um ajuste válido.");
  if (mode === "price") {
    if (value > base) throw Error("O preço com desconto não pode superar o original.");
    return value;
  }
  return discountPrice(base, { type:mode, value });
}
export function convertAdjustment(base, oldMode, text, newMode) {
  if (oldMode === newMode || !text) return text;
  try {
    const final = adjustmentPrice(base, oldMode, adjustmentValue(text));
    const value = newMode === "price" ? final : newMode === "amount" ? base - final
      : base === 0 ? 0 : Math.round((base - final) * 10000 / base);
    return (value / 100).toFixed(2).replace(".", ",");
  } catch { return ""; }
}

// Vendas sem identificação em cartão dependem de autorização da empresa.
export function anonymousCardAllowed(settings, customerId, payments) {
  return !!customerId || settings?.allowAnonymousCardPayments === true ||
    !(payments || []).some(payment => ["debit_card", "credit_card"].includes(payment.method));
}
