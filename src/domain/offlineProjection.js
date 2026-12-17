// Apenas alterações reversíveis de visibilidade são projetadas antes da confirmação.
// Valores financeiros e estoque permanecem confirmados pelo servidor.
export function projectPendingArchives(data, items) {
  if (!data) return data;
  let result = data;
  for (const item of items) {
    if (item.status !== "pending" || !["deleteItem", "unarchiveItem"].includes(item.action)) continue;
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
