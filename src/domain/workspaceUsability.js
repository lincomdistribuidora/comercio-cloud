// Orientações curtas compartilhadas pelos módulos, sem alterar permissões ou fluxos.
const tips = {
  sellerPayment: [
    ["Selecione a forma de pagamento e confira o valor.", "Select the payment method and check the amount.", "支払い方法と金額を確認します。"],
    ["Identifique o cliente quando a forma de pagamento exigir.", "Identify the customer when the payment method requires it.", "必要な場合は顧客を選択します。"],
  ],
  sellerConfirm: [
    ["Confira os itens, o cliente e os pagamentos antes de confirmar a venda.", "Review items, customer and payments before confirming the sale.", "商品、顧客、支払いを確認してから売上を確定します。"],
  ],
  sellerSale: [
    ["Escolha os produtos e ajuste as quantidades.", "Choose products and adjust quantities.", "商品を選び、数量を調整します。"],
    ["Confira o total e informe os pagamentos antes de confirmar.", "Review the total and enter payments before confirming.", "合計と支払いを確認してから確定します。"],
  ],
  sellerHistory: [
    ["Escolha o período para localizar suas vendas.", "Choose a date range to find your sales.", "期間を選んで自分の売上を検索します。"],
    ["Abra uma venda para conferir os detalhes.", "Open a sale to review its details.", "売上を開いて詳細を確認します。"],
  ],
  platformStudio: [
    ["Escreva o roteiro e teste a voz antes de vincular os áudios.", "Write the script and test the voice before attaching audio.", "台本を書き、音声を追加する前に声を試します。"],
    ["Salve localmente e exporte o vídeo com os áudios das cenas.", "Save locally and export the video with scene audio.", "ローカル保存し、シーンの音声と動画を書き出します。"],
  ],
  platformAgenda: [
    ["Abra um convite pendente para conferir a solicitação.", "Open a pending invitation to review the request.", "保留中の招待を開いて内容を確認します。"],
    ["Aceite ou recuse e use o canal escolhido para enviar a resposta.", "Accept or decline and use the chosen channel to send the reply.", "承認または拒否し、選択された方法で返信します。"],
  ],
  platformSuggestions: [
    ["Abra uma sugestão para ler os detalhes recebidos.", "Open a suggestion to read its details.", "提案を開いて詳細を確認します。"],
  ],
  platformDevelopers: [
    ["Revise as solicitações e os dados do desenvolvedor antes de decidir.", "Review the developer's request and details before deciding.", "開発者の申請と情報を確認してから判断します。"],
  ],
  platformTransport: [
    ["Revise os dados da solicitação de transporte coletivo.", "Review the public transportation request.", "公共交通の申請内容を確認します。"],
  ],
  platformNotifications: [
    ["Confira destinatários e conteúdo antes de enviar uma notificação.", "Review recipients and content before sending a notification.", "通知を送る前に宛先と内容を確認します。"],
  ],
  overview: [
    ["Confira os indicadores e selecione um módulo no menu para trabalhar.", "Review the indicators and select a module from the menu.", "指標を確認し、メニューから機能を選択してください。"],
  ],
  products: [
    ["Use Listar produto para buscar um cadastro existente.", "Use List products to find an existing item.", "商品一覧から既存の商品を検索できます。"],
    ["Em Novo produto, preencha os campos obrigatórios e salve.", "In New product, complete the required fields and save.", "新規商品で必須項目を入力して保存します。"],
  ],
  sales: [
    ["Abra uma venda, selecione os itens e confira os valores antes de registrar.", "Open a sale, select items and review amounts before recording it.", "売上を開き、商品と金額を確認してから登録します。"],
    ["Use a consulta de vendas para localizar registros anteriores.", "Use sales history to find previous records.", "売上一覧で過去の記録を検索できます。"],
  ],
  stock: [
    ["Busque o produto e confira o saldo antes de movimentar o estoque.", "Find the product and check its balance before moving stock.", "商品を検索し、在庫数を確認してから移動します。"],
    ["Consulte o histórico para conferir movimentações anteriores.", "Review the history for previous movements.", "履歴で以前の在庫移動を確認できます。"],
  ],
  purchases: [
    ["Selecione o fornecedor e os produtos da compra.", "Select the supplier and purchase items.", "仕入先と商品を選択します。"],
    ["Confira quantidades, custos e documento antes de registrar.", "Review quantities, costs and the document before recording.", "数量、原価、書類を確認して登録します。"],
  ],
  customers: [
    ["Busque a pessoa antes de criar um novo cadastro.", "Search for the person before creating a new record.", "新規登録前に顧客を検索してください。"],
    ["Abra o cadastro para consultar ou atualizar os dados disponíveis.", "Open the record to review or update available details.", "登録情報を開いて確認・更新できます。"],
  ],
  suppliers: [
    ["Busque o fornecedor antes de cadastrar outro.", "Search for the supplier before adding one.", "追加前に仕入先を検索してください。"],
    ["Confira os dados de contato no cadastro.", "Review contact details in the record.", "登録画面で連絡先を確認します。"],
  ],
  team: [
    ["Selecione o funcionário para conferir o acesso atual.", "Select an employee to review current access.", "従業員を選択して現在の権限を確認します。"],
    ["Revise as permissões antes de salvar alterações.", "Review permissions before saving changes.", "変更を保存する前に権限を確認します。"],
  ],
  expenses: [
    ["Registre o valor, vencimento e categoria da despesa.", "Enter the amount, due date and expense category.", "支出の金額、期限、分類を入力します。"],
    ["Marque como paga quando o pagamento tiver ocorrido.", "Mark it paid once the payment has occurred.", "支払い後に支払済みにします。"],
  ],
  cash: [
    ["Abra o caixa com o dinheiro disponível para troco.", "Open the register with the cash available for change.", "釣銭用の現金を入力してレジを開始します。"],
    ["No fim do dia, conte o dinheiro e confira os comprovantes antes de fechar.", "At the end of the day, count cash and check receipts before closing.", "締める前に現金と決済記録を確認します。"],
  ],
  finance: [
    ["Selecione o período e confira os lançamentos.", "Select the period and review entries.", "期間を選択して入出金を確認します。"],
    ["Revise valor e vencimento antes de registrar uma operação.", "Review amount and due date before recording an operation.", "登録前に金額と期日を確認します。"],
  ],
  reports: [
    ["Escolha o período desejado para consultar os resultados.", "Choose a date range to review results.", "期間を選んで結果を確認します。"],
    ["Confira os filtros antes de comparar os indicadores.", "Check filters before comparing indicators.", "指標を比較する前に条件を確認します。"],
  ],
  services: [
    ["Consulte os serviços e valores cadastrados.", "Review registered services and prices.", "登録済みサービスと料金を確認します。"],
    ["Abra o atendimento para registrar o serviço realizado.", "Open the appointment to record the service performed.", "施術画面を開き、実施内容を記録します。"],
  ],
  loyalty: [
    ["Busque o cliente para consultar o cartão de fidelidade.", "Find the customer to review their loyalty card.", "顧客を検索してポイントカードを確認します。"],
  ],
  properties: [
    ["Busque o imóvel antes de iniciar um novo cadastro.", "Search for the property before creating a record.", "新規登録前に物件を検索します。"],
    ["Confira localização, documentos e fotos antes de publicar.", "Review location, documents and photos before publishing.", "公開前に所在地、書類、写真を確認します。"],
  ],
  transport: [
    ["Abra a área de operação desejada e selecione o registro.", "Open the relevant operation and select a record.", "必要な業務画面を開き、記録を選択します。"],
    ["Confira os dados antes de enviar um comunicado.", "Review details before sending a notice.", "連絡を送信する前に内容を確認します。"],
  ],
  menus: [
    ["Selecione o cardápio para revisar itens e preços.", "Select a menu to review items and prices.", "メニューを選び、商品と価格を確認します。"],
  ],
  website: [
    ["Revise os dados e a prévia do site antes de publicar.", "Review site details and preview before publishing.", "公開前に情報とプレビューを確認します。"],
  ],
  settings: [
    ["Abra a seção desejada e revise as opções da empresa.", "Open the relevant section and review company options.", "必要な設定を開き、会社の情報を確認します。"],
    ["Salve as alterações ao terminar cada seção.", "Save changes when you finish each section.", "各項目の変更後に保存します。"],
  ],
  appearance: [
    ["Ajuste a aparência e confira a prévia antes de salvar.", "Adjust appearance and review the preview before saving.", "外観を調整し、保存前にプレビューを確認します。"],
  ],
  backup: [
    ["Confira a origem e o destino antes de restaurar dados.", "Check source and destination before restoring data.", "復元前に元と復元先を確認します。"],
  ],
  communication: [
    ["Selecione o canal disponível antes de escrever a mensagem.", "Select an available channel before writing a message.", "利用可能なチャネルを選んでから入力します。"],
  ],
  businesses: [
    ["Selecione a empresa para consultar suas filiais e dados.", "Select a business to review its branches and details.", "企業を選択して支店と情報を確認します。"],
  ],
  tables: [
    ["Selecione a mesa ou comanda e confira os itens antes de fechar.", "Select the table or tab and review items before closing.", "テーブルを選び、会計前に明細を確認します。"],
  ],
};

const aliases = {
  sellerSale: "pdv caixa vender venda pagamento checkout 売上",
  sellerHistory: "minhas vendas histórico consulta sale history 売上履歴",
  products: "produto cadastrar catálogo pesquisar produto product catalog 商品",
  sales: "pdv caixa vender pagamento venda histórico sale checkout payment 売上",
  stock: "estoque inventário saldo movimentação inventory stock 在庫",
  purchases: "compras reposição entrada nota fiscal purchase supplier 仕入れ",
  customers: "clientes contato cadastro customer client 顧客",
  suppliers: "fornecedor fornecedor fornecedor supplier 仕入先",
  team: "funcionário equipe acesso permissão usuário staff team 権限",
  expenses: "despesas gastos pagamentos custos expenses 支出",
  cash: "caixa dinheiro fechamento conferência operador cash register caixa",
  finance: "financeiro contas pagar receber dinheiro finance billing 財務",
  reports: "relatório indicadores gráficos relatório report analytics レポート",
  services: "serviço corte barbearia atendimento agenda service サービス",
  loyalty: "fidelidade pontos cartão loyalty points ポイント",
  properties: "imóvel imóvel corretor imobiliária property 不動産",
  transport: "transporte frota ônibus escala operação transport 公共交通",
  menus: "cardápio menu restaurante メニュー",
  recruitment: "rh recrutamento seleção vaga vagas emprego currículo candidatura recruitment jobs hiring 採用",
  website: "site loja publicar website storefront 店舗",
  backup: "backup restaurar exportar cópia restore バックアップ",
  communication: "mensagem canal chat comunicação messages チャット",
  settings: "configuração ajustes empresa settings 設定",
  vouchers: "vale adiantamento voucher 立替",
  platformAgenda: "agenda reunião convite schedule calendar 予定",
  platformStudio: "vídeo animacao animação roteiro diretor voz narração filme studio video script voice animation 動画 音声",
};
const special = {
  vouchers: "finance", quality: "reports",
  usage: "reports", platformUsage: "reports", platform: "overview",
  platformEstablishments: "businesses", platformPlans: "settings",
  platformBilling: "finance", platformPayments: "finance",
  files: "backup", legacyExport: "backup",
};

export function usabilityLanguage(language) {
  return language?.startsWith("ja") ? 2 : language?.startsWith("en") ? 1 : 0;
}
export function guideFor(page, language = 0) {
  const rows = tips[special[page] || page] || tips.overview;
  return rows.map(row => row[language] || row[0]);
}
export function normalizeNavigationSearch(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
export function searchWorkspacePages(entries, query) {
  const words = normalizeNavigationSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length) return entries;
  return entries.filter(({ id, label }) => {
    const key = special[id] || id;
    const text = normalizeNavigationSearch(label + " " + (aliases[id] || aliases[key] || ""));
    return words.every(word => text.includes(word));
  });
}
