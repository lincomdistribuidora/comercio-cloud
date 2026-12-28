/** Páginas e dados adicionais do vendedor dependem das permissões concedidas. */
export function sellerPageAllowed(member, page) {
  if (member?.role !== "seller" || ["overview", "communication"].includes(page)) return true;
  if (page !== "sales") return false;
  return page === "sales" && (member.permissions || []).includes("sales.create");
}

/** Coleções necessárias para o fluxo de venda permanecem disponíveis ao vendedor. */
export function sellerCollectionAllowed(member, name) {
  if (member?.role !== "seller") return true;
  return (member.permissions || []).includes("sales.create") && ["products", "sales", "customers", "tables"].includes(name);
}

/** O catálogo de venda não expõe custos nem dados de fornecedores ao vendedor. */
export function sellerRecord(member, collection, data, id) {
  if (member?.role !== "seller" || collection !== "products") return { ...data, id };
  const fields = ["name","sku","category","invoiceName","namingMode","barcode","variant","productFamily",
    "productIcon","productColor","unit","packName","packSize","price","stock","minStock","imageId","imageSource",
    "paymentPrices","discountEnabled","archived"];
  return { ...Object.fromEntries(fields.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]])), id };
}

/** Preferências operacionais necessárias à tela de vendas. */
export function sellerSettings(member, settings) {
  if (member?.role !== "seller") return settings;
  const fields = ["name","logoId","currency","sectors","enabledModules","moduleSelectionVersion","tablesEnabled","salePolicy","salePageSize",
    "cashRegisterRequired","allowNegativeStock","allowAnonymousCardPayments","paymentMethods","productIcons","productCategories","accessibilityProfile","barbershop",
    "saleGroupPageSize","sellerViewAllSales","sellerEditAllSales","backgroundColor","accentColor","fontFamily",
    "appearanceThemes","appearanceThemeId","appearanceDefaultMode"];
  return Object.fromEntries(fields.filter(key => Object.hasOwn(settings, key)).map(key => [key, settings[key]]));
}
