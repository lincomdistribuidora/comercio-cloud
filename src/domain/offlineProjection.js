import { productUnitPrice } from "../../functions/src/domain/paymentPrices.js";
// Projeções locais ficam marcadas como pendentes até a confirmação do servidor.
// Valores financeiros e estoque permanecem confirmados pelo servidor.
export function projectPendingArchives(data, items) {
  if (!data) return data;
  let result = data;
  for (const item of items) {
    // O cadastro com falha e ainda ausente deve continuar visível no dispositivo,
    // mas nunca encobrir um produto já confirmado no servidor.
    const failedLocalProduct = item.status === "failed" && item.action === "product" &&
      item.payload?.id && Array.isArray(result.products) &&
      !result.products.some(row => row.id === item.payload.id);
    if (item.status !== "pending" && !failedLocalProduct) continue;
    const payload = item.payload || {};
    const simpleCollection = { customer:"customers", supplier:"suppliers", financeSupplier:"suppliers", entry:"entries" }[item.action];
    if (simpleCollection && item.commandId && Array.isArray(result[simpleCollection])) {
      if (!result[simpleCollection].some(row => row.id === item.commandId)) {
        const row = { ...payload, id:item.commandId, createdAt:item.createdAt, pendingSync:true,
          ...(item.action === "customer" ? { stage:"new", interactions:[] } : {}) };
        result = { ...result, [simpleCollection]:[row, ...result[simpleCollection]] };
      }
      continue;
    }
    if (item.action === "saleCancel" && Array.isArray(result.sales)) {
      result = { ...result, sales:result.sales.map(sale => sale.id === payload.saleId
        ? { ...sale, cancelPending:true, pendingSync:true } : sale) };
      continue;
    }
    if (item.action === "sale" && Array.isArray(result.products)) {
      const rows = [];
      let total = 0;
      let valid = Array.isArray(payload.items);
      for (const line of payload.items || []) {
        const product = result.products.find(row => row.id === line.productId);
        const service = result.settings?.barbershop?.services?.find(row => row.id === line.serviceId);
        const quantity = Number(line.quantity) * (line.pack === "package" ? Number(product?.packSize || 1) : 1);
        const unitPrice = product ? productUnitPrice(product, payload.priceMethod || "") : Number(service?.priceCents);
        if ((!product && !service) || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(unitPrice)) { valid = false; break; }
        const amount = quantity * unitPrice;
        total += amount;
        rows.push({ ...line, product:product?.name || service?.name, quantity, unitPrice, total:amount, type:product ? "product" : "service" });
      }
      if (valid && Number.isSafeInteger(total)) {
        const pending = result.settings?.salePolicy === "approval";
        const sale = { id:payload.requestId, items:rows, payments:payload.payments || [], total,
          customerId:payload.customerId || "", product:rows.map(row => row.product).join(", "),
          quantity:rows.reduce((n,row) => n + row.quantity,0), status:pending ? "pending" : "completed",
          date:item.createdAt, createdAt:item.createdAt, pendingSync:true };
        const products = pending ? result.products : result.products.map(product => {
          const quantity = rows.filter(row => row.productId === product.id).reduce((n,row) => n + row.quantity,0);
          return quantity ? { ...product, stock:product.stock - quantity, pendingSync:true } : product;
        });
        result = { ...result, products, ...(Array.isArray(result.sales) ? { sales:[sale, ...result.sales.filter(row => row.id !== sale.id)] } : {}) };
      }
      continue;
    }
    if (item.action === "product" && payload.id && Array.isArray(result.products)) {
      const old = result.products.find(row => row.id === payload.id);
      const product = { ...old, ...payload, id:payload.id, discountEnabled:payload.discountEnabled ?? old?.discountEnabled ?? (old ? !!old.paymentPrices?.length : false), stock:old?.stock ?? payload.openingInventory?.counted ?? 0, pendingSync:true, ...(failedLocalProduct ? { syncFailed:true } : {}) };
      result = { ...result, products:old ? result.products.map(row => row.id === payload.id ? product : row) : [product, ...result.products] };
      if (!old && payload.openingInventory && Array.isArray(result.movements)) {
        result = { ...result, movements:[{ id:item.commandId, productId:payload.id, product:payload.name,
          delta:payload.openingInventory.counted, stockBefore:0, stockAfter:payload.openingInventory.counted,
          reason:payload.openingInventory.reason, kind:"opening", date:item.createdAt, pendingSync:true }, ...result.movements] };
      }
      continue;
    }
    if (item.action === "inventoryCount" && Array.isArray(result.products)) {
      const product = result.products.find(row => row.id === payload.productId);
      result = { ...result, products:result.products.map(row => row.id === payload.productId ? { ...row, stock:payload.counted, pendingSync:true } : row),
        ...(product && Array.isArray(result.movements) ? { movements:[{ id:payload.requestId, productId:product.id,
          product:product.name, delta:payload.counted - product.stock, stockBefore:product.stock, stockAfter:payload.counted,
          reason:payload.reason, kind:"count", date:item.createdAt, pendingSync:true }, ...result.movements] } : {}) };
      continue;
    }
    if (item.action === "productImage" && Array.isArray(result.products)) {
      result = { ...result, products:result.products.map(row => row.id === payload.id ? { ...row, imageId:payload.imageId, pendingSync:true } : row) };
      continue;
    }
    if (["settings","stockPolicy","websiteSettings","barbershopSettings"].includes(item.action) && result.settings) {
      const changes = item.action === "websiteSettings" ? { publicSite:payload } :
        item.action === "barbershopSettings" ? { barbershop:payload } :
        item.action === "stockPolicy" ? { allowNegativeStock:payload.allowNegativeStock === true } : payload;
      result = { ...result, settings:{ ...result.settings, ...changes, pendingSync:true } };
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

