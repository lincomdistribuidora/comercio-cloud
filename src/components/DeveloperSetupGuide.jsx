import { createContext, useContext, useId, useState } from "react";
import { BookOpen, ChevronDown, ChevronRight, ClipboardCheck, Code2, Copy, Database, FileCode, GitBranch, GitPullRequest, HelpCircle, MessageSquare, Settings, Terminal, Wrench } from "lucide-react";
import { developerBranch, developerCommands, developerLocalCommands, developerKokoroCommands, developerFfmpegCommands, developerPrompt, formatDeveloperDate, TERMINALS, parseDeveloperQuality, qualityPrompt } from "../domain/developerGuide";

import { disclosureOpen, setDisclosureOpen, openGuideChapter } from "../domain/guideDisclosure";
import { EXTRA_DEVELOPER_FAQ } from "../domain/developerFaq";

const inputClass = "w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm dark:border-slate-600";
// A nested group keeps its own state; automatic collapse affects siblings only.
const GuideDisclosureContext = createContext(null);
const GuideScopeContext = createContext("root");
function useGuideDisclosure(defaultOpen=false) {
  const global=useContext(GuideDisclosureContext);
  const parent=useContext(GuideScopeContext);
  const id=useId();
  const [localOpen,setLocalOpen]=useState(defaultOpen);
  const open=global?disclosureOpen(global.state,parent,id,defaultOpen):localOpen;
  const setOpen=value=>global?global.setOpen(parent,id,value):setLocalOpen(value);
  return [open,setOpen,id];
}
export function CommandBlock({ command, label }) {
  const inGuide=useContext(GuideDisclosureContext)!==null;
  const [open,setOpen]=useGuideDisclosure(!inGuide);
  const id=useId();
  const [copyResult, setCopyResult] = useState(null);
  const status = copyResult?.command === command ? copyResult.status : "";
  const Icon=command.startsWith("Repositório ") ? MessageSquare : Terminal;
  async function copy() {
    try { await navigator.clipboard.writeText(command); setCopyResult({command,status:"Copiado"}); }
    catch {setOpen(true);setCopyResult({command,status:"Selecione e copie manualmente"});}
  }
  return <div className="mt-2 min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
    <div className="flex flex-wrap items-center gap-2 bg-slate-900 px-3 py-2.5">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-slate-100">
        {open?<ChevronDown size={16} className="shrink-0"/>:<ChevronRight size={16} className="shrink-0"/>}<Icon size={17} className="shrink-0 text-cyan-300"/><span className="min-w-0 break-words">{label}</span>
      </button>
      <button type="button" onClick={copy} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-cyan-800 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-950" aria-label={"Copiar: "+label}><Copy size={15}/>{status || "Copiar"}</button>
    </div>
    <div id={id} hidden={!open} className="border-t border-slate-800">
      <pre className="overflow-x-auto whitespace-pre-wrap break-words p-3 text-xs leading-5 text-slate-100"><code>{command}</code></pre>
    </div>
    {status&&<p role="status" className="sr-only">{status}</p>}
  </div>;
}
const chapterIcons = [BookOpen, MessageSquare, Terminal, Code2, ClipboardCheck, GitPullRequest, Database, HelpCircle];
const chapters = [
  ["access","Acesso e ferramentas","Aceite o convite e prepare as ferramentas."],
  ["ai","ChatGPT e GitHub","Conecte a conta e prepare a solicitação."],
  ["local","Iniciar e testar em modo desenvolvedor","Atualize o código e execute Firebase e Vite em dois terminais."],
  ["contribute","Implementação e correções","Trabalhe na branch pessoal, revise as alterações e prepare o commit."],
  ["quality","Validação e relatórios","Execute testes, importe o resultado e peça ajuda para corrigir falhas."],
  ["pr","Publicação e Pull Request","Envie sua branch após a validação e acompanhe a revisão."],
  ["firebase","Functions e produção","Acompanhe alterações e o inventário de deploy."],
  ["faq","FAQ e solução de problemas","Pesquise erros conhecidos e copie prompts de diagnóstico."],
];
function GuideChapter({ chapter, anchorId, expanded, onToggle, children }) {
  const id=useId();
  const index=chapters.findIndex(item=>item[0]===chapter);
  const [,title,description]=chapters[index];
  const Icon=chapterIcons[index];
  return <section id={anchorId} className="min-w-0 scroll-mt-24 overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700">
    <h4><button type="button" aria-expanded={expanded} aria-controls={id} onClick={onToggle} className={"flex w-full items-center gap-3 px-4 py-3 text-left "+(expanded?"bg-emerald-50 dark:bg-emerald-950/40":"bg-slate-50 dark:bg-slate-800/60")}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 font-bold text-white">{index+1}</span>
      <Icon size={22} className="shrink-0 text-emerald-700 dark:text-emerald-300"/><span className="min-w-0 flex-1"><span className="block text-base font-bold">{title}</span><span className="mt-0.5 block text-xs font-normal text-slate-600 dark:text-slate-300">{description}</span></span>
      {expanded?<ChevronDown size={19} className="shrink-0"/>:<ChevronRight size={19} className="shrink-0"/>}
    </button></h4>
    <div id={id} hidden={!expanded} className="min-w-0 space-y-4 p-3 text-sm leading-relaxed sm:p-4"><GuideScopeContext.Provider value={chapter}>{children}</GuideScopeContext.Provider></div>
  </section>;
}
const stepIcons = {"1.1":BookOpen,"1.2":Terminal,"2.1":GitBranch,"2.2":MessageSquare,"3.1":Terminal,"3.2":Settings,"3.3":Database,"3.4":Terminal,"3.5":Code2,"3.6":ClipboardCheck,"3.7":Settings,"3.8":FileCode,"4.1":Code2,"4.2":GitBranch,"5.1":ClipboardCheck,"5.2":MessageSquare,"5.3":FileCode,"5.4":ClipboardCheck,"6.1":GitBranch,"6.2":GitPullRequest,"7.1":Database};
function GuideStep({ number, title, children }) {
  const [open,setOpen,id]=useGuideDisclosure();
  const Icon=stepIcons[number]||Wrench;
  return <section className="min-w-0 overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700">
    <h5><button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)} className={"flex w-full items-center gap-2.5 px-3 py-3 text-left "+(open?"bg-emerald-50 dark:bg-emerald-950/40":"bg-slate-50 dark:bg-slate-800/70")}>
      <span className="shrink-0 rounded-md bg-emerald-700 px-2 py-1 text-xs font-bold tabular-nums text-white">{number}</span>
      <Icon size={19} className="shrink-0 text-emerald-700 dark:text-emerald-300"/>
      <span className="min-w-0 flex-1 text-sm font-bold sm:text-base">{title}</span>
      {open?<ChevronDown size={18} className="shrink-0"/>:<ChevronRight size={18} className="shrink-0"/>}
    </button></h5>
    <div id={id} hidden={!open} className="min-w-0 space-y-2 border-t border-slate-200 p-3 dark:border-slate-700"><GuideScopeContext.Provider value={id}>{children}</GuideScopeContext.Provider></div>
  </section>;
}
function GuideDisclosure({ title, children, icon="help", warning=false }) {
  const [open,setOpen,id]=useGuideDisclosure();
  const Icon=icon==="git"?GitBranch:icon==="settings"?Settings:HelpCircle;
  return <section className={"min-w-0 overflow-hidden rounded-xl border "+(warning?"border-amber-400":"border-slate-300 dark:border-slate-700")}>
    <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)} className="flex w-full items-center gap-2.5 bg-slate-50 px-3 py-3 text-left dark:bg-slate-800/70">
      <Icon size={18} className="shrink-0 text-emerald-700 dark:text-emerald-300"/><span className="min-w-0 flex-1 font-semibold">{title}</span>{open?<ChevronDown size={17} className="shrink-0"/>:<ChevronRight size={17} className="shrink-0"/>}
    </button>
    <div id={id} hidden={!open} className="min-w-0 space-y-2 border-t border-slate-200 p-3 dark:border-slate-700"><GuideScopeContext.Provider value={id}>{children}</GuideScopeContext.Provider></div>
  </section>;
}
const checks = ["Branch correta, atualizada e sem mudanças alheias", "npm ci nas duas pastas", "Internacionalização aprovada", "ESLint sem erros e sem avisos", "Testes frontend e Functions aprovados", "Verificação Functions e build aprovados", "Auditoria npm sem vulnerabilidades nos dois pacotes", "Sonar aprovado quando configurado; teste funcional no emulador", "Diff revisado, sem dados de clientes, tokens ou arquivos de ambiente"];
const faq = [
  ["ESLint: avisos, hooks ou imports", "Execute npm run lint:json -- --max-warnings 0 ou npm run quality:report. Abra temp/quality-reports/eslint.json; identifique arquivo, linha e regra.", "Analise o ESLint e corrija a causa de cada aviso/erro, sem desligar regras. Adicione testes quando necessário."],
  ["Vulnerabilidades npm", "Execute npm audit e npm audit --prefix functions. Investigue dependência direta/transitiva e a versão corrigida; não aplique atualização major automaticamente.", "Analise npm audit das duas pastas, encontre a menor atualização compatível, revise lockfiles e valide regressões. Não use --force."],
  ["Functions: Timeout after 10000", "Confirme Node 22, npm ci --prefix functions, npm --prefix functions run check. Encerre os emuladores com Ctrl+C, revise o log e a inicialização. Use o comando de diagnóstico abaixo se necessário.", "Investigue Cannot determine backend specification e o timeout de inicialização. Evite I/O pesado no escopo global e valide o emulador."],
  ["Portas ocupadas", "Feche o próprio emulador com Ctrl+C. Identifique quem usa 4000, 5001, 8080, 9099 ou 9199 antes de encerrar qualquer processo. Windows: Get-NetTCPConnection no PowerShell ou netstat -ano no CMD; Linux/macOS: lsof -i :8080.", "Investigue conflito de porta; não finalize processos de terceiros nem altere portas sem atualizar a configuração."],
  ["GitHub: acesso, branch ou PR bloqueada", "Aceite o convite, confirme gh auth status e a conta conectada. A branch pessoal é a única área autorizada. Se o último push exigir revisão independente, peça outro revisor; não desative a proteção por conta própria.", "Diagnostique permissão ou conflito de PR mantendo a branch pessoal e as proteções do repositório."],
  ["Function não atualizada em produção", "O código no GitHub não comprova deploy. Informe o commit, projeto, região e Function afetada ao administrador. Veja o inventário de produção; desconhecido não significa atualizado.", "Identifique endpoints e dependências afetadas, compare commits e proponha somente as Functions necessárias; não publique em produção."],
  ["Segredo exposto", "Revogue ou rotacione no fornecedor imediatamente. Não cole o valor no chat. Avise a administração; remova do histórico com coordenação e reimplante funções dependentes quando autorizado. Chaves de criptografia exigem migração.", "Ajude a planejar rotação de credenciais sem pedir valores reais e sem tocar em produção."],
];
function loadSettings(key) { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; } }
export function DeveloperSetupGuide({ profile, uid }) {
  const key = "orbita-developer-documentation:" + uid + ":" + profile?.githubUsername;
  const [settings, setSettings] = useState(()=>loadSettings(key));
  const guideId = useId();
  const [expanded, setExpanded] = useState(["local"]);
  const [disclosure, setDisclosure] = useState({open:null,groups:{}});
  const autoCollapse = settings.autoCollapse !== false;
  const toggleAll = open => {setExpanded(open?chapters.map(([id])=>id):[]);setDisclosure({open,groups:{}});};
  const setNestedOpen = (parent,id,open) => setDisclosure(current=>setDisclosureOpen(current,parent,id,open,autoCollapse));
  const [localMode, setLocalMode] = useState(()=>settings.localMode || (import.meta.env.MODE==="emulator"?"simulation":"assigned"));
  const simulation = localMode==="simulation";
  const openChapter = chapter => {setExpanded(current=>openGuideChapter(current,chapter,autoCollapse));document.getElementById(guideId+"-"+chapter)?.scrollIntoView({block:"start"});};
  const toggleChapter = chapter => setExpanded(current=>openGuideChapter(current,chapter,autoCollapse,true));
  const [request, setRequest] = useState("Implemente ou corrija o módulo: [descreva a tarefa e os critérios de aceite].");
  const [storageStatus, setStorageStatus] = useState("");
  const [localQuality,setLocalQuality]=useState(null);
  const [qualityError,setQualityError]=useState("");
  const [faqSearch,setFaqSearch]=useState("");
  async function importQuality(event) {
    const file=event.target.files?.[0];event.target.value="";
    if(!file)return;
    try {
      if(file.size>100000)throw new Error("Selecione o summary.json do relatório de qualidade.");
      const data=JSON.parse(await file.text());
      setLocalQuality(parseDeveloperQuality(data,branch,localMode));
      setQualityError("");
    } catch(error){setQualityError(error.message);setLocalQuality(null);}
  }
  const terminal = TERMINALS.some(item=>item.id===settings.terminal) ? settings.terminal : "powershell";
  const directory = settings.directory || "";
  const branch = developerBranch(profile?.branchName);
  const update = changes => {
    const next = {...settings,...changes};
    setSettings(next);
    try {localStorage.setItem(key,JSON.stringify(next));setStorageStatus("");} catch {setStorageStatus("Não foi possível salvar; configuração válida nesta sessão.");}
  };
  let commands, localCommands, kokoroCommands, ffmpegCommands, commandError;
  try {localCommands=developerLocalCommands(terminal,directory);kokoroCommands=developerKokoroCommands(terminal,directory);ffmpegCommands=developerFfmpegCommands(terminal,directory);} catch (error) {commandError=error.message;}
  if(localCommands) {
    try {commands=developerCommands(terminal,directory,branch,localMode);} catch (error) {commandError=error.message;}
  }
  const checkKey = simulation ? "simulationChecks" : "checks";
  const checked = settings[checkKey] || {};
  const selectMode = mode => {setLocalMode(mode);update({localMode:mode});setLocalQuality(null);setQualityError("");};
  const filteredFaq = [...faq,...EXTRA_DEVELOPER_FAQ].filter(item=>item.slice(0,3).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().includes(faqSearch.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()));
  const install = terminal === "powershell" || terminal === "cmd" || terminal === "gitbash"
    ? "winget install --id OpenJS.NodeJS.22 -e\nwinget install --id Git.Git -e\nwinget install --id EclipseAdoptium.Temurin.21.JDK -e\nwinget install --id GitHub.cli -e"
    : terminal === "mac" ? "brew install node@22 git gh\nbrew install --cask temurin@21\nexport PATH=\"$(brew --prefix node@22)/bin:$PATH\"" : "sudo apt update\nsudo apt install -y git curl openjdk-21-jdk\n# Instale Node 22 e gh pelos guias oficiais abaixo.";
  return <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
    <h3 className="text-xl font-semibold">Documentação do desenvolvedor Órbita</h3>
    <p className="mt-1 text-sm">Branch atribuída: <code>{branch || "Aguardando atribuição"}</code> · Acesso GitHub: {profile?.githubAccessStatus || "não confirmado"}.</p>
    {profile?.githubAccessStatus !== "granted" && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Aceite o convite e confirme a liberação com a administração. Uma aprovação simulada no emulador não cria acesso real.</p>}
    {profile?.githubAccessStatus === "invited" && profile.githubInvitationUrl && <a className="underline text-cyan-700 dark:text-cyan-300" href={profile.githubInvitationUrl} target="_blank" rel="noreferrer">Abrir convite GitHub</a>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Sistema e terminal<select className={inputClass} value={terminal} onChange={e=>update({terminal:e.target.value})}>{TERMINALS.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label className="text-sm">Pasta local do repositório<input className={inputClass} value={directory} onChange={e=>update({directory:e.target.value})} placeholder={terminal==="mac"||terminal==="linux"?"/home/usuario/comercio-cloud":"C:/Projetos/comercio-cloud"}/></label>
    </div>
    <p className="mt-1 text-xs text-slate-500">Preferências salvas neste navegador por conta DEV. Informe o caminho completo, sem aspas externas. {storageStatus}</p>
    <fieldset className="mt-4 grid gap-2 sm:grid-cols-2"><legend className="mb-2 font-semibold">Modo de trabalho · todos os capítulos</legend>
      <label className={"cursor-pointer rounded-xl border p-3 "+(!simulation?"border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40":"border-slate-300 dark:border-slate-700")}><input type="radio" name={key+"-local-mode"} checked={!simulation} onChange={()=>selectMode("assigned")}/> <b>Contribuição real</b><p className="mt-1 text-xs">Exige branch remota provisionada e acesso GitHub autorizado.</p></label>
      <label className={"cursor-pointer rounded-xl border p-3 "+(simulation?"border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40":"border-slate-300 dark:border-slate-700")}><input type="radio" name={key+"-local-mode"} checked={simulation} onChange={()=>selectMode("simulation")}/> <b>Simulação local (sem branch remota)</b><p className="mt-1 text-xs">Seleciona ou cria somente a branch local {branch||"após atribuição simulada"}, a partir de dev local. Sem fetch, pull, push ou PR da branch simulada.</p></label>
    </fieldset>
    {simulation&&<p role="status" className="mt-2 rounded-lg border border-amber-400 p-3 text-sm text-amber-800 dark:text-amber-200">Modo simulação: aceite fictício não cria acesso no GitHub. Relatórios e checklist ficam separados dos reais; não comprovam contribuição nem autorizam publicação. Antes do aceite, é possível iniciar o emulador no checkout atual. Depois, use a branch local atribuída.</p>}
    {commandError && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">{commandError}</p>}
    <div className="mt-4 rounded-xl border border-slate-300 p-3 text-sm dark:border-slate-700">
      <p className="font-semibold">Roteiro de trabalho</p>
      <p className="mt-1">Siga os cards numerados em ordem no primeiro acesso. No dia a dia, abra apenas a etapa que precisa.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white" onClick={()=>openChapter("local")}>Iniciar modo desenvolvedor</button>
        <button type="button" className="rounded-lg border px-3 py-2" onClick={()=>openChapter("quality")}>Gerar relatório</button>
        <button type="button" className="rounded-lg border px-3 py-2" onClick={()=>openChapter("faq")}>Resolver erro</button>
      </div>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-slate-500">{expanded.length} de {chapters.length} capítulos abertos</span>
      <div className="flex flex-wrap items-center gap-3"><button type="button" role="switch" aria-checked={autoCollapse} onClick={()=>update({autoCollapse:!autoCollapse})} className="inline-flex items-center gap-2 rounded-lg px-1 py-1 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"><span aria-hidden="true" className={"relative h-6 w-11 shrink-0 rounded-full transition-colors "+(autoCollapse?"bg-emerald-600":"bg-slate-400 dark:bg-slate-600")}><span className={"absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform "+(autoCollapse?"translate-x-5":"translate-x-0")}/></span>Recolher automaticamente</button><button type="button" className="underline" onClick={()=>toggleAll(true)}>Expandir todos</button><button type="button" className="underline" onClick={()=>toggleAll(false)}>Recolher todos</button></div>
    </div>
    <p className="mt-1 text-xs text-slate-500">Ao abrir um card, recolhe os irmãos do mesmo nível. Desative para manter vários abertos; a opção não fecha os cards atuais.</p>
    <GuideDisclosureContext.Provider value={{state:disclosure,setOpen:setNestedOpen}}><div className="mt-3 min-w-0 space-y-3">
      <GuideChapter chapter="access" anchorId={guideId+"-access"} expanded={expanded.includes("access")} onToggle={()=>toggleChapter("access")}>
        <GuideStep number="1.1" title="Aceitar acesso e instalar ferramentas"><p>{simulation?"Na simulação, utilize um checkout local já disponível. Não é necessário aceitar convite ou conectar GitHub para simular. ":""}O administrador aprova seu perfil no Órbita, provisiona a branch e envia o convite. Aceite no GitHub com a conta vinculada. Instale Node.js 22, Git, JDK 21 e GitHub CLI. Não compartilhe sua sessão ou credenciais.</p><CommandBlock label={terminal==="gitbash"?"Instalação inicial · execute no PowerShell": "Instalar ferramentas"} command={install}/><p>Reabra o terminal após instalar. No macOS, instale Homebrew primeiro e configure o PATH no arquivo de perfil do shell para persistir. No Linux, os comandos apt são para Ubuntu/Debian; outras distribuições devem usar seu gerenciador.</p><p><a className="underline" href="https://nodejs.org/en/download" target="_blank" rel="noreferrer">Node 22</a> · <a className="underline" href="https://git-scm.com/downloads" target="_blank" rel="noreferrer">Git</a> · <a className="underline" href="https://cli.github.com/" target="_blank" rel="noreferrer">GitHub CLI</a> · <a className="underline" href="https://adoptium.net/" target="_blank" rel="noreferrer">Java</a> · <a className="underline" href="https://brew.sh/" target="_blank" rel="noreferrer">Homebrew</a></p></GuideStep><GuideStep number="1.2" title="Instalar Firebase CLI e clonar"><CommandBlock label="Após instalar Node 22" command="npm install --global firebase-tools"/>{commands?.clone&&<CommandBlock label="Autenticar e clonar na pasta configurada (nova ou vazia)" command={commands.clone}/>}</GuideStep>
      </GuideChapter>
      <GuideChapter chapter="ai" anchorId={guideId+"-ai"} expanded={expanded.includes("ai")} onToggle={()=>toggleChapter("ai")}>
        <GuideStep number="2.1" title="Conectar sua própria conta (opcional)">{simulation?<p>Não conecte o GitHub para simular. Use os prompts para orientar alterações locais e analisar relatórios fictícios.</p>:<><ol className="list-decimal pl-5 space-y-2"><li>Entre no ChatGPT com sua conta. Abra Configurações → Plugins (ou Apps/Conectores, conforme a interface) e procure GitHub.</li><li>Conecte, autorize a instalação no GitHub e selecione apenas comercio-cloud. Confirme que é a conta que recebeu o convite.</li><li>Na conversa de desenvolvimento ou Codex, escolha o repositório e sua branch individual. A conexão de leitura não garante escrita; confirme as permissões e o ambiente antes de pedir publicação.</li><li>Se não puder gravar na branch, trabalhe localmente com Git ou solicite o patch. Nunca entregue PAT administrativo, secrets, código privado de terceiros ou dados dos clientes à IA.</li></ol><a className="underline" href="https://help.openai.com/pt-br/articles/11145903-connecting-github-to-chatgpt" target="_blank" rel="noreferrer">Guia oficial de conexão GitHub</a></>}</GuideStep><GuideStep number="2.2" title="Preparar pedido de desenvolvimento"><label className="block">Solicitação de desenvolvimento<textarea rows={4} value={request} onChange={e=>setRequest(e.target.value)} className={inputClass}/></label><CommandBlock label="Prompt personalizado para copiar no ChatGPT" command={developerPrompt(branch,request,localMode)}/><a className="underline" href="https://chatgpt.com/" target="_blank" rel="noreferrer">Abrir ChatGPT e colar o prompt</a><p>Inclua o resultado esperado, o perfil de usuário, exemplos fictícios e como reproduzir. Peça que a IA informe commit, arquivos e testes reais; não aceite uma afirmação de sucesso sem evidência.</p></GuideStep>
      </GuideChapter>
      <GuideChapter chapter="local" anchorId={guideId+"-local"} expanded={expanded.includes("local")} onToggle={()=>toggleChapter("local")}>
          <GuideStep number="3.1" title="Preparar e instalar dependências"><p>Encerre os servidores anteriores com Ctrl+C. Preserve alterações locais antes de mudar de branch. Copie o bloco completo, cole no terminal escolhido e aguarde terminar.</p>{commands?<CommandBlock label={(simulation?"Selecionar/criar localmente ":"Atualizar ")+branch+" e instalar dependências"} command={commands.update}/>:simulation&&localCommands?<CommandBlock label="Instalar no checkout atual (antes do aceite simulado)" command={localCommands.localInstall}/>:<p>Informe o diretório e aguarde a branch atribuída pela administração.</p>}<GuideDisclosure title="npm ci bloqueado: EPERM / EBUSY / esbuild.exe" warning><p>Feche Vite e os emuladores com Ctrl+C nos terminais em que foram iniciados. Identifique os processos esbuild restantes e seus caminhos; encerre somente o processo do seu projeto, se reconhecido, pelo Gerenciador de Tarefas ou pelo terminal original. Se persistir, reinicie o Windows e tente novamente. Não use administrador, não desative antivírus, não apague lockfiles nem finalize todos os processos Node. Depois, repita o bloco completo.</p>{localCommands&&<CommandBlock label="Identificar processos esbuild (somente leitura)" command={localCommands.dependencyDiagnostics}/>}</GuideDisclosure></GuideStep>
          <GuideStep number="3.2" title="Configurar arquivos do ambiente local"><p>Execute uma vez na configuração inicial; arquivos existentes não são sobrescritos. Revise também functions/.env.local e functions/.secret.local: não reutilize credenciais de produção nem execute integrações externas com contas reais.</p>{localCommands&&<CommandBlock label="Preparar configuração do emulador" command={localCommands.env}/>}</GuideStep>
          <GuideStep number="3.3" title="Terminal 1 — iniciar Firebase Emulator"><p>Abra um terminal, copie o bloco abaixo e mantenha-o aberto. Aguarde All emulators ready e confira se as Functions carregaram sem falhas de descoberta.</p>{localCommands&&<CommandBlock label="Iniciar Auth, Firestore, Functions e Storage locais" command={localCommands.emulator}/>}<a className="underline" href="http://127.0.0.1:4000/" target="_blank" rel="noreferrer">Abrir painel local dos emuladores</a></GuideStep>
          <GuideStep number="3.4" title="Terminal 2 — iniciar o Órbita em modo desenvolvedor"><p>Abra outro terminal, sem fechar o primeiro. O Vite será iniciado com o projeto demo-orbita-local e o adaptador de emulação explícitos.</p>{localCommands&&<CommandBlock label="Iniciar Vite (npm run dev -- --mode emulator)" command={localCommands.app}/>}</GuideStep>
          <GuideStep number="3.5" title="Abrir a aplicação e testar"><p>Abra o endereço informado pelo Vite (normalmente localhost:5173). Confira o modo emulador antes de entrar, use contas e dados fictícios e reproduza o fluxo desejado. Se a porta mudar, use o endereço mostrado no terminal.</p><div className="flex flex-wrap gap-3"><a className="underline" href="http://localhost:5173/" target="_blank" rel="noreferrer">Abrir Órbita local</a><a className="underline" href="http://localhost:5173/#/parceiros/portal" target="_blank" rel="noreferrer">Abrir portal de sócios local</a></div><p>Para testar o aceite de DEV por emulação, vincule uma conta de teste e aprove a solicitação pelo perfil administrador local. Não use clientes reais nem espere uma branch ou convite real no GitHub.</p></GuideStep>
          <GuideStep number="3.6" title="Conferir versões e encerrar"><p>Em um terceiro terminal, confira branch, commit e ferramentas instaladas. Ao concluir, pressione Ctrl+C em cada servidor. Se houver erro, consulte o FAQ.</p>{localCommands&&<CommandBlock label="Versões e commit do checkout em uso" command={localCommands.versions}/>}<button type="button" className="underline" onClick={()=>openChapter("faq")}>Consultar FAQ</button></GuideStep>
          <GuideStep number="3.7" title="Opcional — Estúdio do Órbit e vozes Kokoro-82M">
            <p className="font-semibold">Python e pip não são requisitos gerais do Órbita.</p>
            <p>Quem desenvolve produtos, vendas, financeiro, outros módulos ou usa apenas as vozes Windows existentes pode pular esta etapa. Somente quem deseja testar a geração de voz local Kokoro precisa preparar o motor na própria máquina. npm ci, Vite, Firebase Emulator e o CI não instalam Python nem baixam pesos do Kokoro.</p>
            <p>A integração usa Kokoro 0.9.4 via Python 3.12, em ambiente isolado (venv). O pip normalmente é fornecido pelo Python/venv; não instale pip globalmente à parte. Existe uma alternativa JavaScript, mas ainda não foi validada no Órbita para pronúncia pt-BR, prévia e exportação.</p>
            <GuideDisclosure title="1 — Pré-requisitos de Python e pronúncia" icon="settings">
              <p>Instale Python 3.12 pelo <a className="underline" href="https://www.python.org/downloads/" target="_blank" rel="noreferrer">site oficial</a> ou pelo gerenciador do seu sistema. Se já estiver instalado, apenas confira a versão.</p>
              {["powershell","cmd","gitbash"].includes(terminal)?<><CommandBlock label="Instalar Python 3.12 no Windows (se ausente)" command="winget install --id Python.Python.3.12 -e"/><p>Reabra o terminal após instalar. Se o preparo indicar falta da biblioteca eSpeak NG, use o instalador Windows x64 das <a className="underline" href="https://github.com/espeak-ng/espeak-ng/releases" target="_blank" rel="noreferrer">versões oficiais</a>.</p></>:terminal==="mac"?<><CommandBlock label="Instalar Python 3.12 e eSpeak NG via Homebrew (se ausentes)" command="brew install python@3.12 espeak-ng"/><p>Reabra o terminal e confirme python3.12 no PATH. Se não usa Homebrew, siga a instalação oficial do Python e do eSpeak NG.</p></>:<><p>No Linux, instale Python 3.12 com suporte a venv pelo gerenciador da sua distribuição. Em Ubuntu/Debian onde os pacotes 3.12 estiverem disponíveis:</p><CommandBlock label="Instalar pré-requisitos Ubuntu/Debian (se disponíveis)" command="sudo apt update && sudo apt install python3.12 python3.12-venv espeak-ng"/><p>Se a distribuição não oferecer Python 3.12, utilize uma instalação compatível pelo guia oficial; não substitua o Python do sistema.</p></>}
              {kokoroCommands&&<CommandBlock label="Conferir Python 3.12" command={kokoroCommands.pythonCheck}/>}
            </GuideDisclosure>
            <GuideDisclosure title="2 — Preparar Kokoro uma vez por máquina e clone" icon="settings">
              <p>Com o checkout desejado já atualizado pelo capítulo 3, copie o bloco inteiro. O primeiro preparo baixa bibliotecas e pesos públicos (internet e espaço em disco são necessários). Todos os arquivos ficam em .orbita-local/ ignorada pelo Git; não envie essa pasta para o GitHub. O preparo valida Alex, Santa e Dora antes de marcar o motor como disponível.</p>
              {kokoroCommands?<CommandBlock label="Criar venv, instalar dependências e preparar as três vozes" command={kokoroCommands.setup}/>:<p>Informe a pasta local do repositório para copiar os comandos.</p>}
              <p>Depois do preparo, a síntese roda em CPU local, offline. Só repita a instalação se faltar o ambiente ou houver mudança de dependências; reinstalar npm não remove a venv. Não instale Python no Render ou Firebase para este recurso.</p>
            </GuideDisclosure>
            <GuideDisclosure title="3 — Testar no Estúdio e conferir WAV" icon="settings">
              <p>Com o Firebase Emulator e o Vite iniciados, entre como administrador da plataforma, abra Estúdio do Órbit → Direção de voz → Atualizar vozes locais. Escolha Kokoro Alex, Santa ou Dora para cada personagem, ou mantenha a voz Windows. Teste a prévia e a exportação de uma cena sem áudio personalizado. Velocidade e volume são ajustáveis; o tom não é suportado no Kokoro.</p>
              {kokoroCommands&&<CommandBlock label="Executar testes de integração Kokoro" command={kokoroCommands.test}/>}
              <p>O teste de WAV real é ignorado sem modelo preparado. Confira se ele efetivamente passou e escute a narração: qualidade CI não certifica a pronúncia nem a exportação no seu computador. Se a voz não aparecer, consulte o FAQ.</p>
            </GuideDisclosure>
            <a className="underline text-cyan-700 dark:text-cyan-300" href="https://github.com/lincomdistribuidora/comercio-cloud/blob/dev/docs/ESTUDIO_KOKORO.md" target="_blank" rel="noreferrer">Manual técnico do Kokoro no GitHub</a>
          </GuideStep>
          <GuideStep number="3.8" title="Opcional — FFmpeg e exportação MP4">
            <p className="font-semibold">Somente para exportar ou testar MP4 no Estúdio do Órbit.</p>
            <p>FFmpeg e FFprobe são ferramentas gratuitas locais, independentes de Python, Kokoro e npm. O Estúdio grava WebM e finaliza MP4 (H.264, yuv420p, AAC quando houver narração), adequado para compartilhar em aplicativos como WhatsApp. Não é necessário instalar em outras máquinas, no Firebase ou no Render. Sem FFmpeg, WebM continua disponível.</p>
            <GuideDisclosure title="1 — Instalar FFmpeg e FFprobe" icon="settings">
              <p>{"powershell"===terminal||"cmd"===terminal||"gitbash"===terminal?"No Windows, use Winget. Se indisponível, instale um build Windows indicado no site oficial e adicione sua pasta bin ao PATH.":terminal==="mac"?"No macOS, use Homebrew se instalado; confira se o executável está no PATH.":"No Ubuntu/Debian, use apt; em outras distribuições, utilize o gerenciador correspondente."} Consulte o <a className="underline" href="https://ffmpeg.org/download.html" target="_blank" rel="noreferrer">site oficial do FFmpeg</a>.</p>
              {ffmpegCommands&&<CommandBlock label="Instalar FFmpeg (uma vez por máquina)" command={ffmpegCommands.install}/>}
              <p>Salve o roteiro e encerre o Vite antes de reiniciá-lo. No Windows, feche e reabra o terminal após instalar para carregar o novo PATH.</p>
              {ffmpegCommands&&<CommandBlock label="Verificar FFmpeg, FFprobe, H.264 e AAC" command={ffmpegCommands.verify}/>}
            </GuideDisclosure>
            <GuideDisclosure title="2 — Exportar e validar o MP4" icon="settings">
              <p>Inicie os emuladores e o Vite conforme os passos 3.3 e 3.4. No Estúdio do Órbit → Exportação do filme, clique em Verificar FFmpeg e selecione MP4 · H.264/AAC. Exporte primeiro uma cena com narração, abra o arquivo e confira som e imagem. Depois teste o envio pelo WhatsApp; duração e tamanho também podem limitar o envio.</p>
              {ffmpegCommands&&<CommandBlock label="Testar conversão real WebM → MP4" command={ffmpegCommands.test}/>}
              <p>O teste real é ignorado sem FFmpeg ou FFprobe; não confunda ignorado com aprovado. O teste converte e decodifica uma amostra sintética e não envia nada ao WhatsApp.</p>
            </GuideDisclosure>
            <a className="underline text-cyan-700 dark:text-cyan-300" href="https://github.com/lincomdistribuidora/comercio-cloud/blob/dev/docs/estudio-orbit.md" target="_blank" rel="noreferrer">Manual técnico de exportação do Estúdio</a>
          </GuideStep>
          <GuideDisclosure title="OAuth GitHub local e arquivos de ambiente" icon="settings"><p className="mt-2">Para testar OAuth real, crie um OAuth App de teste em <a className="underline" href="https://github.com/settings/developers">GitHub Developer Settings</a>. Homepage: http://localhost:5173; callback: http://localhost:5001/demo-orbita-local/southamerica-east1/githubDeveloperOAuthCallback. Configure GITHUB_DEVELOPER_OAUTH_CLIENT_ID e GITHUB_DEVELOPER_OAUTH_CLIENT_SECRET em functions/.secret.local. Para simular, use Vincular conta de teste. Nunca envie .env, .secret.local ou valores VITE_* secretos ao Git.</p></GuideDisclosure>
      </GuideChapter>
      <GuideChapter chapter="contribute" anchorId={guideId+"-contribute"} expanded={expanded.includes("contribute")} onToggle={()=>toggleChapter("contribute")}>
        <GuideStep number="4.1" title="Definir e desenvolver a tarefa"><p>Defina objetivo, segmento, permissões, critérios de aceite e fluxo de teste. Investigue a arquitetura existente; preserve autorização no backend, isolamento dos tenants, localização, modo responsivo e offline quando aplicável. Faça alterações pequenas, teste e revise o diff. Em contribuição real, se a IA já publicou na sua branch, atualize pelo capítulo 3. Em simulação, trabalhe apenas localmente, sem publicar. Se você editou localmente, use git add apenas nos arquivos pretendidos e git commit -m "fix: descrição" (ou feat: para funcionalidade). Evite adicionar toda a pasta sem revisar.</p></GuideStep><GuideStep number="4.2" title="Revisar alterações e integrar dev quando necessário"><p>Os comandos de revisão e comparação exigem a branch pessoal {branch||"atribuída"} ativa; se estiver em outra, pare e use o capítulo 3 para atualizar com segurança. A comparação usa os commits dessa branch contra {simulation?"dev local":"origin/dev"} e lista separadamente alterações locais de backend.</p>{commands&&<><CommandBlock label="Revisar alterações antes de criar commits" command={commands.review}/><GuideDisclosure title="Minha branch está atrás de dev: integrar apenas quando necessário e com árvore limpa" icon="git"><p>{simulation?"Atualize dev local separadamente quando desejar testar uma nova versão. Este bloco só permite avançar por fast-forward; se divergir, preserve seus commits e peça orientação.":"Salve seu trabalho antes da integração; não use force push. Se houver conflito, pare, revise ou cancele com git merge --abort."}</p><CommandBlock label="Integrar dev na branch pessoal" command={commands.syncDev}/></GuideDisclosure><CommandBlock label={"Comparar "+branch+" com dev e identificar mudanças de backend"} command={commands.changes}/></>}</GuideStep>
      </GuideChapter>
      <GuideChapter chapter="quality" anchorId={guideId+"-quality"} expanded={expanded.includes("quality")} onToggle={()=>toggleChapter("quality")}>
        <GuideStep number="5.1" title="Gerar relatório da branch correta"><p>Execute os relatórios locais. O histórico automático na página mostra a branch dev integrada, não certifica sua branch pessoal. O checklist é autodeclarado; não substitui o workflow do GitHub.</p><div className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><p className="font-semibold">Os testes serão executados na sua branch: {branch || "aguardando atribuição"}</p><p className="mt-1">{simulation?"O comando seleciona ou cria a branch local atribuída a partir de dev local, sem buscar branch remota; reinstala dependências e gera relatório marcado como simulação.":"O comando troca para a branch atribuída, busca e atualiza essa branch, reinstala dependências e gera relatório real. dev integrada e main não validam sua contribuição."} Encerre Vite e emuladores antes de executar; o terminal permanecerá na branch pessoal.</p><p className="mt-1">Se houver alterações locais, conflito, branch inexistente ou erro de instalação, o comando para sem descartar arquivos. Se faltar quality:share, consulte o capítulo 4. Se a instalação falhar com EPERM/EBUSY, consulte a recuperação no capítulo 3 ou FAQ.</p></div>{commands&&<CommandBlock label={(simulation?"Selecionar/criar localmente ":"Trocar para e atualizar ")+branch+", testar e gerar ZIP"} command={commands.quality}/>}</GuideStep><GuideStep number="5.2" title="Conferir e compartilhar os resultados"><ol className="list-decimal space-y-2 pl-5"><li>Antes de rodar, revise e preserve suas alterações na branch de origem. O comando verifica a árvore limpa antes da troca e confirma o nome e commit da branch atribuída antes de testar. Não edite arquivos durante os testes.</li><li>Importe o summary.json abaixo para ver os resultados e sugestões do FAQ.</li><li>Na pasta temp/quality-reports, procure o ZIP orbita-qualidade-... com o horário mais recente, informado no terminal. Ele contém apenas os relatórios desta execução, inclusive falhas, sem arquivos de ambiente, banco ou recibos.</li><li>Abra o ZIP e revise logs e caminhos pessoais; remova dados sensíveis antes de anexar. Abra o ChatGPT, anexe o ZIP manualmente e cole o prompt a seguir. Não é enviado automaticamente pelo Órbita.</li><li>Corrija as falhas, crie um novo commit, gere outro relatório e {simulation?"repita os testes locais. Não abra PR.":"só então continue para a PR."}</li></ol><CommandBlock label="Prompt para análise do ZIP" command={qualityPrompt(branch,localMode)}/><a className="underline text-cyan-700 dark:text-cyan-300" href="https://chatgpt.com/" target="_blank" rel="noreferrer">Abrir ChatGPT para anexar o ZIP</a><p>Leia temp/quality-reports/summary.json e os relatórios individuais. A meta é zero erros e avisos ESLint, zero vulnerabilidades, testes e build aprovados. Sonar é condicional ao token/configuração; não invente cobertura. Corrija as falhas antes de concluir os testes; em contribuição real, antes da PR.</p></GuideStep><GuideStep number="5.3" title="Importar evidência local"><label className="block font-semibold">Importar resultado local (summary.json)<input type="file" accept=".json,application/json" className="mt-2 block text-sm" onChange={importQuality}/></label>{qualityError&&<div role="alert" className="rounded-lg border border-red-400 p-3 text-red-700 dark:text-red-300"><p className="font-semibold">Relatório não importado</p><p>{qualityError}</p>{commands&&<CommandBlock label={"Gerar novo relatório na branch "+branch} command={commands.quality}/>}<p className="mt-2 text-sm">Ao concluir os testes, selecione novamente temp/quality-reports/summary.json atualizado. Não edite manualmente a branch no JSON.</p></div>}{localQuality&&localQuality.simulation===simulation&&<div className="rounded-lg border p-3"><p className="font-semibold">{simulation?"Simulação — não autoriza PR":"Contribuição real"}</p><p>v{localQuality.version} · {localQuality.branch} · {localQuality.commit.slice(0,8)} · {formatDeveloperDate(localQuality.createdAt)}</p><p className={localQuality.passed?"text-emerald-700 dark:text-emerald-300":"text-amber-700 dark:text-amber-300"}>{localQuality.passed?"Etapas locais com resultado satisfatório (Sonar pode estar não executado); confira testes ignorados e gate Sonar.":localQuality.dirty?"Árvore local alterada: não comprova o commit. Gere novamente após commit.":!localQuality.confirmed?"Relatório antigo ou sem comprovação de árvore limpa. Gere novamente.":"Há falhas ou resultados ausentes; consulte o FAQ."}</p><p>ESLint: {localQuality.lint.errors??"—"} erros, {localQuality.lint.warnings??"—"} avisos</p><ul className="mt-2 space-y-1">{localQuality.results.map(result=><li key={result.name}>{result.name}: {result.skipped?"Não executado":result.exitCode===0?"Aprovado":result.exitCode===null?"Sem resultado":"Falhou"}</li>)}</ul><p className="mt-2 text-xs">Relatório carregado nesta sessão, sem enviar arquivos ao servidor. As falhas aparecem no FAQ. A importação não certifica o estado atual do GitHub.</p><button type="button" onClick={()=>openChapter("faq")} className="underline">Ver soluções para os resultados</button></div>}</GuideStep><GuideStep number="5.4" title={simulation?"Checklist de simulação local":"Checklist obrigatório antes da PR"}><p>{checks.filter((_,i)=>checked[i]).length}/{checks.length} conferidos</p><ul className="space-y-2">{checks.map((item,i)=><li key={item}><label className="flex items-start gap-2"><input type="checkbox" checked={!!checked[i]} onChange={e=>update({[checkKey]:{...checked,[i]:e.target.checked}})}/>{item}</label></li>)}</ul><button className="underline" type="button" onClick={()=>update({[checkKey]:{}})}>Limpar checklist para um novo commit</button></GuideStep>
      </GuideChapter>
      <GuideChapter chapter="pr" anchorId={guideId+"-pr"} expanded={expanded.includes("pr")} onToggle={()=>toggleChapter("pr")}>
        {simulation?<p className="rounded-lg border border-amber-400 p-3">Publicação indisponível em simulação. Para contribuir de verdade, solicite provisionamento, confirme o acesso GitHub, selecione Contribuição real e gere novos relatórios. Não publique a branch simulada.</p>:<><GuideStep number="6.1" title="Enviar alterações validadas"><p>Antes de publicar, conclua o capítulo Qualidade e revise o diff. O comando exige a branch atribuída ativa e a árvore limpa; não troca de branch durante o envio. Não publique se houver falhas.</p>{commands&&<CommandBlock label="Depois de revisar e criar seus commits · enviar somente sua branch" command={commands.push}/>}</GuideStep><GuideStep number="6.2" title="Abrir e acompanhar a Pull Request"><p>Estágio de revisão: abra uma PR da branch pessoal para <b>dev</b>; aguarde revisão. A administração integra, testa e abre PR de dev para main. Não faça merge de produção ou deploy.</p><p><b>Descrição da PR:</b> objetivo, mudanças realizadas, critérios de aceite, testes e resultados (incluindo ignorados), versão/commit, endpoints afetados, riscos e passos de validação manual. Revise a lista de arquivos na aba Files changed e acompanhe Actions. Se os checks falharem, corrija na mesma branch; não abra outra PR.</p><p><b>Após revisão:</b> a administração integra a contribuição em dev, valida novamente os relatórios integrados, abre <a className="underline" href="https://github.com/lincomdistribuidora/comercio-cloud/compare/main...dev?expand=1" target="_blank" rel="noreferrer">PR dev → main</a> com título SemVer e descrição consolidada, aguarda os checks e a aprovação exigida. O merge pode publicar o frontend no Render; Functions exigem inventário e deploy separado autorizado.</p>{branch&&<a className="underline text-cyan-700 dark:text-cyan-300" href={"https://github.com/lincomdistribuidora/comercio-cloud/compare/dev..."+branch+"?expand=1"} target="_blank" rel="noreferrer">Abrir comparação para dev</a>}</GuideStep></>}
      </GuideChapter>
      <GuideChapter chapter="firebase" anchorId={guideId+"-firebase"} expanded={expanded.includes("firebase")} onToggle={()=>toggleChapter("firebase")}>
        <GuideStep number="7.1" title="Identificar mudanças de backend"><p>Codebase orbita, runtime Node 22, região southamerica-east1. Compare a branch pessoal {branch||"atribuída"} com {simulation?"dev local":"origin/dev"} e informe os endpoints afetados. O comando exige a branch correta ativa e lista commits e alterações locais separadamente. Mudanças em dependências compartilhadas podem atingir vários endpoints. Teste o backend no emulador.</p>{commands&&<CommandBlock label={"Identificar arquivos de backend alterados em "+branch} command={commands.changes}/>}<p>Importação do inventário: administrador da plataforma → Desenvolvedores → Functions · GitHub e Firebase produção → Publicar temp/functions-inventory/report.json. Este arquivo é diferente do summary.json da qualidade; colaboradores apenas consultam o inventário publicado.</p><p>Somente a administração autorizada consulta e publica no projeto comercio-cloud. O painel de inventário registra o commit e versão Git, o horário/revisão do Firebase e recibos de deploy por Function. Sem recibo correspondente, não afirme que a versão está sincronizada. Segredos e regras Firebase exigem revisão/deploy separados.</p></GuideStep>
      </GuideChapter>
      <GuideChapter chapter="faq" anchorId={guideId+"-faq"} expanded={expanded.includes("faq")} onToggle={()=>toggleChapter("faq")}>
        <h4 className="font-semibold">Problemas frequentes e prompts de diagnóstico</h4><label className="block">Buscar erro ou palavra-chave<input className={inputClass} value={faqSearch} onChange={e=>setFaqSearch(e.target.value)} placeholder="Ex.: deploy, ESLint, lockfile, timeout, PR"/></label>{localQuality?.results.filter(item=>!item.skipped&&item.exitCode!==0).map(item=><GuideDisclosure key={item.name} title={"Relatório local: "+item.name+" falhou"} warning><p>Commit {localQuality.commit.slice(0,8)}. Abra os relatórios em temp/quality-reports; remova informações sensíveis antes de enviar à IA.</p><CommandBlock label="Diagnosticar falha detectada" command={developerPrompt(branch,"No commit "+localQuality.commit+", a etapa "+item.name+" retornou código "+item.exitCode+". Vou fornecer o trecho relevante do relatório local, sem segredos. Investigue e corrija a causa.",localMode)}/></GuideDisclosure>)}{filteredFaq.length===0&&<p>Nenhum erro conhecido corresponde à busca. Copie o prompt geral e informe o erro exato, sem segredos.</p>}{filteredFaq.map(([title,answer,prompt,topic])=><GuideDisclosure key={title} title={title}><p className="mt-2">{answer}</p>{title.startsWith("Functions:")&&localCommands&&<CommandBlock label="Aumentar timeout de descoberta (diagnóstico)" command={localCommands.timeout}/>}{topic==="ffmpeg"&&ffmpegCommands&&<><CommandBlock label="Verificar FFmpeg e codificadores" command={ffmpegCommands.verify}/><CommandBlock label="Testar conversão real" command={ffmpegCommands.test}/></>}{topic==="kokoro"&&kokoroCommands&&<><CommandBlock label="Conferir Python 3.12" command={kokoroCommands.pythonCheck}/><CommandBlock label="Preparar novamente se a venv já estiver instalada" command={kokoroCommands.prepare}/><CommandBlock label="Conferir síntese real" command={kokoroCommands.test}/></>}{topic==="install"&&localCommands&&<CommandBlock label="Identificar processos esbuild (somente leitura)" command={localCommands.dependencyDiagnostics}/>} {topic==="remote"&&commands&&<CommandBlock label={simulation?"Selecionar/criar branch local e testar":"Validar branch remota atribuída e testar"} command={commands.quality}/>} {topic==="firebase"&&commands&&<CommandBlock label="Diagnóstico Git somente leitura" command={commands.diagnosis}/>}<CommandBlock label="Pedir ajuda à IA" command={developerPrompt(branch,prompt,localMode)}/></GuideDisclosure>)}
      </GuideChapter>
    </div></GuideDisclosureContext.Provider>
  </section>;
}
