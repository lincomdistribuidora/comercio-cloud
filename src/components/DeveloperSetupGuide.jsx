import { useState } from "react";
import { CheckCircle2, Circle, Copy, ExternalLink } from "lucide-react";

const functionNames = ["commercialPlans","updatesHistory","developerContributions","githubDeveloperOAuthStart","githubDeveloperOAuthCallback","transportEnrollment","transportManagement","transportCommunications","partnerMarketplace","instagramStatus","instagramStart","instagramSelect","instagramSync","instagramPreferences","instagramDisconnect","instagramOAuth","memberships","ownedEstablishments","accountEntry","partnerReport","partnerEnrollment","referralPreview","searchProductImages","importProductImage","command","workspace","publicStore","tenantUsage","platformUsage","tenantData","usagePricingConfig","supportTickets","notificationCenter","industrySuggestions","paymentAdministration","billingAdministration","billingCycle","partnerTestTrialCycle","qualityManagement","getPublicSponsorCarousel","createSponsorPix","createSponsorPixTest","getSponsorPaymentStatus","getSponsorPayments","sponsorPaymentWebhook","getSponsorPaymentConfig","setSponsorPaymentEnvironment","expireMonthlySponsorships","partnerPublicCatalog"];

const operatingSystems = [
  { id: "windows", label: "Windows" },
  { id: "macos", label: "macOS" },
  { id: "linux", label: "Linux" },
];

const installCommands = {
  windows: {
    note: "Abra o PowerShell. O winget está disponível nas versões atuais do Windows 10/11. Depois da instalação, feche e abra o terminal novamente.",
    command: "winget install --id OpenJS.NodeJS.22 -e\nwinget install --id Git.Git -e\nwinget install --id EclipseAdoptium.Temurin.21.JDK -e\nwinget install --id GitHub.cli -e\nnpm install --global firebase-tools",
  },
  macos: {
    note: "No Terminal, instale o Homebrew se ainda não tiver. O Node 22 atende à versão exigida pelo projeto.",
    command: "brew install node@22 git gh\nbrew install --cask temurin@21\necho 'export PATH=\"$(brew --prefix node@22)/bin:$PATH\"' >> ~/.zshrc\nsource ~/.zshrc\nnpm install --global firebase-tools",
  },
  linux: {
    note: "Estes comandos são para Ubuntu/Debian. Instale o GitHub CLI pelo guia oficial caso ele não esteja disponível no repositório da sua distribuição.",
    command: "sudo apt update\nsudo apt install -y git curl openjdk-21-jdk\ncurl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash\nsource ~/.bashrc\nnvm install 22\nnpm install --global firebase-tools",
  },
};

function CommandBlock({ command, label }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* Best-effort local operation; continue with the safe fallback. */ }
  }
  return <div className="mt-2 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
    <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-2"><span className="text-xs font-semibold text-slate-300">{label}</span><button type="button" onClick={copy} className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200"><Copy size={13}/>{copied ? "Copiado" : "Copiar"}</button></div>
    <pre className="overflow-x-auto whitespace-pre-wrap break-words p-3 text-xs leading-5 text-slate-100"><code>{command}</code></pre>
  </div>;
}

function DeveloperGuideCard({ id, title, number, done, onDone, isCurrent, onCurrent, children }) {
  return <details className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
    <summary className="cursor-pointer list-none px-4 py-3 font-semibold">
      <span className="mr-2 inline-grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{number}</span>{title}
      <span className="ml-2 text-xs font-normal text-slate-500">· {done ? "Etapa concluída" : isCurrent ? "Você está aqui" : "Abrir etapa"}</span>
    </summary>
    <div className="border-t border-slate-200 p-4 dark:border-slate-700">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2"><input type="checkbox" checked={done} onChange={event => onDone(id, event.target.checked)} />Marcar etapa como concluída</label>
        <label className="inline-flex cursor-pointer items-center gap-2"><input type="radio" name="developer-guide-current-step" checked={isCurrent} onChange={() => onCurrent(id)} />Estou nesta etapa</label>
      </div>
      {children}
    </div>
  </details>;
}

const PREDEPLOY_CHECKS = [
  ["branch", "Confirmei que estou na branch correta e atualizada"],
  ["dependencies", "Instalei as dependências com npm ci (raiz e functions)"],
  ["lint", "Rodei npm run quality:report e revisei ESLint sem erros ou avisos"],
  ["tests", "Os testes do frontend e das Functions passaram"],
  ["functions", "npm --prefix functions run check passou"],
  ["build", "O build do emulador passou e conferi o tamanho registrado"],
  ["environment", "Confirmei o projeto Firebase e o ambiente de destino"],
  ["deploy-scope", "Escolhi somente a Function necessária ou revisei a lista do deploy sequencial"],
  ["secrets", "Confirmei que os secrets exigidos estão configurados no ambiente de destino"],
  ["verification", "Após o deploy, vou conferir functions:list e os logs da Function"],
];
export function DeveloperSetupGuide({ profile }) {
  const [os, setOs] = useState("windows");
  const [selectedFunction, setSelectedFunction] = useState("workspace");
  const progressKey = "orbita-developer-guide:" + String(profile?.githubUsername || "developer").toLowerCase();
  const [guideProgress, setGuideProgress] = useState(() => {
    try { return JSON.parse(localStorage.getItem(progressKey) || "{}"); } catch { return {}; }
  });
  const [currentStep, setCurrentStep] = useState(() => {
    try { return localStorage.getItem(progressKey + ":current") || "tools"; } catch { return "tools"; }
  });
  const saveGuideProgress = (key, value) => {
    setGuideProgress(current => {
      const next = { ...current, [key]: value };
      try { localStorage.setItem(progressKey, JSON.stringify(next)); } catch { /* Progresso permanece nesta sessão. */ }
      return next;
    });
  };
  const setGuideStep = step => {
    setCurrentStep(step);
    try { localStorage.setItem(progressKey + ":current", step); } catch { /* Etapa permanece nesta sessão. */ }
  };
  const completedChecks = PREDEPLOY_CHECKS.filter(([id]) => guideProgress["predeploy:" + id] === true).length;
  const branch = profile?.branchName || ("dev-orbita-" + String(profile?.githubUsername || "seu-usuario").toLowerCase());
  const access = profile?.githubAccessStatus || "not_configured";
  const cloneCommand = "gh --version\ngh auth login\ngh auth setup-git\ngit clone --single-branch --branch " + branch + " https://github.com/lincomdistribuidora/comercio-cloud.git comercio-cloud\ncd comercio-cloud";
  const updateCommand = "git switch " + branch + "\ngit pull --ff-only origin " + branch;
  const workspaceCommand = "npm ci\nnpm ci --prefix functions";
  const singleFunctionDeploy = "npm run deploy:function -- --name " + selectedFunction + " --project comercio-cloud";
  const status = {
    granted: { title: "Acesso GitHub confirmado", detail: "Você pode clonar a branch depois de autenticar sua conta GitHub nesta máquina.", className: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200" },
    invited: { title: "Pendente: aceitar o convite do GitHub", detail: "Aceite o convite para liberar o acesso ao repositório privado. O status pode continuar como convite enviado até o administrador sincronizar novamente; após aceitar, você já pode tentar clonar.", className: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" },
    simulated: { title: "Aprovação simulada no emulador", detail: "A branch e o acesso não existem no GitHub por causa da simulação. O passo de clone só funcionará depois que o administrador configurar e conceder o acesso real.", className: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" },
    not_configured: { title: "Pendente: configurar o acesso GitHub", detail: "O administrador ainda precisa sincronizar o convite. O perfil ativo no Órbita, sozinho, não libera o repositório.", className: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" },
    revoked: { title: "Acesso GitHub revogado", detail: "Peça ao administrador para reativar seu acesso antes de clonar ou atualizar a branch.", className: "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" },
  }[access] || { title: "Acesso GitHub não confirmado", detail: "Atualize a situação ou contate o administrador da plataforma.", className: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" };
  const ready = access === "granted";
  const invitationUrl = profile?.githubInvitationUrl;

  return <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
    <div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Próxima etapa</p><h3 className="mt-1 text-lg font-semibold">Preparar o ambiente local</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Siga estes passos para trabalhar na sua branch <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{branch}</code> e executar o Órbita com os emuladores.</p></div>

    <div className={"mt-4 rounded-xl border p-3 text-sm " + status.className}>
      <p className="font-semibold">{status.title}</p><p className="mt-1 text-xs leading-5">{status.detail}</p>
      {invitationUrl && access === "invited" && <a className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline" href={invitationUrl} target="_blank" rel="noreferrer">Abrir convite do GitHub <ExternalLink size={14}/></a>}
    </div>

    <ol className="mt-4 space-y-3">
      <li className="flex gap-2 text-sm"><span className="mt-0.5 text-emerald-600">{access === "granted" ? <CheckCircle2 size={17}/> : <Circle size={17}/>}</span><span><b>1. Confirme o acesso.</b> Se o convite estiver pendente, aceite-o no GitHub. A branch privada só pode ser clonada depois da liberação.</span></li>
      <li className="flex gap-2 text-sm"><span className="mt-0.5 text-slate-400"><Circle size={17}/></span><span><b>2. Instale as ferramentas.</b> Node.js 22 (o runtime das Functions é Node 22), npm incluído nessa instalação, Git, GitHub CLI e JDK 21 ou superior. O repositório não fixa uma versão própria do npm; use a que acompanha o Node 22 e confira com <code>npm --version</code>. O <code>npm ci</code> instala as versões travadas no package-lock.json.</span></li>
      <li className="flex gap-2 text-sm"><span className="mt-0.5 text-slate-400"><Circle size={17}/></span><span><b>3. Clone sua branch e instale as dependências.</b> Os comandos usam a branch vinculada ao seu usuário.</span></li>
      <li className="flex gap-2 text-sm"><span className="mt-0.5 text-slate-400"><Circle size={17}/></span><span><b>4. Inicie os emuladores e o site.</b> Mantenha cada comando em um terminal separado.</span></li>
    </ol>

    <section className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-200">Antes de publicar</p><h3 className="mt-1 text-lg font-semibold">Checklist pré-deploy</h3><p className="mt-1 text-sm">{completedChecks} de {PREDEPLOY_CHECKS.length} verificações marcadas. O progresso fica salvo neste navegador para este perfil de desenvolvedor.</p></div>
        <span className="rounded-full border border-amber-400 px-3 py-1 text-sm font-semibold">{Math.round(completedChecks / PREDEPLOY_CHECKS.length * 100)}%</span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {PREDEPLOY_CHECKS.map(([id, label]) => <label key={id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200 bg-white/70 p-2 text-sm dark:border-amber-900 dark:bg-slate-900/50"><input type="checkbox" checked={guideProgress["predeploy:" + id] === true} onChange={event => saveGuideProgress("predeploy:" + id, event.target.checked)} /><span>{label}</span></label>)}
      </div>
      <p className="mt-3 text-xs text-amber-900 dark:text-amber-200">A lista registra a conferência do desenvolvedor. Ela não executa deploy nem confirma permissões automaticamente; teste primeiro nos emuladores e confira o projeto remoto antes de publicar.</p>
    </section>

<DeveloperGuideCard id="tools" number="1" title="Instalar ferramentas" done={guideProgress["tools"] === true} onDone={saveGuideProgress} isCurrent={currentStep === "tools"} onCurrent={setGuideStep}>
    <div className="mt-5">
      <p className="text-sm font-semibold">Instalação para seu sistema</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Sistema operacional">
        {operatingSystems.map(option => <button key={option.id} type="button" aria-pressed={os===option.id} onClick={() => setOs(option.id)} className={"rounded-lg border px-3 py-2 text-sm font-medium " + (os===option.id ? "border-emerald-600 bg-emerald-700 text-white" : "border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200")}>{option.label}</button>)}
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{installCommands[os].note}</p>
      {os === "linux" && <p className="mt-1 text-xs">GitHub CLI: <a className="text-blue-700 underline dark:text-blue-300" href="https://github.com/cli/cli/blob/trunk/docs/install_linux.md" target="_blank" rel="noreferrer">instruções oficiais para Linux</a>.</p>}
      {os === "macos" && <p className="mt-1 text-xs">Se não tiver Homebrew: <a className="text-blue-700 underline dark:text-blue-300" href="https://brew.sh/" target="_blank" rel="noreferrer">instale pelo site oficial</a>.</p>}
      <CommandBlock label={"Instalar ferramentas · " + operatingSystems.find(item => item.id === os)?.label} command={installCommands[os].command}/>
    </div>


</DeveloperGuideCard>
<DeveloperGuideCard id="oauth" number="2" title="Vincular GitHub no emulador (opcional)" done={guideProgress["oauth"] === true} onDone={saveGuideProgress} isCurrent={currentStep === "oauth"} onCurrent={setGuideStep}>
    <div className="mt-5 rounded-xl border border-emerald-300/40 bg-emerald-50 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
      <p className="font-semibold">Opcional · validar o vínculo GitHub real no emulador</p>
      <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">Para testar a confirmação real da identidade no ambiente local, crie um OAuth App de desenvolvimento em <a className="underline" href="https://github.com/settings/developers" target="_blank" rel="noreferrer">GitHub Developer Settings</a>. Use Homepage URL <code>http://localhost:5173</code> e Redirect URI <code>http://localhost:5001/demo-orbita-local/southamerica-east1/githubDeveloperOAuthCallback</code>. Este app só valida a identidade no seu emulador; ele não concede acesso ao repositório privado.</p>
      <CommandBlock label="Crie functions/.secret.local e preencha com as credenciais do seu OAuth App local" command={"GITHUB_DEVELOPER_OAUTH_CLIENT_ID=cole_o_client_id\nGITHUB_DEVELOPER_OAUTH_CLIENT_SECRET=cole_o_client_secret"}/>
      <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">Não compartilhe esse arquivo nem o token administrativo do repositório. O arquivo local é ignorado pelo Git. Para a simulação simples, continue usando “Vincular conta de teste” sem criar OAuth App.</p>
    </div>


</DeveloperGuideCard>
<DeveloperGuideCard id="environment" number="3" title="Configurar arquivos de ambiente local" done={guideProgress["environment"] === true} onDone={saveGuideProgress} isCurrent={currentStep === "environment"} onCurrent={setGuideStep}>
    <div className="mt-5 rounded-xl border border-sky-300 bg-sky-50 p-4 text-sm dark:border-sky-900 dark:bg-sky-950/30">
      <h4 className="font-semibold">Arquivos de ambiente e dados locais</h4>
      <p className="mt-1 text-xs leading-5">Para rodar com Firebase Emulator, copie <code>.env.emulator.example</code> para <code>.env.emulator</code> na raiz. Esse arquivo faz o frontend apontar para o projeto fictício <code>demo-orbita-local</code> e para os emuladores locais. No Git Bash:</p>
      <CommandBlock label="Na raiz do repositório · Git Bash" command="cp .env.emulator.example .env.emulator\ncp functions/.env.example functions/.env.demo-orbita-local"/>
      <p className="mt-2 text-xs leading-5">No PowerShell, use <code>Copy-Item .env.emulator.example .env.emulator</code> e <code>Copy-Item functions/.env.example functions/.env.demo-orbita-local</code>. O segundo arquivo guarda parâmetros do backend para o projeto de emulador. Revise <code>META_REDIRECT_URI</code> somente se for testar a integração local do Instagram. A aplicação básica pode rodar sem credenciais reais.</p>
      <p className="mt-2 text-xs leading-5">Integrações que exigem secrets de teste podem usar <code>functions/.secret.local</code> quando a Function estiver configurada para esse mecanismo. Crie esse arquivo manualmente apenas para um teste específico e com credenciais descartáveis; consulte o código/documentação da integração para saber os nomes exigidos. Os arquivos locais são ignorados pelo Git: não os envie em commits ou PRs. Nunca coloque senha, token administrativo ou segredo em variáveis <code>VITE_*</code>; elas são incorporadas ao frontend.</p>
      <p className="mt-2 text-xs leading-5">Use <code>.env.example</code> para o modo demo sem Firebase e <code>.env.emulator</code> para o modo emulador. Não use credenciais nem dados de produção no ambiente local.</p>
    </div>


</DeveloperGuideCard>
<DeveloperGuideCard id="deployment" number="4" title="Preparar deploy de Functions" done={guideProgress["deployment"] === true} onDone={saveGuideProgress} isCurrent={currentStep === "deployment"} onCurrent={setGuideStep}>
    <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
      <h4 className="font-semibold">Publicar uma Function por vez</h4>
      <p className="mt-1 text-xs leading-5">O comando <code>functions:orbita</code> publica o codebase inteiro. Para preparar um deploy individual, selecione a Function abaixo. O comando gerado publica apenas essa Function, mas aponta para o projeto de produção <code>comercio-cloud</code> e exige autorização Firebase/IAM concedida pela administração. Para desenvolver e testar, use sempre os emuladores acima.</p>
      <label className="mt-3 block text-xs font-semibold">Function
        <select className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" value={selectedFunction} onChange={event => setSelectedFunction(event.target.value)}>
          {functionNames.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <CommandBlock label="Deploy individual · execução controlada" command={singleFunctionDeploy}/>
      <p className="mt-3 text-xs leading-5">Para publicar o codebase completo sem iniciar dezenas de revisões ao mesmo tempo, rode o script sequencial na raiz do projeto. Ele valida os nomes exportados, executa uma Function por vez e para na primeira falha; se houver erro de cota, ajuste a cota antes de continuar.</p>
      <CommandBlock label="Deploy em sequência · todas as Functions · somente usuário autorizado" command="npm run deploy:functions -- --project comercio-cloud"/>
      <CommandBlock label="Consultar Functions publicadas" command="firebase functions:list --project comercio-cloud"/>
    </div>


</DeveloperGuideCard>
<DeveloperGuideCard id="local-run" number="5" title="Clonar, testar e executar localmente" done={guideProgress["local-run"] === true} onDone={saveGuideProgress} isCurrent={currentStep === "local-run"} onCurrent={setGuideStep}>
    <div className="mt-5 space-y-4">
      <div><p className="text-sm font-semibold">Clonar a branch com GitHub CLI (<code>gh</code>)</p><p className="mt-1 text-xs text-slate-500"><code>gh</code> é o GitHub CLI, um programa separado do Git. Ele é instalado na etapa anterior. No Windows, feche e abra o terminal após instalar. Rode <code>gh auth login</code> antes de <code>gh auth setup-git</code>; o primeiro autentica e o segundo configura o Git para usar essa autenticação.</p><CommandBlock label="Verificar CLI, autenticar e clonar" command={cloneCommand}/><details className="mt-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><summary className="cursor-pointer font-semibold">Alternativa: usar Git Credential Manager no lugar de gh</summary><p className="mt-2 text-xs leading-5 text-slate-500">O Git Credential Manager é outra ferramenta de autenticação. No Windows ele costuma vir com o Git for Windows; no macOS pode ser instalado com Homebrew; no Linux siga o guia oficial. Depois de instalado e configurado, clone com Git:</p><p className="mt-2 text-xs"><a className="text-blue-700 underline dark:text-blue-300" href="https://github.com/git-ecosystem/git-credential-manager/blob/main/docs/install.md" target="_blank" rel="noreferrer">Instalar Git Credential Manager</a></p><CommandBlock label="GCM configurado" command={"git-credential-manager configure\ngit clone --single-branch --branch " + branch + " https://github.com/lincomdistribuidora/comercio-cloud.git comercio-cloud\ncd comercio-cloud"}/></details><p className="mt-2 text-xs text-slate-500">A autenticação é feita na conta GitHub do desenvolvedor. Nenhum segredo do administrador ou credencial de produção é necessário.</p></div>
      <div><p className="text-sm font-semibold">Instalar dependências do projeto</p><CommandBlock label="Na pasta comercio-cloud" command={workspaceCommand}/></div>
      <div><p className="text-sm font-semibold">Conferir versões instaladas</p><CommandBlock label="Git Bash ou terminal do VS Code" command="node --version\nnpm --version\ngit --version\ngh --version\nfirebase --version"/></div>
      <div><p className="text-sm font-semibold">Validar o código antes de enviar alterações</p><CommandBlock label="Na raiz do repositório" command="npm test\nnpm --prefix functions test\nnpm --prefix functions run check\nnpm run build -- --mode emulator"/></div>
      <div><p className="text-sm font-semibold">Atualizar sua branch depois</p><CommandBlock label="Puxar alterações da sua branch remota" command={updateCommand}/></div>
      <div><p className="text-sm font-semibold">Terminal 1 · Firebase Emulator Suite</p><CommandBlock label="Na raiz do repositório" command="firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage"/></div>
      <div><p className="text-sm font-semibold">Terminal 2 · aplicação em modo emulador</p><CommandBlock label="Na raiz do repositório" command="npm run dev -- --mode emulator"/></div>
    </div>

</DeveloperGuideCard>
    <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">Ao iniciar, abra o endereço local exibido no terminal (normalmente http://localhost:5173). Use somente contas/dados de teste nos emuladores. {ready ? "" : "Os comandos estão disponíveis para consulta, mas o clone privado depende da liberação real indicada acima."}</p>

    <details className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
      <summary className="cursor-pointer font-semibold">FAQ DEV · O que fazer se uma credencial for exposta?</summary>
      <div className="mt-3 space-y-4 text-xs leading-5 text-slate-700 dark:text-slate-300">
        <p><b>Fluxo recomendado:</b> identifique o tipo de credencial, revogue ou rotacione-a no serviço que a emitiu, substitua-a no ambiente local ou no Secret Manager, reimplante as Functions vinculadas e confirme que o valor antigo deixou de funcionar. Remover uma linha do arquivo ou do commit não invalida a credencial e não apaga cópias do histórico Git.</p>
        <p>Para treinar o procedimento, use uma credencial descartável com permissões mínimas e faça o exercício no emulador. Não publique valores reais em commits, PRs, capturas de tela ou mensagens.</p>

        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <p className="font-semibold">PAT do histórico GitHub · <code>GITHUB_CHANGELOG_TOKEN</code></p>
          <p className="mt-1">Revogue o token em GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens. Crie outro restrito ao repositório <code>lincomdistribuidora/comercio-cloud</code>, com Contents: read e Pull requests: read. No emulador, adicione-o a <code>functions/.env.local</code>; o código lê essa variável apenas quando <code>FUNCTIONS_EMULATOR=true</code>. Em produção, configure-o no Secret Manager e reimplante <code>updatesHistory</code>.</p>
          <CommandBlock label="Em functions/.env.local · somente no computador local" command="GITHUB_CHANGELOG_TOKEN=SEU_PAT_DO_HISTORICO"/>
        </div>

        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <p className="font-semibold">OAuth GitHub · Client ID e Client Secret</p>
          <p className="mt-1">O Client ID e o Client Secret vêm do OAuth App em <a className="underline" href="https://github.com/settings/developers" target="_blank" rel="noreferrer">GitHub Developer Settings</a>. Se o Client Secret vazar, gere outro nas configurações do app. O Client Secret não é um PAT: não use <code>GITHUB_CHANGELOG_TOKEN</code> nesse campo. Configure o app local em <code>functions/.secret.local</code>; configure produção no Firebase Secret Manager. O Client ID pode ser público, mas este projeto também o lê como secret.</p>
        </div>

        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <p className="font-semibold">Meta/Instagram · <code>META_APP_SECRET</code> e <code>INSTAGRAM_ENCRYPTION_KEY</code></p>
          <p className="mt-1">Gere um novo App Secret nas configurações do app Meta e atualize o secret local ou do Firebase. A chave de criptografia deve ser aleatória, em Base64, e decodificar para 32 bytes; nunca use um access token como chave. Se tokens do Instagram já estiverem criptografados com a chave antiga, planeje a migração antes de substituí-la. Sem migração, será necessário reconectar as contas.</p>
        </div>

        <div>
          <p className="font-semibold">Atualizar os secrets de produção</p>
          <p className="mt-1">Execute da raiz do projeto depois que a versão correspondente estiver na branch usada para deploy. A CLI solicita os valores sem colocá-los no código.</p>
          <CommandBlock label="GitHub · após publicar o código OAuth" command={"firebase functions:secrets:set GITHUB_CHANGELOG_TOKEN --project comercio-cloud\nfirebase functions:secrets:set GITHUB_DEVELOPER_OAUTH_CLIENT_ID --project comercio-cloud\nfirebase functions:secrets:set GITHUB_DEVELOPER_OAUTH_CLIENT_SECRET --project comercio-cloud\nfirebase deploy --only functions:orbita:updatesHistory,functions:orbita:githubDeveloperOAuthStart,functions:orbita:githubDeveloperOAuthCallback --project comercio-cloud"}/>
          <CommandBlock label="Meta · quando rotacionar secrets do Instagram" command={"firebase functions:secrets:set META_APP_SECRET --project comercio-cloud\nfirebase functions:secrets:set INSTAGRAM_ENCRYPTION_KEY --project comercio-cloud\nfirebase deploy --only functions:orbita:instagramStatus,functions:orbita:instagramStart,functions:orbita:instagramSelect,functions:orbita:instagramSync,functions:orbita:instagramPreferences,functions:orbita:instagramDisconnect,functions:orbita:instagramOAuth --project comercio-cloud"}/>
        </div>

        <p>Os arquivos <code>functions/.env.local</code> e <code>functions/.secret.local</code> são locais e devem permanecer ignorados pelo Git. Os valores em <code>functions/.env.local</code> são parâmetros de ambiente, não substituem os secrets. Depois de alterar um secret de produção, reimplante todas as Functions que o utilizam para que recebam a versão nova.</p>
      </div>
    </details>
  </section>;
}
