// Os grupos só organizam as páginas já autorizadas. Nenhuma entrada cria permissões.
const groups = {
  workspace: [
    ["workspace", ["businesses", "overview", "myProfile"]],
    ["operation", null],
    ["management", ["files", "legacyExport", "backup", "usage", "settings", "appearance"]],
  ],
  platform: [
    ["platformManagement", ["platform", "platformEstablishments"]],
    ["development", ["platformSuggestions", "platformDevelopers", "platformTransport"]],
    ["billing", ["platformPlans", "platformBilling", "platformUsage", "platformPayments"]],
    ["platformTools", ["platformNotifications", "platformAgenda", "platformStudio", "platformSupport"]],
    ["account", ["businesses", "myProfile", "platformProfiles"]],
  ],
  developer: [
    ["development", ["developer", "guide", "quality", "inventory"]],
    ["partnership", ["projects", "portfolio", "collaboration"]],
    ["billing", ["payout"]],
    ["account", ["alerts", "personal", "appearance"]],
  ],
  partner: [
    ["partnership", ["overview", "referrals", "modules", "catalog", "package", "sales"]],
    ["billing", ["earnings", "payout"]],
    ["development", ["developer", "collaboration"]],
    ["account", ["alerts", "contact", "personal", "appearance"]],
  ],
};
export function groupSidebarPages(pages, profile = "workspace") {
  const config = groups[profile] || groups.workspace;
  const assigned = new Set(config.flatMap(([, ids]) => ids || []));
  const fallback = config.find(([, ids]) => !ids)?.[0] || config[0][0];
  return config.map(([id, ids]) => ({
    id,
    pages: pages.filter(([key]) => ids?.includes(key) || (id === fallback && !assigned.has(key))),
  })).filter(group => group.pages.length);
}
export const sidebarTranslations = {
  "pt-BR": {
    adminOverview:{"agenda":"Agenda da plataforma","description":"Acompanhe os estabelecimentos cadastrados, os responsáveis e a situação de cobrança. A consulta administrativa atual lista até 500 estabelecimentos.","refreshing":"Atualizando…","establishments":"Estabelecimentos cadastrados","counts":{"all":"Estabelecimentos","active":"Ativos","pending":"Pendentes","canceled":"Cancelados","free":"Gratuitos","unconfigured":"Sem cobrança"},"search":"Buscar estabelecimento ou responsável","searchPlaceholder":"Buscar por empresa, e-mail ou ID…","filter":"Filtrar situação","allStatuses":"Todas as situações","status":{"active":"Ativo · mensalidade em dia","pending":"Inadimplente · em período de regularização","canceled":"Desativado · falta de pagamento","canceled_by_customer":"Cancelado pelo cliente","free":"Plano gratuito","unconfigured":"Cobrança não configurada"},"loading":"Carregando estabelecimentos…","empty":"Nenhum estabelecimento encontrado. Cadastre uma empresa com uma conta de cliente e atualize a lista. Se já houver empresas cadastradas, confira as permissões de consulta.","columns":["Estabelecimento","Responsável","Plano","Situação","Dias em atraso","Cadastro"],"unnamed":"Sem nome","noEmail":"E-mail indisponível","billingRule":"Regra de referência: até 30 dias de atraso = ativo; de 31 a 60 = pendente; acima de 60 = cancelado. A situação exige uma data de vencimento registrada. A baixa automática e a confirmação de pagamentos dependem da integração com o meio de cobrança."},
    groups: { workspace:"Área de trabalho", operation:"Módulos operacionais", management:"Gestão da empresa", ecosystem:"Serviços da Órbita", help:"Ajuda", preferences:"Preferências de uso", platformManagement:"Administração da plataforma", development:"Desenvolvimento e solicitações", billing:"Financeiro", platformTools:"Ferramentas da plataforma", account:"Conta e configurações", partnership:"Atuação como sócio", seller:"Operação de vendas" },
    searchMenu:"Buscar no menu", simulate:"Simulação de proprietário", selectCompany:"Empresa para simulação", simulateCompany:"Simular empresa", noCompany:"Nenhuma empresa própria disponível.", testCompanies:"Minhas empresas de teste", manageTestCompanies:"Gerenciar empresas de teste", platformPanel:"Painel da plataforma", customerPreferences:"Preferências dos clientes", myProfile:"Meu perfil", backToPlatform:"Voltar à administração da Órbita", segments:"Menus dos segmentos", general:"Geral", simulationOwner:"Simulação · Proprietário", partnerArea:"Área de sócios", checkingPartner:"Verificando perfil de sócio…", accessPartner:"Acessar área de sócio", knowPartner:"Conhecer programa de sócios", sponsor:"Quero patrocinar a Órbita", support:"Central de suporte", sellerMenu:"Menu do vendedor", sellerHistory:"Consultar minhas vendas", communication:"Central de comunicação", version:"Versão", updates:"Abrir histórico de atualizações", merged:"Última integração à main em {{date}} (horário de Brasília)", loading:"Carregando painel…", dismiss:"Fechar",
  },
  en: {
    adminOverview:{"agenda":"Platform calendar","description":"Review registered businesses, their owners and billing status. The administrative query currently lists up to 500 businesses.","refreshing":"Refreshing…","establishments":"Registered businesses","counts":{"all":"Businesses","active":"Active","pending":"Pending","canceled":"Canceled","free":"Free","unconfigured":"No billing"},"search":"Find a business or owner","searchPlaceholder":"Search by business, email or ID…","filter":"Filter by status","allStatuses":"All statuses","status":{"active":"Active · payments up to date","pending":"Overdue · grace period","canceled":"Disabled · nonpayment","canceled_by_customer":"Canceled by the customer","free":"Free plan","unconfigured":"Billing not configured"},"loading":"Loading businesses…","empty":"No businesses were found. Register a business using a customer account and refresh the list. If businesses already exist, check the query permissions.","columns":["Business","Owner","Plan","Status","Days overdue","Registered"],"unnamed":"Unnamed","noEmail":"Email unavailable","billingRule":"Reference rule: up to 30 days overdue = active; 31 to 60 = pending; more than 60 = canceled. Status requires a recorded due date. Automatic settlement and payment confirmation depend on payment integration."},
    groups: { workspace:"Workspace", operation:"Operational modules", management:"Company management", ecosystem:"Órbita services", help:"Help", preferences:"Display preferences", platformManagement:"Platform administration", development:"Development and requests", billing:"Finance", platformTools:"Platform tools", account:"Account and settings", partnership:"Partner activities", seller:"Sales operations" },
    searchMenu:"Search menu", simulate:"Owner simulation", selectCompany:"Company to simulate", simulateCompany:"Simulate company", noCompany:"No company of your own is available.", testCompanies:"My test companies", manageTestCompanies:"Manage test companies", platformPanel:"Platform dashboard", customerPreferences:"Customer preferences", myProfile:"My profile", backToPlatform:"Return to Órbita administration", segments:"Industry menus", general:"General", simulationOwner:"Simulation · Owner", partnerArea:"Partner area", checkingPartner:"Checking partner profile…", accessPartner:"Open partner area", knowPartner:"Explore the partner program", sponsor:"Sponsor Órbita", support:"Support center", sellerMenu:"Seller menu", sellerHistory:"View my sales", communication:"Communication center", version:"Version", updates:"Open update history", merged:"Last merge to main on {{date}} (Brasília time)", loading:"Loading dashboard…", dismiss:"Close",
  },
  ja: {
    adminOverview:{"agenda":"プラットフォームの予定","description":"登録済み企業、責任者、請求状況を確認します。管理画面では最大500件の企業を表示します。","refreshing":"更新中…","establishments":"登録済み企業","counts":{"all":"企業","active":"有効","pending":"保留中","canceled":"解約済み","free":"無料","unconfigured":"請求なし"},"search":"企業または責任者を検索","searchPlaceholder":"企業名、メール、IDで検索…","filter":"状態で絞り込む","allStatuses":"すべての状態","status":{"active":"有効・支払い済み","pending":"支払い遅延・猶予期間中","canceled":"支払い未完了により無効","canceled_by_customer":"顧客による解約","free":"無料プラン","unconfigured":"請求未設定"},"loading":"企業を読み込み中…","empty":"企業が見つかりません。顧客アカウントで企業を登録して一覧を更新してください。登録済み企業がある場合は参照権限を確認してください。","columns":["企業","責任者","プラン","状態","延滞日数","登録日"],"unnamed":"名前なし","noEmail":"メールアドレスなし","billingRule":"参考ルール：延滞30日以内は有効、31～60日は保留、60日超は解約済みです。状態の算出には登録済みの支払期限が必要です。自動消込と支払い確認には決済連携が必要です。"},
    groups: { workspace:"作業スペース", operation:"業務モジュール", management:"企業管理", ecosystem:"Órbitaのサービス", help:"ヘルプ", preferences:"表示設定", platformManagement:"プラットフォーム管理", development:"開発と申請", billing:"財務", platformTools:"プラットフォームツール", account:"アカウントと設定", partnership:"パートナー業務", seller:"販売業務" },
    searchMenu:"メニューを検索", simulate:"オーナーのシミュレーション", selectCompany:"シミュレーション対象企業", simulateCompany:"企業をシミュレート", noCompany:"利用できる自身の企業がありません。", testCompanies:"テスト用企業", manageTestCompanies:"テスト用企業を管理", platformPanel:"プラットフォームダッシュボード", customerPreferences:"顧客の好み", myProfile:"マイプロフィール", backToPlatform:"Órbita管理画面に戻る", segments:"業種別メニュー", general:"一般", simulationOwner:"シミュレーション・オーナー", partnerArea:"パートナーエリア", checkingPartner:"パートナー情報を確認中…", accessPartner:"パートナーエリアを開く", knowPartner:"パートナープログラムを知る", sponsor:"Órbitaを支援する", support:"サポートセンター", sellerMenu:"販売員メニュー", sellerHistory:"自分の売上を確認", communication:"連絡センター", version:"バージョン", updates:"更新履歴を開く", merged:"mainへの最終統合：{{date}}（ブラジリア時間）", loading:"ダッシュボードを読み込み中…", dismiss:"閉じる",
  },
};
