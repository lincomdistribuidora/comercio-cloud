import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { formatDeveloperDate } from "../domain/developerGuide";
import { CommandBlock } from "./DeveloperSetupGuide";

const labels={current:"Atualizada (recibo)",pending:"Deploy pendente",missing:"Não localizada",unknown:"Versão sem comprovação", "outside-main":"Fora da main"};
export function FunctionsInventory({ admin=false }) {
  const [report,setReport]=useState(null);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(true);
  const [filter,setFilter]=useState("all");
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
      setReport(result.data.report);setNotice("Inventário publicado para os desenvolvedores ativos.");
    } catch(cause){setError(cause.message||"Não foi possível publicar.");}
    finally{setBusy(false);}
  }
  const rows=report?.rows||[];
  const pending=rows.filter(row=>["pending","missing"].includes(row.status));
  const unknown=rows.filter(row=>row.status==="unknown");
  return <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
    <div className="flex flex-wrap justify-between gap-2"><div><h3 className="text-lg font-semibold">Functions · GitHub e Firebase produção</h3><p className="text-sm text-slate-500">Inventário por Function, sem segredos; horário de Brasília. Snapshot publicado pela administração, não consulta em tempo real.</p></div><button type="button" className="rounded-lg border px-3 py-2 text-sm" disabled={busy} onClick={()=>{setBusy(true);void refresh();}}>Atualizar inventário</button></div>
    {admin&&<div className="mt-3 rounded-xl border border-slate-300 p-3 text-sm dark:border-slate-700"><p>Na máquina autorizada, instale Google Cloud CLI, faça login com permissão de leitura das Functions e atualize as referências Git. O inventário não executa deploy por padrão.</p><CommandBlock label="Consultar produção e gerar inventário" command={"gcloud auth login\ngit fetch origin --prune\nnpm run functions:inventory"}/><label className="mt-3 block font-semibold">Publicar temp/functions-inventory/report.json<input className="mt-2 block text-sm" disabled={busy} type="file" accept=".json,application/json" onChange={upload}/></label><details className="mt-3 rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Deploy bloqueado? Conferir a main antes de publicar</summary><CommandBlock label="Diagnóstico · todos os terminais" command={"git fetch origin\ngit branch --show-current\ngit status --short --branch\ngit rev-parse HEAD\ngit rev-parse origin/main\ngit diff -- functions/package.json functions/package-lock.json"}/><p className="mt-2">A main deve estar limpa e os hashes devem coincidir. Revise alterações nos manifests, preserve o trabalho em branch de desenvolvimento ou stash seletivo. Não use reset/clean para contornar o bloqueio. Após atualizar a main, instale dependências com npm ci --prefix functions e confira o status novamente. Não apague temp/ nem .emulator-data/; preserve recibos e dados locais.</p></details><p className="mt-2 text-xs">Os recibos ficam em temp/functions-inventory/receipts.json; preserve-os localmente. O status de versões antigas depende de evidência de deploy, não do horário isolado.</p></div>}
    {busy&&<p role="status" className="mt-2 text-sm">Carregando…</p>}{notice&&<p role="status" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}{error&&<p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    {!busy&&!report&&<p className="mt-3 text-sm">Nenhum inventário publicado. Não é possível confirmar as versões em produção.</p>}
    {report&&<><div className="mt-4 grid gap-2 sm:grid-cols-2"><div className="rounded-lg border p-3 text-sm"><b>dev · v{report.dev.version}</b><p>{formatDeveloperDate(report.dev.date)} · {report.dev.commit.slice(0,8)}</p><a className="underline" href={"https://github.com/lincomdistribuidora/comercio-cloud/commit/"+report.dev.commit} target="_blank" rel="noreferrer">Commit GitHub</a></div><div className="rounded-lg border p-3 text-sm"><b>main · v{report.main.version}</b><p>{formatDeveloperDate(report.main.date)} · {report.main.commit.slice(0,8)}</p><a className="underline" href={"https://github.com/lincomdistribuidora/comercio-cloud/commit/"+report.main.commit} target="_blank" rel="noreferrer">Commit GitHub</a></div></div>
    <p className="mt-3 text-sm">Consulta: {formatDeveloperDate(report.generatedAt)} · {report.project} · {report.region}</p>
    <div className="mt-2 flex flex-wrap gap-2 text-sm"><span className="rounded-lg bg-emerald-100 px-3 py-2 text-emerald-900">{rows.filter(row=>row.status==="current").length} atualizadas</span><span className="rounded-lg bg-amber-100 px-3 py-2 text-amber-900">{pending.length} pendentes conhecidas</span><span className="rounded-lg bg-slate-200 px-3 py-2 text-slate-800">{unknown.length} sem comprovação</span></div>
    {admin&&pending.length>0&&<><p className="mt-3 text-sm">Somente após merge, em uma main limpa e sincronizada, execute os comandos individualmente. O script confirma a publicação e registra a revisão ativa. Refaça o inventário e importe novamente. Revisão de dependências compartilhadas é conservadora.</p><CommandBlock label="Deploy das pendências conhecidas · administração" command={["git switch main","git pull --ff-only origin main",...pending.map(row=>"npm run functions:inventory -- --deploy "+row.name)].join("\n")}/></>}
    {unknown.length>0&&<p className="mt-3 text-sm text-amber-700 dark:text-amber-300">Sem recibo correspondente à revisão atual, não há confirmação de versão. Compare histórico de deploy e código antes de decidir se é necessário publicar; não faça deploy em massa apenas por falta de recibo.</p>}
    <label className="mt-3 block text-sm">Filtrar <select className="ml-2 rounded-lg border bg-surface p-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas</option><option value="pending">Pendentes / ausentes</option><option value="unknown">Sem comprovação</option><option value="dev">Alteradas na dev</option><option value="current">Atualizadas</option></select></label>
    <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="p-2">Function</th><th className="p-2">Produção</th><th className="p-2">Firebase · atualização</th><th className="p-2">Versão / commit comprovado</th><th className="p-2">dev × main</th></tr></thead><tbody>{rows.filter(row=>filter==="all"||(filter==="pending"?["pending","missing"].includes(row.status):filter==="dev"?row.devChanged:row.status===filter)).map(row=><tr key={row.name} className="border-b border-slate-200 dark:border-slate-700"><td className="p-2 font-semibold">{row.name}</td><td className="p-2">{labels[row.status]}{row.state&&<p>{row.state}</p>}</td><td className="p-2">{formatDeveloperDate(row.updatedAt)}<p>{row.runtime} {row.revision}</p></td><td className="p-2">{row.verified?<>v{row.deployedVersion} · <a className="underline" target="_blank" rel="noreferrer" href={"https://github.com/lincomdistribuidora/comercio-cloud/commit/"+row.deployedCommit}>{row.deployedCommit.slice(0,8)}</a></>:"—"}</td><td className="p-2">{row.devChanged?"Mudança candidata":"Sem diferença detectada"}</td></tr>)}</tbody></table></div></>}
  </section>;
}
