import { baseQuantity } from "./policy.js";
/** Normaliza compras com nota opcional e custo por embalagem ou unidade-base. */
export function prepareReceipt(data, payload) {
  const validDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value || "") &&
    new Date(value + "T12:00:00Z").toISOString().slice(0, 10) === value;
  const noInvoice = payload.noInvoice === true;
  const supplier = noInvoice ? null : (data.suppliers || []).find(
    (s) => s.id === payload.supplierId && !s.archived,
  );
  if ((!noInvoice && (!supplier || !String(payload.number || "").trim())) ||
      !validDate(payload.date) || (payload.due && !validDate(payload.due)))
    throw Error("Informe os dados válidos da compra e da nota, quando houver.");
  if (noInvoice && data.settings?.allowUninvoicedPurchases === false)
    throw Error("A empresa desativou o lançamento de compras sem nota.");
  if (!Array.isArray(payload.lines) || !payload.lines.length || payload.lines.length > 100)
    throw Error("Inclua de 1 a 100 produtos na compra.");
  let total = 0;
  const lines = payload.lines.map((line) => {
    const product = (data.products || []).find(
      (p) => p.id === line.productId && !p.archived,
    );
    if (!product || !Number.isSafeInteger(line.factor) || line.factor < 1 || line.factor > 100000)
      throw Error("Produto ou fator da embalagem inválido.");
    const quantity = Number(line.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000)
      throw Error("Quantidade da embalagem inválida.");
    const units = baseQuantity(quantity, line.factor);
    const enteredCost = Number(line.cost);
    const packageCost = line.costBasis === "unit" ? enteredCost * line.factor : enteredCost;
    const baseCost = line.costBasis === "unit" ? enteredCost : Math.round(enteredCost / line.factor);
    if (!Number.isSafeInteger(enteredCost) || enteredCost < 0 ||
        !Number.isSafeInteger(packageCost) || packageCost < 0 ||
        !Number.isSafeInteger(baseCost) || baseCost < 0)
      throw Error("Custo da compra inválido.");
    const amount = packageCost * quantity;
    if (!Number.isSafeInteger(amount) || amount > 1e11)
      throw Error("Valor da compra excede o limite.");
    total += amount;
    return {
      productId: product.id, product: product.name,
      invoiceName: String(line.invoiceName || product.invoiceName || product.name).slice(0, 200),
      quantity, factor: line.factor, units, cost: packageCost, amount, baseCost,
    };
  });
  if (!Number.isSafeInteger(total) || total > 1e11 || !total)
    throw Error("Total da compra inválido.");
  return {
    supplierId: supplier?.id || "", supplier: supplier?.name || "Compra sem nota",
    number: noInvoice ? "" : String(payload.number || "").trim(),
    noInvoice, date: payload.date,
    due: payload.paid === true ? payload.date : payload.due || payload.date,
    paid: payload.paid === true, total, lines,
  };
}
/** Estimativa: demanda dos últimos 30 dias até entrega + ciclo, respeitando estoque mínimo. */
export function replenishment(data, product, now = new Date()) {
  const end = now.getTime(), start = end - 30 * 86400000;
  const sold = data.sales
    .filter((s) => s.status === "completed" && Date.parse(s.date) >= start && Date.parse(s.date) <= end)
    .flatMap((s) => s.items || [])
    .filter((i) => i.productId === product.id)
    .reduce((n, i) => n + i.quantity, 0);
  const offers = (product.supplierOffers || [])
    .filter((o) => data.suppliers.some((s) => s.id === o.supplierId && !s.archived))
    .map((offer) => {
      const daysUntil = offer.expectedDate
        ? Math.max(0, Math.ceil((new Date(offer.expectedDate + "T12:00:00").getTime() - end) / 86400000))
        : offer.leadDays;
      const target = Math.max(product.minStock || 0, Math.ceil((sold / 30) * (daysUntil + offer.frequencyDays)));
      const units = Math.max(0, target - product.stock), packages = Math.ceil(units / offer.packSize);
      return { ...offer, units, packages, purchaseUnits: packages * offer.packSize, total: packages * offer.cost, unitCost: offer.cost / offer.packSize, sold, target };
    })
    .sort((a, b) => a.unitCost - b.unitCost || a.supplierId.localeCompare(b.supplierId));
  return { sold, daily: sold / 30, minimum: Math.max(0, (product.minStock || 0) - product.stock), offers };
}
