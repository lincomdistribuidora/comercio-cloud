export const INDUSTRIES = Object.freeze([
  { id: "human_resources", label: "RH e recrutamento", active: true },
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
  { id: "phone_accessories", label: "Acessórios e assistência de celulares", active: true },
  { id: "public_transport", label: "Transporte coletivo", active: true },
  { id: "beauty_salon", label: "Salão de beleza", active: false },
  { id: "law", label: "Advocacia", active: false },
  { id: "engineering", label: "Engenharia", active: false },
  { id: "pharmacy", label: "Farmácia", active: false },
  { id: "clinic", label: "Clínica", active: false },
  { id: "petshop", label: "Petshop", active: false },
]);

export const MODULES = Object.freeze([
  { id: "recruitment", label: "Recrutamento e seleção", active: true },
  { id: "products", label: "Produtos e catálogo", active: true },
  { id: "sales", label: "Vendas", active: true },
  { id: "stock", label: "Estoque", active: true },
  { id: "purchases", label: "Compras e reposição", active: true },
  { id: "expenses", label: "Despesas", active: true },
  { id: "communication", label: "Comunicação interna", active: true },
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
  { id: "cash_sessions", label: "Caixa · abertura e fechamento", active: true },
  { id: "appointments", label: "Agendamentos e fila de atendimento", active: true },
  { id: "services", label: "Serviços, cortes e valores", active: true },
  { id: "commissions", label: "Comissões e folha", active: false },
  { id: "loyalty", label: "Cartão de fidelidade", active: true },
  { id: "professional_cases", label: "Processos e projetos profissionais", active: false },
  { id: "health_records", label: "Prontuários e rotinas clínicas", active: false },
  { id: "pet_care", label: "Serviços e histórico pet", active: false },
  { id: "transport", label: "Transporte coletivo · acesso ao espaço", active: true },
  { id: "transport_planning", label: "Programação de linhas e itinerários", active: true },
  { id: "transport_video", label: "Videomonitoramento", active: true },
  { id: "transport_legal", label: "Jurídico", active: true },
  { id: "transport_scheduling", label: "Criação e gestão de escalas", active: true },
  { id: "transport_workpoints", label: "Ponto de trabalho", active: true },
  { id: "transport_traffic_ops", label: "Operacional do tráfego", active: true },
  { id: "transport_traffic_admin", label: "Administrativo do tráfego", active: true },
  { id: "transport_staff", label: "Equipe e perfis operacionais", active: true },
  { id: "transport_fleet", label: "Frota e tipos de veículos", active: true },
  { id: "transport_communications", label: "Portal de comunicação interna e regional", active: true },
  { id: "transport_inspector_portal", label: "Portal e perfil de acesso · Fiscal de terminal", active: true },
  { id: "transport_driver_portal", label: "Portal e perfil de acesso · Motorista", active: true },
  { id: "transport_collector_portal", label: "Portal e perfil de acesso · Cobrador", active: true },
  { id: "maintenance", label: "Manutenção de frota", active: true },
]);

const COMMERCE = ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website"];
const PRESETS = Object.freeze({
  human_resources: ["recruitment", "website", "team"],
  distributor: [...COMMERCE, "menus", "employee_vouchers"],
  restaurant: [...COMMERCE, "menus", "employee_vouchers"],
  snack_bar: [...COMMERCE, "menus", "employee_vouchers"],
  tobacco_shop: [...COMMERCE, "employee_vouchers"],
  independent_seller: ["products", "sales", "customers", "finance", "website"],
  real_estate: ["customers", "team", "finance", "reports", "website", "property_management"],
  real_estate_agent: ["customers", "team", "finance", "reports", "website", "property_management"],
  construction_company: [...COMMERCE, "property_management"],
  barbershop: ["customers", "sales", "finance", "reports", "website"],
  phone_accessories: [...COMMERCE],
  public_transport: ["quality", "suppliers", "finance", "website", "transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops", "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal", "transport"],
});

// Corretoras podem ativar estoque manualmente, mas ele não é habilitado por padrão.
const OPTIONAL_MODULES_BY_INDUSTRY = Object.freeze({
  real_estate_agent: ["stock"],
  barbershop: ["services", "loyalty", "appointments", "team", "products", "stock", "suppliers"],
  public_transport: ["maintenance", "team"],
});

const INDUSTRY_PERMISSIONS = Object.freeze({
  recruitment: ["recruitment.manage", "people_development.manage"],
  products: ["products.write"],
  sales: ["sales.create", "sales.approve"],
  stock: ["stock.adjust"],
  team: ["employees.manage"],
  finance: ["finance.manage"],
  cash_sessions: ["finance.manage"], expenses: ["finance.manage"], purchases: ["stock.adjust", "finance.manage"],
  reports: ["reports.view"],
  website: ["website.manage"],
  menus: ["tables.configure"],
  property_management: ["properties.manage"],
  customers: ["customers.manage"],
  transport: [],
  transport_planning: ["transport.plan"],
  transport_video: ["transport.video", "transport.video.request"], transport_legal: ["transport.legal"],
  transport_scheduling: ["transport.shifts"],
  transport_workpoints: ["transport.attendance"],
  transport_traffic_ops: ["transport.operations"],
  transport_traffic_admin: ["transport.admin"],
  transport_staff: ["transport.staff", "employees.manage"],
  transport_fleet: ["transport.fleet"],
  transport_communications: ["transport.communicate"],
  transport_inspector_portal: ["transport.operations", "transport.attendance"],
  transport_driver_portal: ["transport.shifts", "transport.attendance"],
  transport_collector_portal: ["transport.shifts", "transport.attendance"],
  maintenance: ["transport.maintenance"],
  services: ["customers.manage"],
  appointments: ["customers.manage"],
  loyalty: ["customers.manage"],
});

export function normalizeIndustries(values) {
  const allowed = new Set(INDUSTRIES.filter((item) => item.active).map((item) => item.id));
  return [...new Set((Array.isArray(values) ? values : []).filter((id) => allowed.has(id)))];
}

export const TRANSPORT_BASE_MODULES = Object.freeze(["transport", "quality", "suppliers", "finance", "website", "cash_sessions", "expenses", "communication"]);
const TRANSPORT_MODULE_DEFAULTS = Object.freeze({
  authority: ["transport_planning", "transport_scheduling", "transport_traffic_admin", "transport_staff", "transport_fleet", "transport_communications"],
  union: ["transport_staff", "transport_communications"],
  operator: ["transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops", "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal"],
});
export function transportModulesForCustomerType(customerType) {
  return [...TRANSPORT_BASE_MODULES, ...(TRANSPORT_MODULE_DEFAULTS[customerType] || [])];
}

export function modulesForIndustries(industries) {
  return expandLegacyModules(normalizeIndustries(industries).flatMap((id) => PRESETS[id] || []), industries);
}

export function modulesAvailableForIndustries(industries) {
  const selectedIndustries = normalizeIndustries(industries);
  const allowed = new Set([
    ...modulesForIndustries(selectedIndustries),
    ...selectedIndustries.flatMap((id) => OPTIONAL_MODULES_BY_INDUSTRY[id] || []),
    "quality", "recruitment", "communication",
    ...(selectedIndustries.some(id => [...(PRESETS[id] || []), ...(OPTIONAL_MODULES_BY_INDUSTRY[id] || [])].includes("stock")) ? ["purchases"] : []),
    ...(selectedIndustries.length ? ["finance", "cash_sessions", "expenses"] : []),
  ]);
  return MODULES.filter((item) => item.active && allowed.has(item.id));
}

export function normalizeModules(values) {
  const allowed = new Set(MODULES.filter((item) => item.active).map((item) => item.id));
  return [...new Set((Array.isArray(values) ? values : []).filter((id) => allowed.has(id)))];
}

export function normalizeModulesForIndustries(values, industries, explicit = false) {
  const selectedIndustries = normalizeIndustries(industries);
  const compatible = new Set([
    ...modulesForIndustries(selectedIndustries),
    ...selectedIndustries.flatMap((id) => OPTIONAL_MODULES_BY_INDUSTRY[id] || []),
    "quality", "recruitment", "communication",
    ...(selectedIndustries.some(id => [...(PRESETS[id] || []), ...(OPTIONAL_MODULES_BY_INDUSTRY[id] || [])].includes("stock")) ? ["purchases"] : []),
    ...(selectedIndustries.length ? ["finance", "cash_sessions", "expenses"] : []),
  ]);
  const selected = Array.isArray(values) ? [...values] : modulesForIndustries(selectedIndustries);
  if (!explicit && Array.isArray(values) && compatible.has("employee_vouchers") && values.includes("team")) selected.push("employee_vouchers");
  if (selectedIndustries.includes("public_transport") && selected.some(id => id.startsWith("transport_") || id === "maintenance")) selected.push("transport");
  if (selected.includes("purchases")) selected.push("stock");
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
  if (selectedIndustries.includes("human_resources")) return {
    headline: `Conecte sua carreira às oportunidades da ${business}.`,
    description: `Conheça nossas oportunidades de trabalho e as orientações para candidaturas da ${business}.`,
    message: `Olá! Gostaria de informações sobre as oportunidades de trabalho da ${business}.`,
  };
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

/** Mantém as escolhas existentes ao trocar segmentos; só adiciona padrões novos. */
export function reconcileIndustryModules(previous, next, selected, customerType) {
  if (next.includes("public_transport")) return previous.includes("public_transport")
    ? normalizeModulesForIndustries(selected, next, true)
    : transportModulesForCustomerType(customerType || "operator");
  const oldAvailable = new Set(previous.length ? modulesAvailableForIndustries(previous).map(m => m.id) : []);
  const additions = modulesForIndustries(next).filter(id => !oldAvailable.has(id));
  return normalizeModulesForIndustries([...selected, ...additions], next, true);
}
export function transportProfileForName(profile, name) {
  return { ...profile, organizationName: String(name || "").trim() };
}


// Versão 2 registra as escolhas explícitas; versões antigas mantêm a navegação que já possuíam.
export function expandLegacyModules(values, industries) {
  const selected = new Set(values || []);
  if (industries?.length) selected.add("communication");
  if (selected.has("finance")) { selected.add("cash_sessions"); selected.add("expenses"); }
  if (selected.has("stock")) selected.add("purchases");
  return [...selected];
}
export function effectiveModulesForSettings(settings = {}) {
  settings ||= {};
  const industries = settings.sectors?.length ? settings.sectors : [settings.sector === "snack" ? "snack_bar" : settings.sector && settings.sector !== "distributor" ? "independent_seller" : "distributor"];
  let values = Array.isArray(settings.enabledModules) ? settings.enabledModules : modulesForIndustries(industries);
  if (settings.moduleSelectionVersion !== 2) {
    if (industries.includes("public_transport") && values.includes("transport") && !values.some(id => id.startsWith("transport_") || id === "maintenance"))
      values = [...values, ...transportModulesForCustomerType(settings.transportProfile?.customerType || "operator")];
    values = expandLegacyModules(values, industries);
  }
  return normalizeModulesForIndustries(values, industries, Boolean(settings.moduleSelectionVersion));
}
export function cashModuleEnabled(settings = {}) {
  // Chamadas legadas sem configuração de módulos preservam o padrão anterior.
  return !Array.isArray(settings?.enabledModules) && !settings?.sectors?.length && !settings?.sector || effectiveModulesForSettings(settings).includes("cash_sessions");
}
