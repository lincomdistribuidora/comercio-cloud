import { INDUSTRIES, MODULES, modulesForIndustries } from "./industryCatalog.js";

export const DEFAULT_QUOTE_PRICING = Object.freeze({ pagePriceCents: 100, itemPriceCents: 1 });

const item = (id, name, kind, required = false, selected = true) => ({ id, name, kind, required, selected });
const field = (id, label, required = false, selected = true) => [
  item(id + "-label", "Rótulo: " + label, "label", required, selected),
  item(id + "-input", "Campo: " + label, "input", required, selected),
];
const choice = (id, label, required = false, selected = true) => [
  item(id + "-label", "Rótulo: " + label, "label", required, selected),
  item(id + "-select", "Lista: " + label, "list", required, selected),
];
const page = (id, name, items) => ({ id, name, items });

// Cada página representa uma área funcional do catálogo, não uma contagem de elementos DOM.
const transportPage = (id, name, fields, actions = ["Salvar"]) => page(id,name,[
  item("title","Título da página","label",true),
  item("records","Lista de registros","list",true),
  ...fields.flatMap(([key,label])=>field(key,label,true)),
  ...actions.map((label,index)=>item("action-"+index,label,"button",true)),
]);
const MODULE_PAGES = {
  transport_planning: [
    transportPage("transport-lines","Linhas, itinerários e vigências",[["line","Linha"],["route","Itinerário"],["start","Início de vigência"],["end","Fim de vigência"],["kind","Tipo de viagem"]],["Importar KML/KMZ","Salvar"]),
    transportPage("transport-oso","OSO e viagens programadas",[["day","Tipo de dia"],["date","Data"],["vehicle","Veículo"],["km","Extensão"]],["Importar CSV","Comparar programação","Salvar"]),
  ],
  transport_scheduling: [
    transportPage("transport-scale","Escalas, tabelas e pegadas",[["table","Tabela"],["day","Tipo de dia"],["worker","Colaborador"],["start","Início"],["end","Fim"],["vehicle","Veículo"]],["Importar","Validar","Salvar"]),
    transportPage("transport-scale-rules","Regras de escala e jornadas",[["hours","Jornada"],["overtime","Horas extras"],["parity","Paridade"],["range","Faixa"],["rest","Folgas"]],["Salvar regras"]),
  ],
  transport_workpoints: [transportPage("transport-attendance","Pontos de trabalho e jornada",[["employee","Colaborador"],["date","Data"],["time","Horário"],["event","Evento"],["location","Local"]])],
  transport_traffic_ops: [transportPage("transport-dispatch","Soltura e recolhimento",[["date","Data"],["vehicle","Carro"],["employee","Colaborador"],["counter","Catraca"],["inspection","Vistoria"]],["Registrar saída","Registrar recolhimento"])],
  transport_traffic_admin: [transportPage("transport-traffic-admin","Administrativo do tráfego",[["date","Período"],["line","Linha"],["event","Ocorrência"],["status","Situação"]],["Registrar","Consultar"])],
  transport_staff: [transportPage("transport-staff","Equipe, matrículas e perfis",[["code","Matrícula"],["name","Nome"],["role","Função"],["department","Departamento"]],["Importar colaboradores","Salvar"])],
  transport_fleet: [transportPage("transport-fleet","Frota, prefixos e tipos",[["prefix","Prefixo"],["type","Tipo"],["plate","Placa"],["status","Situação"]])],
  maintenance: [transportPage("transport-maintenance","Manutenção de frota",[["vehicle","Veículo"],["service","Serviço"],["date","Data"],["status","Situação"]])],
  transport_communications: [transportPage("transport-communications","Comunicação interna e regional",[["subject","Assunto"],["message","Mensagem"],["audience","Destinatários"]],["Publicar"])],
  transport_inspector_portal: [transportPage("transport-inspector","Portal do fiscal",[["terminal","Terminal"],["vehicle","Carro"],["check","Checagem"],["notes","Observação"]])],
  transport_driver_portal: [transportPage("transport-driver","Portal do motorista",[["date","Data"],["shift","Escala"],["event","Registro de ponto"]],["Consultar escala","Registrar"])],
  transport_collector_portal: [transportPage("transport-collector","Portal do cobrador",[["date","Data"],["shift","Escala"],["event","Registro de ponto"]],["Consultar escala","Registrar"])],
  transport_video: [transportPage("transport-video","Solicitações e análise de imagens",[["vehicle","Carro"],["date","Data"],["reason","Motivo"],["status","Situação"]],["Solicitar","Registrar análise"])],
  transport_legal: [transportPage("transport-legal","Jurídico e acompanhamento",[["reference","Referência"],["subject","Assunto"],["deadline","Prazo"],["status","Situação"]])],
  recruitment: [
    page("recruitment-jobs", "Vagas e divulgação", [
      item("jobs-list", "Lista de vagas", "list", true),
      ...field("title", "Título da vaga"), ...choice("status", "Situação"),
      ...field("details", "Descrição e requisitos"), item("publish", "Publicar vaga", "button", true),
    ]),
    page("recruitment-applications", "Candidaturas e currículos", [
      item("applications-list", "Lista de candidaturas", "list", true),
      ...choice("job", "Vaga"), ...choice("status", "Etapa da seleção"),
      ...field("search", "Busca de candidatos"), item("download", "Baixar currículo", "button", true),
    ]),
  ],
  products: [
    page("catalog", "Catálogo de produtos", [
      item("title", "Título da página", "label", true),
      item("product-list", "Lista de produtos", "list", true),
      ...field("name", "Nome do produto", true),
      ...field("sku", "Código/SKU"),
      ...field("price", "Preço de venda"),
      ...field("stock", "Saldo em estoque"),
      ...choice("category", "Categoria"),
      item("add", "Botão adicionar produto", "button"),
      item("search", "Busca de produtos", "input", false, false),
    ]),
  ],
  sales: [
    page("sales", "Vendas e pedidos", [
      item("title", "Título da página", "label", true),
      item("sales-list", "Lista de vendas", "list", true),
      ...field("period", "Período"),
      ...choice("status", "Situação"),
      item("new-sale", "Botão nova venda", "button"),
      item("export", "Botão exportar", "button", false, false),
    ]),
    page("sale-entry", "Registro de venda", [
      item("title", "Título da página", "label", true),
      ...choice("product", "Produto", true),
      ...field("quantity", "Quantidade", true),
      ...choice("payment", "Forma de pagamento", true),
      item("total", "Total da venda", "label", true),
      item("finish", "Botão confirmar venda", "button", true),
      item("customer", "Campo opcional de cliente", "input", false, false),
    ]),
  ],
  stock: [
    page("stock-balance", "Saldo e movimentações", [
      item("title", "Título da página", "label", true),
      item("movement-list", "Lista de movimentações", "list", true),
      ...choice("product", "Produto"),
      ...field("period", "Período"),
      ...field("minimum", "Estoque mínimo"),
      item("adjust", "Botão ajustar estoque", "button"),
    ]),
  ],
  purchases: [
    page("stock-purchases", "Compras e reposição", [
      item("title", "Título da página", "label", true),
      item("replenishment-list", "Lista de reposição", "list", true),
      ...choice("supplier", "Fornecedor"),
      ...field("quantity", "Quantidade de compra"),
      item("save", "Botão registrar compra", "button"),
    ]),
  ],
  services: [
    page("service-catalog", "Serviços, cortes e valores", [
      item("title", "Título da página", "label", true),
      item("service-list", "Lista de serviços e preços", "list", true),
      ...field("service-name", "Nome do serviço", true),
      ...choice("service-category", "Categoria"),
      ...field("service-price", "Preço do serviço", true),
      item("combo-price", "Preço próprio para combos", "input", false, false),
    ]),
    page("service-visit", "Atendimento e registro de visita", [
      item("title", "Título da página", "label", true),
      ...choice("customer", "Cliente"),
      ...choice("service", "Serviços selecionados", true),
      item("total", "Soma dos serviços", "label", true),
      item("save", "Botão registrar atendimento", "button", true),
    ]),
  ],
  appointments: [
    page("appointment-list", "Agenda e fila", [
      item("title", "Título da página", "label", true),
      item("appointments-list", "Lista de agendamentos", "list", true),
      ...field("date", "Data e horário", true),
      ...choice("customer", "Cliente", true),
      ...choice("service", "Serviço", true),
      item("save", "Botão confirmar horário", "button", true),
    ]),
  ],
  loyalty: [
    page("loyalty-cards", "Cartões de fidelidade", [
      item("title", "Título da página", "label", true),
      item("cards-list", "Cartões e visitas dos clientes", "list", true),
      ...field("visits-goal", "Visitas para recompensa", true),
      ...field("reward", "Recompensa", true),
      item("redeem", "Botão registrar resgate", "button"),
    ]),
  ],
  customers: [
    page("customer-list", "Clientes e contatos", [
      item("title", "Título da página", "label", true),
      item("customer-list", "Lista de clientes", "list", true),
      ...field("search", "Busca"),
      ...field("name", "Nome do cliente"),
      ...field("phone", "Telefone"),
      ...field("email", "E-mail"),
      item("add", "Botão adicionar cliente", "button"),
    ]),
  ],
  suppliers: [
    page("supplier-list", "Fornecedores", [
      item("title", "Título da página", "label", true),
      item("supplier-list", "Lista de fornecedores", "list", true),
      ...field("search", "Busca"),
      ...field("name", "Nome do fornecedor"),
      ...field("phone", "Telefone"),
      ...field("document", "CPF/CNPJ"),
      item("add", "Botão adicionar fornecedor", "button"),
    ]),
  ],
  team: [
    page("team-members", "Equipe e acessos", [
      item("title", "Título da página", "label", true),
      item("members-list", "Lista de funcionários", "list", true),
      ...field("email", "E-mail do convite"),
      ...choice("role", "Perfil de acesso", true),
      item("invite", "Botão convidar funcionário", "button", true),
      ...choice("status", "Situação do acesso"),
    ]),
  ],
  expenses: [
    page("finance-payables", "Contas a pagar", [
      item("title", "Título da página", "label", true),
      item("payables-list", "Lista de contas a pagar", "list", true),
      ...field("description", "Descrição"),
      ...field("amount", "Valor"),
      ...field("due-date", "Vencimento"),
      ...choice("status", "Situação"),
      item("add", "Botão lançar conta", "button"),
    ]),
  ],
  finance: [
    page("finance-receivables", "Contas a receber", [
      item("title", "Título da página", "label", true),
      item("receivables-list", "Lista de contas a receber", "list", true),
      ...field("customer", "Cliente"),
      ...field("amount", "Valor"),
      ...field("due-date", "Vencimento"),
      ...choice("status", "Situação"),
      item("add", "Botão lançar recebimento", "button"),
    ]),
  ],
  cash_sessions: [
    page("cash-sessions", "Abertura e fechamento de caixa", [
      item("title", "Título", "label", true), ...field("initial", "Saldo inicial"), ...choice("method", "Forma de pagamento"),
      item("open", "Abrir caixa", "button"), item("close", "Fechar caixa", "button"), item("history", "Histórico", "list"),
    ]),
  ],
  communication: [
    page("communication", "Comunicação interna", [
      item("title", "Título", "label", true), item("threads", "Conversas", "list", true), ...field("message", "Mensagem"), item("send", "Enviar", "button"),
    ]),
  ],
  reports: [
    page("inventory-report", "Relatório de estoque", [
      item("title", "Título da página", "label", true),
      item("report-table", "Tabela do relatório", "list", true),
      ...field("search", "Busca"),
      ...choice("status", "Situação do estoque"),
      item("export", "Botão exportar relatório", "button"),
    ]),
    page("sales-report", "Relatório de vendas", [
      item("title", "Título da página", "label", true),
      item("report-table", "Tabela do relatório", "list", true),
      ...field("from", "Data inicial"),
      ...field("to", "Data final"),
      item("export", "Botão exportar relatório", "button"),
    ]),
  ],
  website: [
    page("website-settings", "Site institucional", [
      item("title", "Título da página", "label", true),
      ...field("site-name", "Nome público"),
      ...field("headline", "Título de apresentação"),
      ...field("description", "Descrição"),
      ...field("contact", "Contato"),
      item("save", "Botão salvar site", "button", true),
      item("preview", "Botão visualizar site", "button"),
    ]),
  ],
  menus: [
    page("menu-list", "Cardápios e vitrines", [
      item("title", "Título da página", "label", true),
      item("menu-list", "Lista de cardápios", "list", true),
      ...field("search", "Busca"),
      ...choice("status", "Situação"),
      item("add", "Botão novo cardápio", "button"),
    ]),
    page("menu-editor", "Itens do cardápio", [
      item("title", "Título da página", "label", true),
      item("items-list", "Lista de itens", "list", true),
      ...field("name", "Nome do item"),
      ...field("price", "Preço"),
      ...choice("category", "Categoria"),
      item("save", "Botão salvar cardápio", "button", true),
      item("image", "Campo de imagem", "input", false, false),
    ]),
  ],
  employee_vouchers: [
    page("voucher-register", "Cadastro e controle de vales", [
      item("title", "Título da página", "label", true),
      item("voucher-list", "Lista de vales", "list", true),
      ...choice("employee", "Funcionário"),
      ...field("amount", "Valor"),
      ...field("description", "Descrição"),
      item("save", "Botão registrar vale", "button", true),
    ]),
    page("voucher-payments", "Pagamentos de vales", [
      item("title", "Título da página", "label", true),
      item("payments-list", "Lista de pagamentos", "list", true),
      ...field("period", "Período"),
      ...choice("employee", "Funcionário"),
      item("register", "Botão registrar pagamento", "button"),
    ]),
  ],
  property_management: [
    page("property-list", "Carteira de imóveis", [
      item("title", "Título da página", "label", true),
      item("property-list", "Lista de imóveis", "list", true),
      ...field("search", "Busca"),
      ...choice("purpose", "Finalidade"),
      ...choice("status", "Situação"),
      item("add", "Botão captar imóvel", "button"),
    ]),
    page("property-capture", "Captação e identificação", [
      item("title", "Título da página", "label", true),
      ...field("owner", "Nome do proprietário", true),
      ...field("contact", "Contato", true),
      ...field("property-title", "Identificação do imóvel", true),
      ...choice("property-type", "Tipo do imóvel", true),
      item("continue", "Botão continuar", "button", true),
    ]),
    page("property-details", "Características e localização", [
      item("title", "Título da página", "label", true),
      ...field("address", "Endereço"),
      ...field("city", "Cidade"),
      ...field("bedrooms", "Quartos"),
      ...field("price", "Valor de venda/locação"),
      ...field("photos", "Anexar fotos"),
      item("continue", "Botão continuar", "button", true),
    ]),
    page("property-review", "Conferência e publicação", [
      item("title", "Título da página", "label", true),
      item("summary", "Resumo do imóvel", "list", true),
      ...choice("publication", "Autorização de publicação"),
      item("save", "Botão salvar captação", "button", true),
    ]),
  ],
  quality: [
    page("quality-identity", "Identidade e direcionamento", [
      item("title", "Título da página", "label", true),
      ...field("organization", "Organização", true),
      ...field("vision", "Visão"),
      ...field("mission", "Missão"),
      ...field("scope", "Escopo"),
      ...field("policy", "Política da qualidade"),
    ]),
    page("quality-organization", "Contexto da organização", [
      item("title", "Título da página", "label", true),
      ...field("context", "Contexto interno e externo"),
      ...field("parties", "Partes interessadas"),
      ...field("processes", "Processos e interações"),
    ]),
    page("quality-leadership", "Liderança", [
      item("title", "Título da página", "label", true),
      ...field("roles", "Papéis e responsabilidades"),
      ...field("customer-focus", "Foco no cliente"),
    ]),
    page("quality-planning", "Planejamento", [
      item("title", "Título da página", "label", true),
      ...field("risks", "Riscos e oportunidades"),
      ...field("objectives", "Objetivos da qualidade"),
      ...field("changes", "Planejamento de mudanças"),
    ]),
    page("quality-support", "Apoio", [
      item("title", "Título da página", "label", true),
      ...field("resources", "Recursos"),
      ...field("competence", "Competência"),
      ...field("communication", "Comunicação"),
      ...field("documents", "Informação documentada"),
    ]),
    page("quality-operation", "Operação", [
      item("title", "Título da página", "label", true),
      ...field("requirements", "Requisitos de produtos e serviços"),
      ...field("providers", "Provedores externos"),
      ...field("service", "Provisão de serviços"),
      ...field("nonconformity", "Saídas não conformes"),
    ]),
    page("quality-performance", "Avaliação de desempenho", [
      item("title", "Título da página", "label", true),
      ...field("indicators", "Monitoramento e medição"),
      ...field("satisfaction", "Satisfação do cliente"),
      ...field("audit", "Auditoria interna"),
      ...field("review", "Análise crítica pela direção"),
    ]),
    page("quality-improvement", "Melhoria", [
      item("title", "Título da página", "label", true),
      item("issues-list", "Lista de não conformidades", "list", true),
      ...field("corrective-action", "Ação corretiva"),
      ...field("improvement", "Melhoria contínua"),
      item("add", "Botão registrar melhoria", "button"),
    ]),
    page("quality-process-map", "Mapa de processos", [
      item("title", "Título da página", "label", true),
      item("process-list", "Lista de processos", "list", true),
      ...field("process", "Nome do processo"),
      ...field("owner", "Responsável"),
      item("add", "Botão adicionar processo", "button"),
    ]),
  ],
};

export const QUOTE_DEPARTMENTS = Object.freeze([
  { id: "catalog-stock", name: "Produtos, estoque e compras", modules: ["products", "stock", "purchases", "suppliers", "menus"] },
  { id: "sales-relations", name: "Vendas, clientes e equipe", modules: ["sales", "customers", "services", "appointments", "loyalty", "team", "employee_vouchers"] },
  { id: "finance-management", name: "Financeiro e gestão", modules: ["cash_sessions", "expenses", "finance", "reports"] },
  { id: "digital", name: "Presença digital", modules: ["website", "communication"] },
  { id: "recruitment", name: "RH e recrutamento", modules: ["recruitment"] },
  { id: "properties", name: "Gestão imobiliária", modules: ["property_management"] },
  { id: "quality", name: "Qualidade e processos", modules: ["quality"] },
  { id: "transport", name: "Transporte coletivo", modules: ["transport_planning","transport_scheduling","transport_workpoints","transport_traffic_ops","transport_traffic_admin","transport_staff","transport_fleet","maintenance","transport_communications","transport_inspector_portal","transport_driver_portal","transport_collector_portal","transport_video","transport_legal"] },
].map((department) => ({
  ...department,
  modules: department.modules.filter((id) => MODULES.some((module) => module.id === id && module.active))
    .map((id) => ({ ...MODULES.find((module) => module.id === id), pages: MODULE_PAGES[id] || [] })),
})));

export const ACTIVE_SEGMENTS = INDUSTRIES.filter((industry) => industry.active);

export function createQuoteSelection(segmentId) {
  return quoteSelectionForModules(modulesForIndustries([segmentId]));
}

export function quoteSelectionForModules(moduleIds) {
  const included = new Set(moduleIds);
  return Object.fromEntries(QUOTE_DEPARTMENTS.flatMap((department) =>
    department.modules.map((module) => [module.id, {
      included: included.has(module.id),
      pages: Object.fromEntries(module.pages.map((page) => [page.id, {
        included: included.has(module.id),
        items: Object.fromEntries(page.items.map((entry) => [entry.id, entry.required || entry.selected])),
      }])),
    }]),
  ));
}

export function calculateQuote(selection, pricing = DEFAULT_QUOTE_PRICING) {
  const pagePriceCents = Number.isSafeInteger(pricing?.pagePriceCents) && pricing.pagePriceCents >= 0 ? pricing.pagePriceCents : DEFAULT_QUOTE_PRICING.pagePriceCents;
  const itemPriceCents = Number.isSafeInteger(pricing?.itemPriceCents) && pricing.itemPriceCents >= 0 ? pricing.itemPriceCents : DEFAULT_QUOTE_PRICING.itemPriceCents;
  const departments = [];
  let pageCount = 0;
  let itemCount = 0;
  let monthlyCents = 0;
  for (const department of QUOTE_DEPARTMENTS) {
    const modules = [];
    for (const module of department.modules) {
      const selected = selection[module.id];
      if (!selected?.included) continue;
      const pages = module.pages.filter((page) => selected.pages?.[page.id]?.included).map((page) => {
        const items = page.items.filter((entry) => entry.required || selected.pages[page.id].items?.[entry.id] === true);
        pageCount += 1;
        itemCount += items.length;
        const amountCents = pagePriceCents + items.length * itemPriceCents;
        monthlyCents += amountCents;
        return { ...page, selectedItems: items, itemCount: items.length, amountCents };
      });
      if (pages.length) modules.push({ ...module, selectedPages: pages });
    }
    if (modules.length) {
      const selectedPages = modules.flatMap(module => module.selectedPages);
      departments.push({
        ...department,
        selectedModules: modules,
        monthlyCents: selectedPages.reduce((sum, page) => sum + page.amountCents, 0),
        pageCount: selectedPages.length,
        itemCount: selectedPages.reduce((sum, page) => sum + page.itemCount, 0),
      });
    }
  }
  return { departments, pageCount, itemCount, monthlyCents, pagePriceCents, itemPriceCents };
}
