// Local-only projection. No repository, storage, queue or Firebase imports.
export function simulationProductUpdate(products, product) {
  if (!product || typeof product.id !== "string" || !product.name?.trim() ||
      !Number.isSafeInteger(product.price) || product.price < 0 ||
      !Number.isSafeInteger(product.stock)) throw Error("Confira os dados do produto.");
  return products.some(p => p.id === product.id)
    ? products.map(p => p.id === product.id ? { ...p, ...product } : p)
    : [...products, { unit:"un", packSize:1, archived:false, ...product }];
}
export function simulationProductDelete(products,id) {
  return products.filter(p => p.id !== id);
}
export function simulationSale(products, payload, settings) {
  if (!Array.isArray(payload?.items) || !payload.items.length) throw Error("Venda sem itens.");
  const quantities = new Map();
  for (const item of payload.items) {
    if (!item.productId) continue; // Services don't change product stock.
    const product = products.find(p => p.id === item.productId && !p.archived);
    if (!product || !Number.isSafeInteger(item.quantity) || item.quantity < 1) throw Error("Produto inválido.");
    const units = item.quantity * (item.pack === "package" ? product.packSize : 1);
    if (!Number.isSafeInteger(units) || units < 1) throw Error("Quantidade inválida.");
    quantities.set(product.id, (quantities.get(product.id)||0)+units);
  }
  return products.map(product => {
    if (!quantities.has(product.id)) return product;
    const stock = Number(product.stock) - quantities.get(product.id);
    if (!Number.isSafeInteger(stock) || (!settings.allowNegativeStock && stock < 0)) throw Error("Estoque insuficiente.");
    return { ...product, stock };
  });
}
