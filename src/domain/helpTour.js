/** Conteúdo por módulo. Só inclui alvos presentes e visíveis na página atual. */
export const HELP_PAGES = {
  menus: [
    "Cardápios",
    "Crie cardápios próprios com itens selecionados, fotos e período de publicação.",
    "Apenas cardápios ativos dentro do período aparecem no site publicado. Escolha ocultar estoque, mostrar disponibilidade ou quantidade. Isso não altera o estoque da loja.",
  ],
  website: [
    "Site da loja",
    "Publique sua página com logo, apresentação e contatos.",
    "Confira as redes públicas e escolha quais publicações exibir no carrossel. Salvar site da loja aplica a publicação ou despublicação. O feed automático das redes ainda não está conectado.",
  ],
  overview: [
    "Visão geral",
    "Acompanhe os indicadores desta empresa. Os valores respeitam os dados e as permissões da sua conta.",
    "Consulte os resumos para identificar vendas, pendências e atenção ao estoque.",
  ],
  products: [
    "Produtos",
    "Organize o catálogo, categorias, preços e embalagens da loja.",
    "Pesquise pelo nome, categoria, SKU ou código. Use os filtros para encontrar produtos que precisam de reposição.",
  ],
  stock: [
    "Estoque",
    "Consulte o saldo atual e registre entradas de mercadorias.",
    "O saldo atual é diferente da quantidade movimentada. Confira itens zerados ou no mínimo e expanda ano, mês e dia para ver o histórico.",
  ],
  sales: [
    "Vendas",
    "Consulte vendas, retome um rascunho ou comece um novo atendimento.",
    "A lista inicia no dia vigente. Personalize o período para encontrar vendas anteriores. Mesas e comandas, quando habilitadas, reúnem consumo e pagamentos.",
  ],
  customers: [
    "Clientes",
    "Consulte cadastros e acompanhe a conta de cada cliente.",
    "No extrato, veja compras por período, pagamentos, débito e crédito. Nova venda mantém o cliente selecionado.",
  ],
  suppliers: [
    "Fornecedores",
    "Mantenha os contatos dos fornecedores organizados nesta empresa.",
    "Use o cadastro do fornecedor nas entradas por nota e no planejamento de reposição.",
  ],
  team: [
    "Equipe e acessos",
    "Defina quem pode trabalhar nesta loja e quais tarefas pode executar.",
    "Confira identificador, situação ativa e permissões. A senha local é definida no cadastro ou na edição; funcionários entram pelo link da loja.",
  ],
  finance: [
    "Financeiro",
    "Analise as vendas do período e acompanhe entradas, saídas e pendências da empresa.",
    "Resultado comercial e caixa são visões diferentes. Uma venda histórica não significa dinheiro recebido novamente. Confira mês e situação dos lançamentos.",
  ],
  reports: [
    "Relatórios",
    "Consulte mercadorias, vendas e necessidades de reposição.",
    "Ajuste o período e o tipo de relatório antes de analisar os totais ou exportar os dados.",
  ],
  businesses: [
    "Empresas e filiais",
    "Gerencie suas unidades e confira qual empresa está sendo utilizada.",
    "Lojas com nomes parecidos podem pertencer a contas diferentes. Confira a identificação e o link antes de arquivar uma unidade.",
  ],
  settings: [
    "Configurações",
    "Personalize a logo, as cores e as regras de operação desta empresa.",
    "Confira a política de vendas, identificadores permitidos e o link exclusivo da equipe. As alterações valem para a unidade selecionada.",
  ],
  backup: [
    "Backup e restauração",
    "Crie cópias dos dados da empresa ou confira um arquivo para restauração.",
    "Escolha JSON para restauração e ZIP para incluir mídias. Antes de confirmar, confira o destino: restaurar pode substituir dados da unidade. O JSON do sistema antigo abre a prévia de importação.",
  ],
  files: [
    "Arquivos",
    "Organize os anexos permitidos para esta empresa.",
    "Confira nome, tipo e tamanho antes de enviar. No ambiente atual, mídias ficam no navegador onde foram salvas.",
  ],
  platform: [
    "Administração da plataforma",
    "Área restrita ao administrador geral para consultar unidades e planos de teste.",
    "As ações aqui abrangem a plataforma. Confira a conta e a empresa de destino antes de alterar um plano.",
  ],
  usage: [
    "Uso da plataforma",
    "Acompanhe o plano e os indicadores de utilização disponíveis.",
    "Os contadores locais são estimativas de testes. Recursos planejados de IA não executam ações nem cobranças.",
  ],
  legacyExport: [
    "Exportação do sistema antigo",
    "Ferramenta temporária para consultar e exportar a origem autorizada.",
    "Confira a origem antes de conectar. A exportação lê os dados antigos; importar é uma etapa separada em Backup e restauração.",
  ],
};
export function helpCandidates(page) {
  const [title, intro, detail] = HELP_PAGES[page] || [
    "Esta página",
    "Conheça os controles disponíveis nesta tela.",
    "As opções dependem das suas permissões.",
  ];
  return [
    {
      selector: "[data-help-title]",
      title: `Vamos conhecer ${title}?`,
      text: `Olá! Sou o Orbi, seu guia da Órbita. ${intro} Vou explicar a tela sem cadastrar, pagar ou alterar nenhum dado.`,
    },
    {
      selector: "[data-help-workspace]",
      title: "Confira a empresa",
      text: "Este seletor identifica a empresa em uso. Vendas, estoque, clientes e permissões pertencem à unidade selecionada.",
    },
    {
      selector:
        '[data-help-content] input[type="search"], [data-help-content] [role="combobox"]',
      title: "Encontre o que precisa",
      text: "Digite para pesquisar. Nos campos com sugestões, escolha um resultado para vincular o cadastro correto. Digitar um nome sozinho não confirma uma seleção.",
    },
    {
      selector: "[data-help-content] form",
      title: "Preencha e confira",
      text: "Este é o formulário da tarefa aberta. Confira os campos obrigatórios e as quantidades ou valores antes de salvar. O guia não preenche nem envia este formulário.",
    },
    {
      selector:
        "[data-help-content] table, [data-help-content] details, [data-help-content]",
      title: title,
      text: detail,
    },
    {
      selector: "[data-help-header]",
      title: "Voltar e atualizar",
      text: "Use Voltar para retornar à etapa anterior. Ao lado, confira quem está logado e atualize os dados quando necessário. Para rever este guia, clique em Ajuda passo a passo no menu.",
    },
  ];
}
