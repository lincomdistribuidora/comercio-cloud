/** Páginas e dados adicionais do vendedor dependem das permissões concedidas. */
export function sellerPageAllowed(member, page) {
  if (member?.role !== "seller" || page === "overview") return true;
  const permissions = new Set(member.permissions || []);
  const required = {
    overview: ["sales.create", "reports.view"],
    sales: ["sales.create", "sales.approve"],
    products: ["products.write"],
    stock: ["stock.adjust"],
    purchases: ["stock.adjust"],
    customers: ["customers.manage"],
    suppliers: ["stock.adjust", "finance.manage"],
    team: ["employees.manage", "transport.staff"],
    finance: ["finance.manage"],
    reports: ["reports.view"],
    website: ["website.manage"],
    menus: ["website.manage"],
    services: ["website.manage"],
    loyalty: ["website.manage"],
    backup: ["data.import", "files.manage"],
    vouchers: [],
  };
  return Object.hasOwn(required, page) && required[page].some(p => permissions.has(p));
}

/** Coleções necessárias para o fluxo de venda permanecem disponíveis ao vendedor. */
export function sellerCollectionAllowed(member, name) {
  if (member?.role !== "seller") return true;
  const permissions = new Set(member.permissions || []);
  if (["products", "sales", "customers"].includes(name) && permissions.has("sales.create")) return true;
  const required = {
    products: ["products.write", "stock.adjust", "reports.view", "sales.approve"],
    sales: ["sales.approve", "reports.view"],
    customers: ["customers.manage", "reports.view", "sales.approve"],
    movements: ["stock.adjust", "reports.view"],
    receipts: ["stock.adjust"],
    suppliers: ["stock.adjust", "finance.manage"],
    employees: ["employees.manage", "transport.staff"],
    entries: ["finance.manage"], customerLedger: ["finance.manage", "customers.manage"],
    properties: ["properties.manage"], menus: ["website.manage"],
    serviceVisits: ["website.manage"], appointments: ["website.manage"],
    loyaltyVisits: ["website.manage"],
  };
  return (required[name] || []).some(p => permissions.has(p));
}
