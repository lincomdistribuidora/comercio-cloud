export function rateFor(activeStores) {
  if (activeStores >= 20) return 20;
  if (activeStores >= 15) return 15;
  if (activeStores >= 10) return 10;
  return activeStores > 0 ? 5 : 0;
}

export function recordPayment(stores, payments, storeId, cents, reference) {
  const store = stores.find(item => item.id === storeId);
  if (!store?.active) throw Error("Selecione uma loja ativa.");
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 100000000)
    throw Error("Informe um valor recebido válido.");
  if (!reference.trim() || payments.some(item => item.reference === reference.trim()))
    throw Error("Informe uma referência de pagamento única.");
  const count = stores.filter(item => item.active && item.partner === store.partner).length;
  const rate = rateFor(count);
  return { reference: reference.trim(), storeId, partner: store.partner, count, rate, cents,
    commission: Math.round(cents * rate / 100) };
}
