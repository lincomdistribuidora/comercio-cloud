// Projeções locais ficam marcadas como pendentes até a confirmação do servidor.
// Valores financeiros e estoque permanecem confirmados pelo servidor.
export function projectPendingArchives(data, items) {
  if (!data) return data;
  let result = data;
  for (const item of items) {
    if (item.status !== "pending") continue;
    const payload = item.payload || {};
    if (item.action === "product" && payload.id && Array.isArray(result.products)) {
      const old = result.products.find(row => row.id === payload.id);
      const product = { ...old, ...payload, id:payload.id, stock:old?.stock || 0, pendingSync:true };
      result = { ...result, products:old ? result.products.map(row => row.id === payload.id ? product : row) : [product, ...result.products] };
      continue;
    }
    if (item.action === "productImage" && Array.isArray(result.products)) {
      result = { ...result, products:result.products.map(row => row.id === payload.id ? { ...row, imageId:payload.imageId, pendingSync:true } : row) };
      continue;
    }
    if (item.action === "companyLogo" && result.settings) {
      result = { ...result, settings:{ ...result.settings, logoId:payload.logoId, pendingSync:true } };
      continue;
    }
    if (!["deleteItem", "unarchiveItem"].includes(item.action)) continue;
    const { collection, id } = item.payload || {};
    if (!["products", "customers", "suppliers"].includes(collection) || !Array.isArray(result[collection])) continue;
    result = {
      ...result,
      [collection]: result[collection].map((row) => row.id === id
        ? { ...row, archived: item.action === "deleteItem", pendingSync: true }
        : row),
    };
  }
  return result;
}
