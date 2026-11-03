import { baseQuantity } from "./policy.js";
/** Linhas da nota são informadas na unidade do fornecedor e convertidas antes de qualquer escrita. */
export function prepareReceipt(data, payload) {
  const validDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value || "") &&
    new Date(value + "T12:00:00Z").toISOString().slice(0, 10) === value;
  const supplier = data.suppliers.find(
    (s) => s.id === payload.supplierId && !s.archived,
  );
  if (
    !supplier ||
    !String(payload.number || "").trim() ||
    !validDate(payload.date) ||
    (payload.due && !validDate(payload.due))
  )
    throw Error("Informe fornecedor, número e data da nota.");
  if (
    !Array.isArray(payload.lines) ||
    !payload.lines.length ||
    payload.lines.length > 100
  )
    throw Error("Inclua de 1 a 100 itens na nota.");
  let total = 0;
  const lines = payload.lines.map((line) => {
    const product = data.products.find(
      (p) => p.id === line.productId && !p.archived,
    );
    if (
      !product ||
      !Number.isSafeInteger(line.factor) ||
      line.factor < 1 ||
      line.factor > 100000
    )
      throw Error("Produto/fator da nota inválido.");
    const units = baseQuantity(line.quantity, line.factor);
    if (!Number.isSafeInteger(line.cost) || line.cost < 0)
      throw Error("Custo da nota inválido.");
    const amount = line.cost * line.quantity;
    if (!Number.isSafeInteger(amount) || amount > 1e11)
      throw Error("Valor da nota excede o limite.");
    total += amount;
    return {
      productId: product.id,
      product: product.name,
      invoiceName: String(
        line.invoiceName || product.invoiceName || product.name,
      ).slice(0, 200),
      quantity: line.quantity,
      factor: line.factor,
      units,
      cost: line.cost,
      amount,
      baseCost: Math.round(line.cost / line.factor),
    };
  });
  if (!Number.isSafeInteger(total) || total > 1e11 || !total)
    throw Error("Total da nota inválido.");
  return {
    supplierId: supplier.id,
    supplier: supplier.name,
    number: String(payload.number).trim(),
    date: payload.date,
    due: payload.paid === true ? payload.date : payload.due || payload.date,
    paid: payload.paid === true,
    total,
    lines,
  };
}
/** Estimativa: demanda dos últimos 30 dias até entrega + ciclo, respeitando estoque mínimo. */
export function replenishment(data, product, now = new Date()) {
  const end = now.getTime(),
    start = end - 30 * 86400000;
  const sold = data.sales
    .filter(
      (s) =>
        s.status === "completed" &&
        Date.parse(s.date) >= start &&
        Date.parse(s.date) <= end,
    )
    .flatMap((s) => s.items || [])
    .filter((i) => i.productId === product.id)
    .reduce((n, i) => n + i.quantity, 0);
  const offers = (product.supplierOffers || [])
    .filter((o) =>
      data.suppliers.some((s) => s.id === o.supplierId && !s.archived),
    )
    .map((offer) => {
      const daysUntil = offer.expectedDate
        ? Math.max(
            0,
            Math.ceil(
              (new Date(offer.expectedDate + "T12:00:00").getTime() - end) /
                86400000,
            ),
          )
        : offer.leadDays;
      const target = Math.max(
        product.minStock || 0,
        Math.ceil((sold / 30) * (daysUntil + offer.frequencyDays)),
      );
      const units = Math.max(0, target - product.stock),
        packages = Math.ceil(units / offer.packSize);
      return {
        ...offer,
        units,
        packages,
        purchaseUnits: packages * offer.packSize,
        total: packages * offer.cost,
        unitCost: offer.cost / offer.packSize,
        sold,
        target,
      };
    })
    .sort(
      (a, b) =>
        a.unitCost - b.unitCost || a.supplierId.localeCompare(b.supplierId),
    );
  return {
    sold,
    daily: sold / 30,
    minimum: Math.max(0, (product.minStock || 0) - product.stock),
    offers,
  };
}
