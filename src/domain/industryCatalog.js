export const INDUSTRIES = Object.freeze([
  { id: "distributor", label: "Distribuidora", active: true },
  { id: "restaurant", label: "Restaurante", active: true },
  { id: "snack_bar", label: "Lanchonete", active: true },
  { id: "tobacco_shop", label: "Tabacaria", active: true },
  { id: "independent_seller", label: "Vendedor independente", active: true },
  { id: "real_estate", label: "Imobiliária", active: true },
  { id: "real_estate_agent", label: "Corretor(a)", active: true },
  { id: "construction_company", label: "Construtora", active: true },
  { id: "market", label: "Mercado", active: false },
  { id: "bakery", label: "Padaria", active: false },
  { id: "butcher", label: "Açougue", active: false },
  { id: "barbershop", label: "Barbearia", active: true },
  { id: "public_transport", label: "Transporte coletivo", active: true },
  { id: "beauty_salon", label: "Salão de beleza", active: false },
  { id: "law", label: "Advocacia", active: false },
  { id: "engineering", label: "Engenharia", active: false },
  { id: "pharmacy", label: "Farmácia", active: false },
  { id: "clinic", label: "Clínica", active: false },
  { id: "petshop", label: "Petshop", active: false },
]);

export const MODULES = Object.freeze([
  { id: "products", label: "Produtos e catálogo", active: true },
  { id: "sales", label: "Vendas", active: true },
  { id: "stock", label: "Estoque e compras", active: true },
  { id: "customers", label: "Clientes e contatos", active: true },
  { id: "suppliers", label: "Fornecedores", active: true },
  { id: "team", label: "Equipe e funcionários", active: true },
  { id: "finance", label: "Financeiro", active: true },
  { id: "reports", label: "Relatórios", active: true },
  { id: "website", label: "Site institucional", active: true },
  { id: "menus", label: "Cardápios e vitrines", active: true },
  { id: "employee_vouchers", label: "Vales de funcionários", active: true },
  { id: "property_management", label: "Imóveis, vendas e locações", active: true },
  { id: "quality", label: "Qualidade e processos (ISO 9001:2015)", active: true },
  { id: "cash_register", label: "Frente de caixa e leitor de código de barras", active: false },
  { id: "cash_sessions", label: "Abertura, suprimento e fechamento de caixa", active: false },
  { id: "appointments", label: "Agendamentos e fila de atendimento", active: true },
  { id: "services", label: "Serviços, cortes e valores", active: true },
  { id: "commissions", label: "Comissões e folha", active: false },
  { id: "loyalty", label: "Cartão de fidelidade", active: true },
  { id: "professional_cases", label: "Processos e projetos profissionais", active: false },
  { id: "health_records", label: "Prontuários e rotinas clínicas", active: false },
  { id: "pet_care", label: "Serviços e histórico pet", active: false },
  { id: "transport", label: "Transporte coletivo · linhas, frota e operação", active: true },
  { id: "maintenance", label: "Manutenção de frota", active: true },
]);

const COMMERCE = ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website"];
const PRESETS = Object.freeze({
  distributor: [...COMMERCE, "menus", "employee_vouchers"],
  restaurant: [...COMMERCE, "menus", "employee_vouchers"],
  snack_bar: [...COMMERCE, "menus", "employee_vouchers"],
  tobacco_shop: [...COMMERCE, "employee_vouchers"],
  independent_seller: ["products", "sales", "customers", "finance", "website"],
  real_estate: ["customers", "team", "finance", "reports", "website", "property_management"],
  real_estate_agent: ["customers", "team", "finance", "reports", "website", "property_management"],
  construction_company: [...COMMERCE, "property_management"],
  barbershop: ["customers", "sales", "finance", "reports", "website"],
  public_transport: ["transport", "quality", "suppliers", "finance", "website", "team"],
});

// Corretoras podem ativar estoque manualmente, mas ele não é habilitado por padrão.
const OPTIONAL_MODULES_BY_INDUSTRY = Object.freeze({
  real_estate_agent: ["stock"],
  barbershop: ["services", "loyalty", "appointments", "team", "products", "stock", "suppliers"],
  public_transport: ["maintenance"],
});

const INDUSTRY_PERMISSIONS = Object.freeze({
  products: ["products.write"],
  sales: ["sales.create", "sales.approve"],
  stock: ["stock.adjust"],
  team: ["employees.manage"],
  finance: ["finance.manage"],
  reports: ["reports.view"],
  website: ["website.manage"],
  menus: ["tables.configure"],
  property_management: ["properties.manage"],
  customers: ["customers.manage"],
  transport: ["transport.manage", "transport.plan", "transport.fleet", "transport.shifts", "transport.operations", "transport.attendance", "transport.communicate"],
  maintenance: ["transport.fleet", "transport.operations"],
  services: ["customers.manage"],
  appointments: ["customers.manage"],
  loyalty: ["customers.manage"],
});

export function normalizeIndustries(values) {
  const allowed = new Set(INDUSTRIES.filter((item) => item.active).map((item) => item.id));
  return [...new Set((Array.isArray(values) ? values : []).filter((id) => allowed.has(id)))];
}

export function modulesForIndustries(industries) {
  return [...new Set(normalizeIndustries(industries).flatMap((id) => PRESETS[id] || []))];
}

export function modulesAvailableForIndustries(industries) {
  const selectedIndustries = normalizeIndustries(industries);
  const allowed = new Set([
    ...modulesForIndustries(selectedIndustries),
    ...selectedIndustries.flatMap((id) => OPTIONAL_MODULES_BY_INDUSTRY[id] || []),
    "quality",
  ]);
  return MODULES.filter((item) => item.active && allowed.has(item.id));
}

export function normalizeModules(values) {
  const allowed = new Set(MODULES.filter((item) => item.active).map((item) => item.id));
  return [...new Set((Array.isArray(values) ? values : []).filter((id) => allowed.has(id)))];
}

export function normalizeModulesForIndustries(values, industries) {
  const selectedIndustries = normalizeIndustries(industries);
  const compatible = new Set([
    ...modulesForIndustries(selectedIndustries),
    ...selectedIndustries.flatMap((id) => OPTIONAL_MODULES_BY_INDUSTRY[id] || []),
    "quality",
  ]);
  const selected = Array.isArray(values) ? [...values] : modulesForIndustries(selectedIndustries);
  // Compatibilidade: empresas comerciais antigas já usavam vales sem módulo explícito.
  if (Array.isArray(values) && compatible.has("employee_vouchers") && values.includes("team")) selected.push("employee_vouchers");
  return [...new Set(selected.filter((id) => compatible.has(id)))];
}

export function permissionsForModules(modules) {
  const selected = new Set(Array.isArray(modules) ? modules : []);
  return [...new Set([...selected].flatMap((id) => INDUSTRY_PERMISSIONS[id] || []))];
}

export function filterPermissionsForModules(permissions, modules) {
  const allowed = new Set(permissionsForModules(modules));
  return (Array.isArray(permissions) ? permissions : []).filter((permission) => allowed.has(permission));
}

export function permissionsForIndustries(industries) {
  return permissionsForModules(modulesForIndustries(industries));
}

export function filterPermissionsForIndustries(permissions, industries) {
  return filterPermissionsForModules(permissions, modulesForIndustries(industries));
}

export function industryLabels(values) {
  const selected = new Set(Array.isArray(values) ? values : []);
  return INDUSTRIES.filter((item) => selected.has(item.id)).map((item) => item.label);
}

export function websiteSuggestions(name, industries) {
  const business = (name || "seu negócio").trim() || "seu negócio";
  const selectedIndustries = Array.isArray(industries) ? industries : [];
  if (selectedIndustries.includes("barbershop")) return {
    headline: `${business}: seu estilo bem cuidado, do seu jeito.`,
    description: `Conheça os serviços da ${business}, confira os cuidados disponíveis e fale com o barbeiro para combinar seu atendimento.`,
    message: `Olá! Encontrei a ${business} pelo site e gostaria de saber mais sobre os serviços.`,
  };
  const labels = industryLabels(industries);
  const focus = labels.length ? labels.join(", ").toLowerCase() : "comércio e serviços";
  return {
    headline: `${business}: qualidade e atendimento para você.`,
    description: `A ${business} atua em ${focus}. Trabalhamos para oferecer soluções e serviços com qualidade, praticidade e um atendimento próximo. Conheça nossa operação e fale com a nossa equipe.`,
    message: `Olá! Encontrei a ${business} pelo site e gostaria de saber mais sobre os serviços disponíveis.`,
  };
}
