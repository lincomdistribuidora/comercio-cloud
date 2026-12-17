export const STANDARD_PAYMENT_METHODS = [
  { id: "cash", label: "Dinheiro" }, { id: "pix", label: "Pix" },
  { id: "debit_card", label: "Cartão de débito" }, { id: "credit_card", label: "Cartão de crédito" },
];
export function validatePaymentPrices(value) {
  if (!Array.isArray(value) || value.length > 24) throw Error("Tabela de preços inválida.");
  const seen = new Set();
  return value.map(row => {
    if (!row || !/^(cash|pix|debit_card|credit_card|custom-[a-z0-9-]{1,60})$/.test(row.id) || seen.has(row.id) ||
      typeof row.label !== "string" || !row.label.trim() || row.label.trim().length > 60 ||
      !Number.isSafeInteger(row.price) || row.price < 0 || row.price > 1e11) throw Error("Preço ou forma de pagamento inválidos.");
    seen.add(row.id);
    return { id:row.id, label:row.label.trim(), price:row.price };
  });
}
export function productUnitPrice(product, method = "") {
  const row = Array.isArray(product?.paymentPrices) ? product.paymentPrices.find(item => item.id === method) : null;
  return row ? row.price : Number(product?.price) || 0;
}
export function paymentChoices(products = []) {
  const choices = new Map(STANDARD_PAYMENT_METHODS.map(row => [row.id, row]));
  for (const product of products) for (const row of product.paymentPrices || [])
    if (!choices.has(row.id)) choices.set(row.id, { id:row.id, label:row.label });
  return [...choices.values()];
}

// O mesmo nome personalizado identifica a mesma forma em produtos diferentes.
export function customPaymentId(label) {
  const slug = String(label).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return slug ? "custom-" + slug : "";
}
