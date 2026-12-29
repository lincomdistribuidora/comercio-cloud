import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ClipboardCheck, Database, GitBranch, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { firebase } from "../infrastructure/firebase";
import { formatDeveloperDate } from "../domain/developerGuide";
import {
  INVENTORY_STATUS_LABELS, INVENTORY_REPORT_PATH, INVENTORY_RECEIPTS_PATH, INVENTORY_REVIEW_PROMPT,
  filterInventoryRows, inventorySummary, inventoryDeploymentCommand,
} from "../domain/functionsInventoryGuide.js";
import { CommandBlock } from "./DeveloperSetupGuide";

const statusClasses={
  current:"bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  pending:"bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  missing:"bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  unknown:"bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  "outside-main":"bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
};
function InventoryStep({ number, title, Icon, children, warning=false }) {
  return <details className={"rounded-xl border p-3 "+(warning?"border-amber-400 dark:border-amber-700":"border-slate-300 dark:border-slate-700")}>
    <summary className="cursor-pointer font-semibold"><span className="inline-flex items-center gap-2"><span className="rounded-md bg-emerald-700 px-2 py-1 text-xs text-white">{number}</span><Icon size={17} aria-hidden="true"/>{title}</span></summary>
    <div className="mt-3 min-w-0 space-y-2 text-sm">{children}</div>
  </details>;
}
export function FunctionsInventory({ admin=false }) {
  const [report,setReport]=useState(null);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(true);
  const [filter,setFilter]=useState("all");
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState("");
  const [confirmed,setConfirmed]=useState("");
  const refresh=useCallback(async()=>{
    try { const result=await httpsCallable(firebase.functions,"developerContributions")({action:"functionsInventory"});setReport(result.data?.report||null);setError(""); }
    catch(cause){setError(cause.message||"Não foi possível carregar o inventário.");}
    finally{setBusy(false);}
  },[]);
  useEffect(()=>{
    let active=true;
    httpsCallable(firebase.functions,"developerContributions")({action:"functionsInventory"})
      .then(result=>{if(active){setReport(result.data?.report||null);setError("");}})
      .catch(cause=>{if(active)setError(cause.message||"Não foi possível carregar o inventário.");})
      .finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[]);
  async function upload(event) {
    const file=event.target.files?.[0];event.target.value="";
    if(!file)return;
    setBusy(true);setNotice("");setError("");
    try {
      if(file.size>500000)throw new Error("Arquivo de inventário acima do limite.");
      const data=JSON.parse(await file.text());
      const result=await httpsCallable(firebase.functions,"developerContributions")({action:"saveFunctionsInventory",report:data});
      setReport(result.data.report);setConfirmed("");setNotice("Inventário publicado para os desenvolvedores ativos.");
    } catch(cause){setError(cause.message||"Não foi possível publicar.");}
    finally{setBusy(false);}
  }
  const rows=report?.rows||[];
  const totals=inventorySummary(rows);
  const candidates=rows.filter(row=>inventoryDeploymentCommand(row));
  const selectedRow=candidates.find(row=>row.name===selected);
  const approvalKey=selectedRow&&report ? [report.main.commit,report.generatedAt,selectedRow.name,selectedRow.status].join(":"):"";
  const matches=filterInventoryRows(rows,filter,search);
  const uploadInput=<label className="mt-3 block font-semibold">Importar e publicar {INVENTORY_REPORT_PATH}<input className="mt-2 block max-w-full text-sm" disabled={busy} type="file" accept=".json,application/json" onChange={upload}/></label>;
  const reviewPrompt=<><CommandBlock label="Copiar pedido de análise do inventário para a IA" command={INVENTORY_REVIEW_PROMPT}/><a className="underline text-cyan-700 dark:text-cyan-300" href="https://chatgpt.com/" target="_blank" rel="noreferrer">Abrir ChatGPT e anexar apenas o report.json</a></>;
  return <section id="functions-inventory" className="mt-5 min-w-0 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
    <div className="flex flex-wrap justify-between gap-2"><div><h3 className="text-lg font-semibold">Functions · GitHub e Firebase produção</h3><p className="text-sm text-slate-500">Inventário por Function, sem segredos; horário de Brasília. Snapshot publicado pela administração, não consulta em tempo real.</p></div><button type="button" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" disabled={busy} onClick={()=>{setBusy(true);setConfirmed("");void refresh();}}><RefreshCw size={16}/> Atualizar inventário</button></div>
    <div className="mt-3 space-y-2">
      <InventoryStep number="1" title="Preparar a consulta após a PR" Icon={GitBranch}>
        <p>Confirme que a PR dev → main foi aprovada e integrada. Verifique a versão do frontend no Render separadamente. A leitura do inventário não troca branch nem publica Functions.</p>
        {admin?<><p>Na máquina administrativa, abra o terminal na raiz do repositório. Se necessário, instale Google Cloud CLI e Firebase CLI. Autentique suas próprias contas autorizadas; não compartilhe tokens.</p><a className="underline" target="_blank" rel="noreferrer" href="https://cloud.google.com/sdk/docs/install">Instalar Google Cloud CLI</a><CommandBlock label="Conferir autorização e referências Git" command={"gcloud --version\ngcloud auth list\nfirebase --version\ngit status --short --branch\ngit fetch origin --prune"}/><CommandBlock label="Autenticar Google Cloud (se necessário)" command="gcloud auth login"/></>:<p>Colaboradores devem permanecer em suas branches. Para consultar diretamente, obtenha autorização de leitura e utilize o capítulo Functions e produção do manual abaixo. Em simulação, não acesse produção.</p>}
      </InventoryStep>
      <InventoryStep number="2" title="Gerar e importar o inventário" Icon={Database}>
        {admin?<><p>Este comando é somente leitura. Consulte o projeto comercio-cloud, região southamerica-east1, e compare a main/dev com recibos locais.</p><CommandBlock label="Inventário de produção · sem deploy" command={"git fetch origin --prune\nnpm run functions:inventory"}/>{uploadInput}</>:<p>Solicite o snapshot atualizado ao administrador se não tiver acesso de leitura. O arquivo publicado é report.json, não summary.json de qualidade.</p>}
        <p>Preserve {INVENTORY_RECEIPTS_PATH} na máquina administrativa e em backup seguro. O horário de publicação e o runtime não identificam, sozinhos, uma versão SemVer.</p>
      </InventoryStep>
      <InventoryStep number="3" title="Interpretar status, versão e evidências" Icon={ClipboardCheck}>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>current:</b> recibo válido para a revisão ativa e assinatura da main, mesmo que a versão publicada seja anterior.</li>
          <li><b>pending:</b> versão comprovada, mas assinatura diverge da main. Revise alterações diretas e dependências; index/bootstrap compartilhado pode sinalizar várias Functions conservadoramente.</li>
          <li><b>missing:</b> exportada em main, mas não retornada pelo inventário; confira região/projeto antes do deploy.</li>
          <li><b>unknown:</b> sem comprovação para a revisão atual. Investigue histórico e recibos; não publique somente para preencher a versão.</li>
          <li><b>outside-main:</b> fora da main; investigue, nunca exclua automaticamente.</li>
          <li><b>devChanged:</b> diferença detectada entre dev e main, não entre Firebase e main.</li>
        </ul>
        <p>ACTIVE significa que o Google Cloud indica a Function ativa; não comprova a versão nem que todos os fluxos funcionam. Não confunda contagem de recibos válidos com contagem de atualizadas.</p>
        {reviewPrompt}
      </InventoryStep>
      {admin&&<InventoryStep number="4" title="Revisar e publicar uma Function por vez" Icon={ShieldCheck} warning>
        <p>Somente após merge e autorização administrativa. Pare se houver mudanças locais, conflito, falha de comando ou divergência de hashes. Preserve trabalhos legítimos; não use reset/clean e não apague temp/ ou .emulator-data/.</p>
        <CommandBlock label="Conferir situação antes de trocar de branch" command={"git status --short --branch\ngit fetch origin --prune"}/>
        <CommandBlock label="Apenas com árvore limpa: atualizar main e confirmar hashes" command={"git switch main\ngit pull --ff-only origin main\ngit status --short --branch\ngit rev-parse HEAD\ngit rev-parse origin/main"}/>
        <p>Os dois hashes devem ser iguais e o status não deve mostrar arquivos alterados. Confira dependências, secrets e configuração de cada endpoint antes de publicar. O script valida a main e registra recibo somente após uma nova revisão ativa.</p>
        <CommandBlock label="Instalar dependências das Functions (se necessário)" command={"npm ci --prefix functions\ngit status --short --branch"}/>
        {report&&<div className="space-y-2 rounded-xl border border-amber-400 p-3">
          <label className="block font-semibold">Selecionar Function após revisar a necessidade
            <select className="mt-1 block w-full rounded-lg border bg-surface p-2" value={selectedRow?.name||""} onChange={e=>{setSelected(e.target.value);setConfirmed("");}}>
              <option value="">Selecionar…</option>{candidates.map(row=><option value={row.name} key={row.name}>{row.name} · {row.status}{row.verified?" · v"+row.deployedVersion:" · versão não comprovada"}</option>)}
            </select>
          </label>
          {!candidates.length&&<p>Nenhuma candidata do inventário para revisão de deploy.</p>}
          {selectedRow&&<>
            <p>Estado: <b>{selectedRow.status}</b> · Versão comprovada: <b>{selectedRow.verified?"v"+selectedRow.deployedVersion:"sem comprovação"}</b> · main: <b>v{report.main.version}</b></p>
            {selectedRow.status==="unknown"&&<p className="font-semibold text-amber-800 dark:text-amber-200">O deploy criaria uma nova referência comprovada; não recuperaria a versão histórica. Planeje a publicação e teste o fluxo correspondente.</p>}
            <label className="flex items-start gap-2"><input type="checkbox" checked={!!approvalKey&&confirmed===approvalKey} onChange={e=>setConfirmed(e.target.checked?approvalKey:"")}/> Conferi o inventário recente, o impacto desta Function, a main limpa e a autorização de produção.</label>
            {approvalKey&&confirmed===approvalKey&&<CommandBlock label={"Deploy granular · "+selectedRow.name} command={inventoryDeploymentCommand(selectedRow)}/>}
          </>}
        </div>}
      </InventoryStep>}
      <InventoryStep number={admin?"5":"4"} title="Revalidar o resultado e homologar" Icon={RefreshCw}>
        {admin?<><p>Após cada publicação, gere um novo inventário e confira a linha: current, versão/commit comprovados e revisão ativa. Interrompa a sequência se o deploy falhar ou não registrar recibo; não apague o anterior.</p><CommandBlock label="Gerar novo relatório depois do deploy" command="npm run functions:inventory"/><p>Importe o novo arquivo no passo 2. Repita apenas para as Functions revisadas. Para 100% de comprovação, todas as Functions da main devem estar current; unknown e missing precisam de tratamento, não de atualização fictícia.</p></>:<p>Solicite a nova fotografia depois do deploy. Confira current, versão, commit, data e revisão ativa; não declare concluído se pendente, ausente ou sem comprovação. Somente a administração realiza deploy.</p>}
        <p>Homologue os fluxos correspondentes primeiro no emulador; depois faça verificações controladas em produção com autorização. Regras, índices, Storage e secrets seguem revisão própria. O inventário não modifica esses recursos.</p>
      </InventoryStep>
    </div>
    {busy&&<p role="status" className="mt-2 text-sm">Carregando…</p>}{notice&&<p role="status" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}{error&&<p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    {!busy&&!report&&<p className="mt-3 text-sm">Nenhum inventário publicado. Não é possível confirmar as versões em produção.</p>}
    {report&&<>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {["dev","main"].map(key=><div key={key} className="rounded-lg border p-3 text-sm"><b>{key} · v{report[key].version}</b><p>{formatDeveloperDate(report[key].date)} · {report[key].commit.slice(0,8)}</p><a className="underline" href={"https://github.com/lincomdistribuidora/comercio-cloud/commit/"+report[key].commit} target="_blank" rel="noreferrer">Commit GitHub</a></div>)}
      </div>
      <p className="mt-3 text-sm">Consulta: {formatDeveloperDate(report.generatedAt)} · {report.project} · {report.region}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 text-sm">
        {[
          ["Total",totals.total],["Ativas (ACTIVE)",totals.active],["Recibos válidos",totals.verified],["Atualizadas (current)",totals.current,"current"],["Pendentes",totals.pending,"pending"],["Ausentes",totals.missing,"missing"],["Sem comprovação",totals.unknown,"unknown"],["Fora da main",totals.outsideMain,"outside-main"],
        ].map(([label,value,status])=><div className={"min-w-0 rounded-lg border p-3 "+(status?statusClasses[status]:"")} key={label}><p className="text-xs">{label}</p><b className="text-lg tabular-nums">{value}</b></div>)}
      </div>
      {totals.unknown>0&&<p className="mt-3 text-sm text-amber-700 dark:text-amber-300">Sem recibo correspondente à revisão atual, não há confirmação de versão. Faça a revisão destas Functions gradualmente, sem deploy em massa.</p>}
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm">Filtrar <select className="ml-2 rounded-lg border bg-surface p-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas</option><option value="pending">Pendentes / ausentes</option><option value="unknown">Sem comprovação</option><option value="dev">Alteradas na dev</option><option value="current">Atualizadas</option><option value="outside-main">Fora da main</option></select></label>
        <label className="min-w-0 flex-1 text-sm"><span className="inline-flex items-center gap-1"><Search size={14}/> Buscar Function</span><input type="search" className="block w-full rounded-lg border bg-surface p-2" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ex.: supportTickets"/></label>
        <span className="text-xs text-slate-500">{matches.length} de {rows.length} Functions</span>
      </div>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="p-2">Function</th><th className="p-2">Status / produção</th><th className="p-2">Firebase · atualização</th><th className="p-2">Versão / commit comprovado</th><th className="p-2">devChanged</th></tr></thead><tbody>
        {matches.map(row=><tr key={row.name} className="border-b border-slate-200 dark:border-slate-700"><td className="p-2 font-semibold">{row.name}</td><td className="p-2"><span className={"inline-block rounded-md px-2 py-1 "+statusClasses[row.status]}>{row.status} · {INVENTORY_STATUS_LABELS[row.status]}</span>{row.state&&<p>{row.state}</p>}</td><td className="p-2">{formatDeveloperDate(row.updatedAt)}<p>{row.runtime} {row.revision}</p></td><td className="p-2">{row.verified?<>v{row.deployedVersion} · <a className="underline" target="_blank" rel="noreferrer" href={"https://github.com/lincomdistribuidora/comercio-cloud/commit/"+row.deployedCommit}>{row.deployedCommit.slice(0,8)}</a></>:"Sem comprovação"}</td><td className="p-2">{row.devChanged?"true · Mudança candidata":"false · Sem diferença detectada"}</td></tr>)}
        {!matches.length&&<tr><td colSpan={5} className="p-3 text-center">Nenhuma Function com esses filtros.</td></tr>}
      </tbody></table></div>
    </>}
  </section>;
}
