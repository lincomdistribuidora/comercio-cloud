import { useState } from "react";
import { BarChart3, CalendarDays, FileUp, Network, Download, Plus, Trash2, Clock, RefreshCw } from "lucide-react";
import { Button, Card, Field } from "../components/ui";
import { recruitmentCall } from "../application/recruitmentApi.js";
import { recruitmentDate } from "../domain/recruitment.js";
import { maskCpf } from "../domain/peopleDevelopment.js";
import { ORG_LEVELS, ORG_LABELS, IMPORT_BATCH_SIZE, organizationPath, pathLabel, monthEnd, hoursToMinutes, validateAttendance } from "../domain/hrAnalytics.js";
import { PAYROLL_CSV, ATTENDANCE_CSV, previewHrCsv, reportCsv } from "../domain/hrCsv.js";

const emptyFilters=()=>Object.fromEntries(ORG_LEVELS.map(level=>[level,""]));
const nowMonth=()=>recruitmentDate().slice(0,7);
const dateLabel=value=>value?.split("-").reverse().join("/")||"—";
const number=value=>Number(value||0).toLocaleString("pt-BR",{maximumFractionDigits:2});
const percent=value=>value==null?"Sem dados":number(value)+"%";
const hours=value=>number(value/60)+" h";
const eventLabels={evaluation:"Avaliação",feedback:"Feedback",pdi:"PDI",training:"Treinamento",onboarding:"Integração",meeting:"Acompanhamento",trail:"Trilha",goal:"Meta"};
const call=(tenantId,action,data={})=>recruitmentCall(action,{tenantId,...data});
function download(name,csv){
  const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Feedback({error,message,busy}){
  return <>{busy&&<p role="status" className="text-sm">Processando no servidor...</p>}{error&&<p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}{message&&<p role="status" className="rounded-xl border border-emerald-500/40 p-3 text-sm">{message}</p>}</>;
}
function OrgFilters({organization,filters,onChange}){
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{organization.levels.map(level=>{
    const options=[...new Set(organization.paths.map(path=>path[level]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    return <Field key={level} label={ORG_LABELS[level]}><select value={filters[level]||""} onChange={e=>onChange({...filters,[level]:e.target.value})}><option value="">Todos</option>{options.map(value=><option key={value} value={value}>{value}</option>)}</select></Field>;
  })}</div>;
}
export function StructurePanel({tenantId,organization,onOrganization}){
  const [draft,setDraft]=useState(()=>({levels:[...organization.levels],paths:organization.paths.map(path=>({...path}))}));
  const [newPath,setNewPath]=useState(()=>organizationPath({}));
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [query,setQuery]=useState(""),[limit,setLimit]=useState(50);
  const visible=draft.paths.map((path,index)=>({path,index})).filter(({path})=>pathLabel(path).toLowerCase().includes(query.toLowerCase()));
  async function save(event){
    event.preventDefault();setBusy(true);setError("");setMessage("");
    try{const result=await call(tenantId,"hrOrganizationSave",{organization:draft});onOrganization(result.organization);setDraft(result.organization);setMessage("Estrutura salva.");}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <Card title="Estrutura organizacional" icon={Network} collapsible={false}>
    <form className="space-y-4" onSubmit={save}>
      <p className="text-sm text-slate-500 dark:text-slate-300">Escolha os níveis usados pela empresa. Cada combinação representa uma lotação. As lotações também são cadastradas ao salvar ou importar colaboradores.</p>
      <div className="flex flex-wrap gap-3">{ORG_LEVELS.map(level=><label key={level} className="flex items-center gap-2 rounded-lg border border-slate-400/30 px-3 py-2 text-sm"><input type="checkbox" className="w-auto" checked={draft.levels.includes(level)} onChange={e=>setDraft(previous=>({...previous,levels:e.target.checked?[...previous.levels,level]:previous.levels.filter(value=>value!==level)}))}/>{ORG_LABELS[level]}</label>)}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{ORG_LEVELS.map(level=><Field key={level} label={ORG_LABELS[level]}><input maxLength={120} value={newPath[level]} onChange={e=>setNewPath(previous=>({...previous,[level]:e.target.value}))} placeholder="Opcional"/></Field>)}</div>
      <Button type="button" secondary disabled={busy||!ORG_LEVELS.some(level=>newPath[level].trim())} onClick={()=>{setDraft(previous=>({...previous,paths:[...previous.paths,newPath]}));setNewPath(organizationPath({}));}} className="flex items-center gap-2"><Plus size={16}/> Adicionar combinação</Button>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Lotações ({draft.paths.length})</h3><input aria-label="Pesquisar lotação" className="max-w-64" value={query} onChange={e=>{setQuery(e.target.value);setLimit(50);}} placeholder="Pesquisar lotação"/></div>
      <div className="space-y-2">{visible.slice(0,limit).map(({path,index})=><div key={index} className="flex items-center gap-2 rounded-xl border border-slate-400/30 p-2">
        <div className="grid flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">{ORG_LEVELS.map(level=><input key={level} aria-label={ORG_LABELS[level]+" da lotação "+(index+1)} maxLength={120} value={path[level]} placeholder={ORG_LABELS[level]} onChange={e=>setDraft(previous=>({...previous,paths:previous.paths.map((item,i)=>i===index?{...item,[level]:e.target.value}:item)}))}/>)}</div>
        <button type="button" aria-label="Remover lotação da configuração" className="p-2 text-red-600" onClick={()=>setDraft(previous=>({...previous,paths:previous.paths.filter((_,i)=>i!==index)}))}><Trash2 size={18}/></button>
      </div>)}</div>
      {visible.length>limit&&<Button type="button" secondary onClick={()=>setLimit(value=>value+50)}>Mostrar mais lotações</Button>}
      <p className="text-xs text-slate-500">Alterar/remover uma combinação não movimenta colaboradores nem apaga registros. Combinações ainda usadas nas fichas serão mantidas; atualize a ficha quando houver transferência.</p>
      <Feedback busy={busy} error={error} message={message}/><Button disabled={busy}>Salvar estrutura</Button>
    </form>
  </Card>;
}
export function ImportPanel({tenantId,onOrganization,onImported,onBusyChange}){
  const [kind,setKind]=useState("people"),[mode,setMode]=useState("skip"),[preview,setPreview]=useState(null);
  const [fileName,setFileName]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[summary,setSummary]=useState(null),[progress,setProgress]=useState(0);
  async function read(file){
    if(!file)return;
    setError("");setPreview(null);setSummary(null);setProgress(0);setFileName(file.name);
    try{if(file.size>5_000_000)throw Error("Selecione um CSV de até 5 MB.");setPreview(previewHrCsv(await file.text(),kind));}catch(e){setError(e.message);}
  }
  async function importFile(){
    if(!preview?.valid.length||busy)return;
    if(!window.confirm("Importar "+preview.valid.length+" linhas válidas? "+(mode==="update"?"Cadastros/competências já existentes serão atualizados; o histórico será preservado.":"Registros existentes serão ignorados.")+(preview.errors.length?" As linhas inválidas não serão enviadas.":"")))return;
    setBusy(true);onBusyChange?.(true);setError("");setProgress(0);setSummary(null);
    const result={created:0,updated:0,skipped:0,errors:[]};
    try{
      for(let offset=0;offset<preview.valid.length;offset+=IMPORT_BATCH_SIZE){
        const rows=preview.valid.slice(offset,offset+IMPORT_BATCH_SIZE).map(row=>kind==="people"?{line:row.line,person:row.person}:row);
        const response=await call(tenantId,kind==="people"?"hrImportPeople":"hrImportAttendance",{mode,rows});
        result.created+=response.created;result.updated+=response.updated;result.skipped+=response.skipped;result.errors.push(...response.errors);
        if(response.organization)onOrganization(response.organization);
        setProgress(Math.min(offset+rows.length,preview.valid.length));setSummary({...result,errors:[...result.errors]});
      }
      onImported?.();
    }catch(e){setError("Importação interrompida. Os lotes anteriores foram confirmados; confira o resumo antes de repetir. "+e.message);}
    finally{setBusy(false);onBusyChange?.(false);}
  }
  function changeKind(value){setKind(value);setPreview(null);setSummary(null);setFileName("");setError("");setProgress(0);}
  return <Card title="Importação da folha / departamento pessoal" icon={FileUp} collapsible={false}>
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{[["people","Cadastro de colaboradores"],["attendance","Jornada e ausências"]].map(([id,label])=><Button type="button" key={id} secondary={kind!==id} disabled={busy} onClick={()=>changeKind(id)}>{label}</Button>)}</div>
      <p className="text-sm">{kind==="people"?"Exporte os dados cadastrais da folha, mantendo CPF como texto. O arquivo aceita CPF, nome, cargo, admissão, matrícula, filial, departamento, setor, área, gestor, situação, desligamento, e-mail e telefone.":"Importe um registro consolidado por CPF e competência: horas previstas e horas de ausência (decimal ou HH:MM). Use o mesmo critério de ausência em todos os períodos. O colaborador precisa estar cadastrado."}</p>
      <Button type="button" secondary onClick={()=>download(kind==="people"?"modelo-colaboradores.csv":"modelo-jornada.csv",kind==="people"?PAYROLL_CSV:ATTENDANCE_CSV)} className="flex items-center gap-2"><Download size={16}/> Baixar modelo CSV</Button>
      <Field key={kind} label="Selecionar CSV (UTF-8; até 5.000 linhas)"><input disabled={busy} type="file" accept=".csv,text/csv,.txt" onChange={e=>void read(e.target.files?.[0])}/></Field>
      <Field label="Se o registro já existir"><select disabled={busy} value={mode} onChange={e=>setMode(e.target.value)}><option value="skip">Ignorar e preservar cadastro</option><option value="update">Atualizar dados informados (preservar histórico)</option></select></Field>
      {preview&&<div className="space-y-3 rounded-xl border border-slate-400/30 p-4"><h3 className="font-semibold break-words">{fileName}</h3><p className="text-sm">{preview.total} linhas · {preview.valid.length} válidas · {preview.errors.length} com erro</p>
        {preview.valid.slice(0,6).map(row=><p key={row.line} className="text-sm">Linha {row.line} · {kind==="people"?[maskCpf(row.preview.cpf),row.preview.name,row.preview.role,pathLabel(row.preview)].join(" · "):[maskCpf(row.cpf),row.month,hours(row.plannedMinutes)+" previstas",hours(row.absentMinutes)+" ausentes"].join(" · ")}</p>)}
        {preview.errors.length>0&&<div className="max-h-52 overflow-auto rounded-xl border border-amber-500/40 p-3 text-sm">{preview.errors.map(row=><p key={row.line}>Linha {row.line}: {row.message}</p>)}</div>}
        <Button disabled={busy||!preview.valid.length||progress>=preview.valid.length} type="button" onClick={()=>void importFile()}>Importar {preview.valid.length} linhas válidas</Button>
      </div>}
      {busy&&<div role="status"><p className="mb-1 text-sm">{progress} de {preview?.valid.length} linhas enviadas</p><progress className="w-full" value={progress} max={preview?.valid.length||1}/></div>}
      {summary&&<div className="rounded-xl border border-emerald-500/40 p-3 text-sm">
        <p className="font-semibold">Resultado dos lotes confirmados</p><p>{summary.created} criados · {summary.updated} atualizados · {summary.skipped} ignorados · {summary.errors.length} rejeitados</p>
        {summary.errors.length>0&&<div className="mt-2 max-h-52 overflow-auto">{summary.errors.map((row,i)=><p key={i}>Linha {row.line}: {row.message}</p>)}</div>}
      </div>}
      <Feedback error={error}/>
      <p className="text-xs text-slate-500">Importação por arquivo, sem conexão direta com fornecedores de folha de pagamento. CPF, dados de jornada e fichas são enviados somente à Function privada autorizada.</p>
    </div>
  </Card>;
}
const metrics=[["Quadro inicial","opening",number],["Quadro final","closing",number],["Admissões","admissions",number],["Desligamentos","departures",number],
  ["Turnover","turnover",percent],["Absenteísmo","absenteeism",percent],["Cobertura de jornada","attendanceCoverage",percent],["Horas ausentes","absentMinutes",hours]];
const developmentMetrics=[["Avaliações concluídas","evaluationsCompleted"],["Feedbacks concluídos","feedbacksCompleted"],["Treinamentos concluídos","trainingsCompleted"],["Trilhas concluídas","trailsCompleted"],["Metas concluídas","goalsCompleted"],["PDIs concluídos","pdisCompleted"],["Ações em aberto no período","developmentOpen"]];
function DevelopmentMetricsTable({rows,label="Lotação",nameKey="name"}){
  if(!rows.length)return null;
  return <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead><tr className="border-b border-slate-400/30"><th className="p-2">{label}</th>{developmentMetrics.map(([title])=><th key={title} className="p-2">{title}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id||row.month} className="border-b border-slate-400/20"><td className="p-2 font-medium">{row[nameKey]}</td>{developmentMetrics.map(([,key])=><td key={key} className="p-2">{number(row[key])}</td>)}</tr>)}</tbody></table></div>;
}
function MetricsTable({rows,label="Lotação",nameKey="name"}){
  if(!rows.length)return null;
  return <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead><tr className="border-b border-slate-400/30"><th className="p-2">{label}</th>{["Quadro inicial","Quadro final","Admissões","Desligamentos","Turnover","Absenteísmo","Cobertura","Horas previstas","Horas ausentes","Avaliações","Feedbacks"].map(label=><th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id||row.month} className="border-b border-slate-400/20"><td className="p-2 font-medium">{row[nameKey]}</td><td className="p-2">{number(row.opening)}</td><td className="p-2">{number(row.closing)}</td><td className="p-2">{number(row.admissions)}</td><td className="p-2">{number(row.departures)}</td><td className="p-2">{percent(row.turnover)}</td><td className="p-2">{percent(row.absenteeism)}</td><td className="p-2">{percent(row.attendanceCoverage)}</td><td className="p-2">{hours(row.plannedMinutes)}</td><td className="p-2">{hours(row.absentMinutes)}</td><td className="p-2">{number(row.evaluationsCompleted)}</td><td className="p-2">{number(row.feedbacksCompleted)}</td></tr>)}</tbody></table></div>;
}
export function IndicatorsPanel({tenantId,organization,onOrganization}){
  const [start,setStart]=useState(nowMonth),[end,setEnd]=useState(nowMonth),[groupBy,setGroupBy]=useState("company"),[filters,setFilters]=useState(emptyFilters);
  const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[limit,setLimit]=useState(50);
  function change(setter,value){setter(value);setResult(null);}
  async function run(event){
    event.preventDefault();setBusy(true);setError("");setResult(null);
    try{const report=await call(tenantId,"hrReport",{start,end,groupBy,filters});setResult(report);onOrganization(report.organization);setLimit(50);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <div className="space-y-4">
    <Card title="Relatórios e indicadores de RH" icon={BarChart3} collapsible={false}>
      <form className="space-y-3" onSubmit={run}>
        <div className="grid gap-3 sm:grid-cols-3"><Field label="Competência inicial"><input required type="month" value={start} onChange={e=>change(setStart,e.target.value)}/></Field><Field label="Competência final"><input required type="month" min={start} value={end} onChange={e=>change(setEnd,e.target.value)}/></Field>
          <Field label="Agrupar por"><select value={groupBy} onChange={e=>change(setGroupBy,e.target.value)}><option value="company">Empresa inteira / total da seleção</option>{organization.levels.map(level=><option key={level} value={level}>{ORG_LABELS[level]}</option>)}</select></Field></div>
        <OrgFilters organization={organization} filters={filters} onChange={value=>change(setFilters,value)}/>
        <div className="flex flex-wrap gap-2"><Button disabled={busy}>Gerar relatório</Button><Button type="button" secondary disabled={busy} onClick={()=>{setFilters(emptyFilters());setGroupBy("company");setResult(null);}}>Limpar filtros</Button></div>
      </form>
      <Feedback busy={busy} error={error}/>
      <p className="mt-3 text-xs text-slate-500">Consulta sob demanda, até 12 competências e 5.000 fichas. Os resultados usam a lotação atual cadastrada e um vínculo de admissão/desligamento por ficha.</p>
    </Card>
    {result&&<>
      <Card title="Quadro e movimentação" collapsible={false}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{metrics.map(([label,key,format])=><div key={key} className="rounded-xl border border-slate-400/30 p-3"><p className="text-xs font-medium text-slate-500 dark:text-slate-300">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{format(result.totals[key])}</p></div>)}</div>
        <p className="mt-3 text-sm">Jornada: {hours(result.totals.plannedMinutes)} previstas · {hours(result.totals.absentMinutes)} ausentes · {result.totals.attendanceRecords} de {result.totals.expectedAttendanceRecords} registros colaborador-competência.</p>
        {result.totals.attendanceCoverage!==100&&<p className="mt-2 rounded-lg border border-amber-500/40 p-2 text-sm">Cobertura incompleta ou sem dados: o absenteísmo considera apenas as jornadas informadas; não representa necessariamente toda a empresa.</p>}
        <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Como os indicadores são calculados</summary>
          <div className="mt-2 space-y-1"><p>Quadro médio = (quadro ao fim do dia anterior ao início + quadro ao fim do período) ÷ 2.</p><p>Turnover = [(admissões + desligamentos) ÷ 2] ÷ quadro médio × 100.</p><p>Taxas de admissão e desligamento = respectivos movimentos ÷ quadro médio × 100.</p><p>Absenteísmo = horas ausentes informadas ÷ horas previstas informadas × 100.</p><p>Cobertura = registros de jornada informados ÷ combinações colaborador-competência com vínculo × 100. Denominador zero é exibido como sem dados.</p></div>
        </details>
      </Card>
      <Card title="Desenvolvimento de pessoas no período" collapsible={false}><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{developmentMetrics.map(([label,key])=><div key={key} className="rounded-xl border border-slate-400/30 p-3"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-semibold">{number(result.totals[key])}</p></div>)}</div></Card>
      <Card title="Evolução mensal" collapsible={false}><MetricsTable rows={result.trend} label="Competência" nameKey="month"/></Card>
      {result.groups.length>0&&<Card title="Comparativo por lotação" collapsible={false}><MetricsTable rows={result.groups.slice(0,limit)}/><div className="mt-4"><h3 className="mb-2 font-semibold">Desenvolvimento por lotação</h3><DevelopmentMetricsTable rows={result.groups.slice(0,limit)}/></div>{result.groups.length>limit&&<Button type="button" secondary onClick={()=>setLimit(value=>value+50)}>Mostrar mais lotações</Button>}</Card>}
      <Button type="button" secondary onClick={()=>download("indicadores-rh-"+result.range.start+"-"+result.range.end+".csv",reportCsv(result))} className="flex items-center gap-2"><Download size={16}/> Exportar resumo e lotações em CSV</Button>
    </>}
  </div>;
}
export function AgendaPanel({tenantId,organization,onOrganization,onOpenPerson}){
  const [start,setStart]=useState(()=>nowMonth()+"-01"),[end,setEnd]=useState(()=>monthEnd(nowMonth())),[filters,setFilters]=useState(emptyFilters);
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[limit,setLimit]=useState(50),[type,setType]=useState("");
  async function run(event){
    event.preventDefault();setRows(null);setBusy(true);setError("");
    try{const result=await call(tenantId,"hrAgenda",{start,end,filters});setRows(result.rows);onOrganization(result.organization);setLimit(50);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const visible=rows?.filter(row=>!type||row.type===type)||[];
  return <Card title="Agenda consolidada de desenvolvimento" icon={CalendarDays} collapsible={false}>
    <form className="space-y-3" onSubmit={run}>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="De"><input required type="date" value={start} onChange={e=>{setStart(e.target.value);setRows(null);}}/></Field><Field label="Até"><input required type="date" min={start} value={end} onChange={e=>{setEnd(e.target.value);setRows(null);}}/></Field></div>
      <OrgFilters organization={organization} filters={filters} onChange={value=>{setFilters(value);setRows(null);}}/>
      <Button disabled={busy}>Consultar agenda</Button>
    </form>
    <Feedback busy={busy} error={error}/>
    {rows&&<div className="mt-4 space-y-3"><Field label="Tipo de acompanhamento"><select value={type} onChange={e=>{setType(e.target.value);setLimit(50);}}><option value="">Todos</option>{Object.entries(eventLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field>
      <p className="text-sm">{visible.length} compromissos na seleção.</p>
      {visible.slice(0,limit).map(row=><article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-400/30 p-3"><div><p className={"text-sm font-semibold "+(row.date<recruitmentDate()?"text-amber-600":"")}>{dateLabel(row.date)} · {row.kind==="review"?"Revisão":"Agendado"} · {eventLabels[row.type]||row.type}</p><h3 className="font-semibold break-words">{row.title}</h3><p className="text-sm">{row.name} · {pathLabel(row,organization.levels)}</p><p className="text-xs text-slate-500">Responsável: {row.responsible}</p></div><Button type="button" secondary onClick={()=>onOpenPerson(row.personId)}>Abrir ficha</Button></article>)}
      {!visible.length&&<p className="text-sm text-slate-500">Nenhum compromisso nesse período e seleção.</p>}
      {visible.length>limit&&<Button type="button" secondary onClick={()=>setLimit(value=>value+50)}>Carregar mais compromissos</Button>}
    </div>}
  </Card>;
}
export function PersonAttendance({tenantId,person}){
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [month,setMonth]=useState(nowMonth),[planned,setPlanned]=useState(""),[absent,setAbsent]=useState("");
  async function load(){setRows((await call(tenantId,"hrAttendanceList",{personId:person.id})).rows);}
  async function execute(task,success=""){setBusy(true);setError("");setMessage("");try{await task();setMessage(success);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function save(event){
    event.preventDefault();
    if((rows===null||rows.some(row=>row.month===month))&&!window.confirm("Salvar esta competência? Se ela já existir, as horas serão substituídas."))return;
    await execute(async()=>{
      const data=validateAttendance({month,plannedMinutes:hoursToMinutes(planned),absentMinutes:hoursToMinutes(absent)});
      const result=await call(tenantId,"hrImportAttendance",{mode:"update",rows:[{line:2,cpf:person.cpf,...data}]});
      if(result.errors.length)throw Error(result.errors[0].message);
      await load();
    },"Jornada registrada.");
  }
  return <Card title="Jornada e absenteísmo" icon={Clock} collapsible={false}>
    <p className="mb-2 text-sm text-slate-500">Dados consolidados por competência para alimentar os indicadores do RH.</p>
    <form onSubmit={save} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Competência"><input required type="month" value={month} onChange={e=>setMonth(e.target.value)}/></Field>
      <Field label="Horas previstas"><input required value={planned} onChange={e=>setPlanned(e.target.value)} placeholder="Ex.: 220"/></Field>
      <Field label="Horas ausentes"><input required value={absent} onChange={e=>setAbsent(e.target.value)} placeholder="Ex.: 8:30"/></Field>
      <Button disabled={busy}>Salvar competência</Button>
    </form>
    <div className="mt-3 flex gap-2"><Button type="button" secondary disabled={busy} onClick={()=>void execute(load)} className="flex items-center gap-2"><RefreshCw size={16}/> {rows?"Atualizar":"Consultar"} jornadas</Button></div>
    <Feedback busy={busy} error={error} message={message}/>
    {rows&&<div className="mt-3 space-y-2">{rows.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-400/30 p-2 text-sm"><span>{row.month} · {hours(row.plannedMinutes)} previstas · {hours(row.absentMinutes)} ausentes · {percent(row.plannedMinutes?row.absentMinutes/row.plannedMinutes*100:null)}</span><div className="flex gap-2"><Button type="button" secondary disabled={busy} onClick={()=>{setMonth(row.month);setPlanned(Math.floor(row.plannedMinutes/60)+":"+String(row.plannedMinutes%60).padStart(2,"0"));setAbsent(Math.floor(row.absentMinutes/60)+":"+String(row.absentMinutes%60).padStart(2,"0"));}}>Editar</Button><Button type="button" secondary disabled={busy} onClick={()=>{if(window.confirm("Excluir esta jornada da apuração?"))void execute(async()=>{await call(tenantId,"hrAttendanceDelete",{personId:person.id,month:row.month});await load();},"Competência excluída.");}}>Excluir</Button></div></div>)}{!rows.length&&<p className="text-sm">Nenhuma competência registrada.</p>}</div>}
  </Card>;
}
