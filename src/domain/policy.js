/** Catálogo único de capacidades; rótulos são resolvidos na tradução. */
export const PERMISSIONS = [
  "recruitment.manage",
  "people_development.manage",
  "products.write",
  "sales.create",
  "sales.approve",
  "stock.adjust",
  "employees.manage",
  "finance.manage",
  "files.manage",
  "data.import",
  "reports.view",
  "tables.configure",
  "website.manage",
  "properties.manage",
  "customers.manage",
  "transport.manage",
  "transport.admin",
  "transport.staff",
  "transport.maintenance",
  "transport.plan",
  "transport.fleet",
  "transport.shifts",
  "transport.operations",
  "transport.attendance",
  "transport.communicate",
  "transport.video",
  "transport.video.request",
  "transport.legal",
];
/** Retorna um novo conjunto de permissões iniciais, editável por funcionário. */
export function rolePermissions(role) {
  return role === "owner"
    ? [...PERMISSIONS]
     : role === "broker"
      ? ["sales.create", "properties.manage", "customers.manage"]
      : role === "scheduler" ? ["transport.shifts"]
      : role === "monitor" ? ["transport.video", "transport.video.request"]
      : role === "legal" ? ["transport.legal"]
      : role === "planner" ? ["transport.plan", "transport.shifts"]
      : role === "dispatcher" ? ["transport.operations", "transport.shifts", "transport.maintenance"]
      : role === "inspector" ? ["transport.operations", "transport.attendance"]
      : role === "maintenance" ? ["transport.maintenance"]
      : role === "driver" || role === "collector" ? ["transport.shifts", "transport.attendance"]
      : role === "manager"
      ? [
          "products.write",
          "sales.create",
          "sales.approve",
          "stock.adjust",
          "tables.configure",
          "website.manage",
          "transport.admin",
          "transport.staff",
          "transport.plan",
          "transport.fleet",
          "transport.shifts",
          "transport.operations",
          "transport.attendance",
          "transport.maintenance",
          "transport.communicate",
        ]
      : ["sales.create"];
}
/** Proprietário mantém acesso; os demais dependem da capacidade explícita. */
export function can(member, permission) {
  return (
    member?.role === "owner" ||
    member?.permissions?.includes(permission) ||
    false
  );
}
/** Converte embalagens em unidades-base inteiras sem arredondamento silencioso. */
export function baseQuantity(quantity, factor) {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity <= 0 ||
    !Number.isSafeInteger(factor) ||
    factor <= 0 ||
    !Number.isSafeInteger(quantity * factor)
  )
    throw new Error("Quantidade e fator devem ser inteiros positivos.");
  return quantity * factor;
}
/** Armazena dinheiro em centavos e rejeita números inválidos. */
export function cents(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1e9)
    throw new Error("Valor inválido.");
  return Math.round(n * 100);
}
/** Calcula projeção simples de caixa; inclui somente lançamentos previstos e saldo inicial. */
export function forecast(entries, opening = 0) {
  return [...entries]
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((e) => ({
      ...e,
      balance: (opening += e.kind === "income" ? e.amount : -e.amount),
    }));
}
