import {useCallback,useEffect,useMemo,useState} from "react";
import {Card,Button,Field} from "./ui";
import {readPontualTripFile,groupPontualDay,compareOsoProgramming} from "../domain/transportScaleCsv";
import {DEFAULT_SCALE_CONFIG,MOVEMENT_TYPES,ACCOUNTING_TYPES,TRIP_TYPES,WORKER_TYPES,AVAILABILITY_TYPES,clockMinute,minuteClock,dayMinutes,dutySummary,movementSummary} from "../domain/transportScaleRules";
import {LEVELS,SCALE_CHECKS,levels,scaleRange,scaleIssues,expectedTurn} from "../domain/transportValidation";
import {employeeRoleChoices} from "../domain/transportEmployeeImport";

const mark=value=>String(value??"").trim()?"!border-emerald-500":"!border-red-500";
const fmt=value=>new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(value);
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const dateLabel=value=>value?value.split("-").reverse().join("/"):"—";
const labelOf=(items,value)=>items.find(([k])=>k===value)?.[1]||value;
const numeric=v=>v===""||v==null?null:Number(v);
const clone=v=>JSON.parse(JSON.stringify(v));
const newModel=()=>({name:"",dayTypeId:"",validFrom:today(),validTo:"",notes:"",active:true});
const newTable=()=>({oso:"",tableCode:"",vehiclePrefix:"",vehicleType:"",notes:"",active:true,vehicleReview:false,movements:[]});
const newMove=()=>({kind:"service",accounting:"unclassified",tripType:"unknown",lineCode:"",itineraryCode:"",origin:"",destination:"",start:"",end:"",km:"",notes:""});
const newWorker=()=>({employeeId:"",employeeCode:"",employeeName:"",role:"driver",workerType:"regular",groupCode:""});
const newSegment=()=>({start:"",end:"",tableId:"",label:""});
const newDuty=()=>({...newWorker(),code:"",name:"",dutyType:"normal",segments:[newSegment()],notes:"",active:true});
const newStaff=()=>({...newWorker(),availability:"available",offTypeCode:"",from:"",to:"",notes:"",active:true});
function Control({label,value,onChange,options,required=false,type="text",placeholder="",hint,disabled=false,step,min,max,issues=[]}){
 const invalidClock=label.includes("HH:MM")&&!!value&&clockMinute(value)===null;const severity=invalidClock||issues.some(i=>i.level==="required")?"required":issues.length?"warn":"";const color=severity==="required"?"!border-red-500":severity==="warn"?"!border-amber-500":required?mark(value):"";
 return <Field label={label} required={required} hint={invalidClock?"Horário inválido. Use HH:MM até 47:59.":issues.map(i=>i.message).join(" ")||hint}>{options?<select disabled={disabled} required={required} value={value??""} className={color} onChange={e=>onChange(e.target.value)}>{options.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>:<input disabled={disabled} type={type} required={required} value={value??""} onChange={e=>onChange(e.target.value)} placeholder={placeholder} step={step} min={min} max={max} className={color}/>}</Field>;
}
function Notice({error,message}){return <>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{error}</p>}{message&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{message}</p>}</>;}
function Metric({label,value}){return <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><p className="text-xs text-slate-500">{label}</p><strong className="text-lg">{value}</strong></div>;}
const dayOptions=days=>[["","Selecione o tipo de dia"],...days.filter(d=>d.active!==false).map(d=>[d.id,[d.code,d.name].filter(Boolean).join(" · ")])];
const tableOptions=tables=>[["","Sem tabela vinculada"],...tables.filter(t=>t.active!==false).map(t=>[t.id,(t.oso?"OSO "+t.oso+" · ":"")+"Tabela "+(t.tableCode||"a revisar")+(t.vehiclePrefix?" · "+t.vehiclePrefix:"")])];

function ScaleConfig({config,days,call,onSaved}){
 const [draft,setDraft]=useState(()=>({...clone(config),validation:levels(config.validation,SCALE_CHECKS)})),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const setList=(key,index,field,value)=>setDraft(d=>({...d,[key]:d[key].map((r,i)=>i===index?{...r,[field]:value}:r)}));
 const add=(key,record)=>setDraft(d=>({...d,[key]:[...d[key],record]}));
 const remove=(key,index)=>setDraft(d=>({...d,[key]:d[key].filter((_,i)=>i!==index)}));
 const setExtra=(key,value)=>setDraft(d=>({...d,extra:{...d.extra,[key]:value}}));
 async function save(e){
  e.preventDefault();setBusy(true);setError("");setMessage("");
  try{const record={groups:draft.groups,offTypes:draft.offTypes,ranges:draft.ranges.map(r=>({...r,from:numeric(r.from),to:numeric(r.to),turnBoundary:numeric(r.turnBoundary??720)})),validation:draft.validation,extra:{...draft.extra,targetMinutes:numeric(draft.extra.targetMinutes),minGapMinutes:numeric(draft.extra.minGapMinutes),maxGapMinutes:numeric(draft.extra.maxGapMinutes)}};await call("scaleSaveConfig",{record});await onSaved();setMessage("Configuração da escala salva.");}catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 return <Card title="Configurações da escala" description="Cadastre grupos, tipos de folga, numeração e carro extra conforme a operação da empresa." defaultOpen={false}>
  <form className="space-y-4" onSubmit={save}><Notice error={error} message={message}/>
   {[[ "groups","Grupos de escala","grupo"],["offTypes","Tipos de folga","tipo de folga"]].map(([key,title,noun])=><fieldset key={key} className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700"><legend className="font-semibold px-1">{title}</legend>
    {draft[key].map((r,i)=><div className="grid items-end gap-2 sm:grid-cols-[1fr_2fr_auto]" key={i}><Control label="Código" value={r.code} required onChange={v=>setList(key,i,"code",v)}/><Control label="Nome/descrição" value={r.name} required onChange={v=>setList(key,i,"name",v)}/><Button type="button" secondary onClick={()=>remove(key,i)}>Remover</Button></div>)}
    <Button type="button" secondary onClick={()=>add(key,{code:"",name:""})}>Adicionar {noun}</Button></fieldset>)}
   <fieldset className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700"><legend className="font-semibold px-1">Faixas de numeração por tipo de dia</legend>
    <p className="text-xs text-slate-500">Padrão sugerido: DU 100–499, SAB 500–699, DOM 800–999; ímpar manhã, par tarde (às 12h). Adicione uma faixa para substituir esse padrão; escolha Não definida para desativar a paridade. Confirme com a empresa.</p>
    {draft.ranges.map((r,i)=><div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_2fr_1fr_auto]" key={i}><Control label="Tipo de dia" required value={r.dayTypeId} onChange={v=>setList("ranges",i,"dayTypeId",v)} options={dayOptions(days)}/><Control label="De" type="number" min={0} required value={r.from} onChange={v=>setList("ranges",i,"from",v)}/><Control label="Até" type="number" min={0} required value={r.to} onChange={v=>setList("ranges",i,"to",v)}/><Control label="Manhã" value={r.morningParity} onChange={v=>setList("ranges",i,"morningParity",v)} options={[["none","Não definida"],["odd","Ímpar"],["even","Par"]]}/><Control label="Início da tarde (min)" type="number" min={0} max={1439} value={r.turnBoundary??720} onChange={v=>setList("ranges",i,"turnBoundary",v)}/><Button secondary type="button" onClick={()=>remove("ranges",i)}>Remover</Button></div>)}
    <div className="flex flex-wrap gap-2"><Button type="button" secondary onClick={()=>add("ranges",{dayTypeId:"",from:"",to:"",morningParity:"odd",turnBoundary:720})}>Adicionar faixa</Button><Button type="button" secondary onClick={()=>setDraft(d=>({...d,ranges:[...d.ranges,...days.filter(day=>day.active!==false&&!d.ranges.some(r=>r.dayTypeId===day.id)).map(day=>scaleRange({ranges:[]},day.id,day.code)).filter(Boolean)]}))}>Carregar padrões DU/SAB/DOM para editar</Button></div></fieldset>
   <fieldset className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700"><legend className="font-semibold px-1">Carro extra · duas pegadas</legend><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <Control label="Sufixo da primeira pegada" required value={draft.extra.firstSuffix} onChange={v=>setExtra("firstSuffix",v)}/><Control label="Sufixo da segunda pegada" required value={draft.extra.secondSuffix} onChange={v=>setExtra("secondSuffix",v)}/>
    <Control label="Jornada de referência (minutos)" type="number" min={1} value={draft.extra.targetMinutes} onChange={v=>setExtra("targetMinutes",v)}/><Control label="Intervalo mínimo (minutos)" type="number" min={0} value={draft.extra.minGapMinutes} onChange={v=>setExtra("minGapMinutes",v)}/><Control label="Intervalo máximo (minutos)" type="number" min={0} value={draft.extra.maxGapMinutes} onChange={v=>setExtra("maxGapMinutes",v)}/>
   </div><p className="text-xs text-slate-500">Deixe os limites desconhecidos em branco até homologar a convenção. As pegadas podem apontar para tabelas distintas e o intervalo entre elas não entra na soma das horas trabalhadas.</p></fieldset>
   <fieldset className="rounded-xl border p-3 dark:border-slate-700"><legend className="font-semibold">Validação dos campos</legend><p className="text-xs text-slate-500 mb-2">Amarelo permite salvar; vermelho bloqueia no servidor. Horários inválidos e sobreposição do mesmo colaborador sempre bloqueiam. Importação histórica fica em revisão.</p><div className="grid gap-2 sm:grid-cols-2">{SCALE_CHECKS.map(([k,l])=><Control key={k} label={l} options={LEVELS} value={draft.validation[k]} onChange={v=>setDraft(d=>({...d,validation:{...d.validation,[k]:v}}))}/>)}</div></fieldset>
   <Button disabled={busy}>Salvar configurações da escala</Button>
  </form>
 </Card>;
}

function PontualScaleImport({model,models,loadTables,call,onImported}){
 const [comparisonId,setComparisonId]=useState(""),[comparison,setComparison]=useState(null);
 const [file,setFile]=useState(null),[inventory,setInventory]=useState(null),[company,setCompany]=useState(""),[date,setDate]=useState(""),[preview,setPreview]=useState(null),[reuse,setReuse]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 async function select(selected){
  if(!selected)return;setFile(selected);setInventory(null);setCompany("");setDate("");setPreview(null);setComparison(null);setComparisonId("");setReuse(false);setBusy(true);setError("");setMessage("");
  const companies=new Map();
  try{
    const result=await readPontualTripFile(selected,r=>{if(!companies.has(r.company))companies.set(r.company,new Map());const dates=companies.get(r.company);dates.set(r.date,(dates.get(r.date)||0)+1);},p=>setMessage("Analisando arquivo · "+p+"%"));
    setInventory({result,companies});setMessage(fmt(result.records)+" viagens reconhecidas · "+fmt(companies.size)+" empresas no arquivo · "+fmt(result.invalid)+" registros rejeitados.");
    if(companies.size===1){const [c,dates]=companies.entries().next().value;setCompany(c);if(dates.size===1)setDate(dates.keys().next().value);}
  }catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 async function inspect(){
  if(!file||!company||!date)return;setBusy(true);setError("");setMessage("");setPreview(null);setComparison(null);const rows=[];
  try{const result=await readPontualTripFile(file,r=>{if(r.company===company&&r.date===date)rows.push(r);},p=>setMessage("Preparando a seleção · "+p+"%"));
    if(!rows.length)throw new Error("Nenhuma viagem para a empresa e data escolhidas.");
    const groups=groupPontualDay(rows);setPreview(groups);setReuse(false);setMessage(fmt(groups.tripCount)+" viagens em "+fmt(groups.tables.length)+" tabelas · "+fmt(groups.duplicates)+" duplicidades exatas ignoradas · "+fmt(result.invalid)+" registros rejeitados no arquivo.");
  }catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 async function compare(){
  if(!preview||!comparisonId)return;setBusy(true);setError("");
  try{const previous=await loadTables(comparisonId);setComparison(compareOsoProgramming(previous,preview.tables));}
  catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 async function commit(){
  if(!preview||busy||preview.sourceConflicts)return;
  if(inventory?.result.invalid&&!window.confirm("Há registros rejeitados no arquivo. Importar somente os registros interpretados?"))return;
  if(!window.confirm("Importar "+fmt(preview.tables.length)+" tabelas de "+company+" em "+dateLabel(date)+" para o tipo de dia "+model.dayTypeCode+"? Nenhum realizado ou pagamento será registrado."))return;
  setBusy(true);setError("");setMessage("");const total={created:0,skipped:0,conflicts:0};let processed=0;
  const source={company,date,fileName:file.name};
  try{
    for(let i=0;i<preview.tables.length;i+=10){
      const rows=preview.tables.slice(i,i+10).map(t=>({sourceKey:t.sourceKey,oso:t.oso,tableCode:t.tableCode,vehicleType:t.vehicleType,vehiclePrefix:reuse?t.suggestedVehicle:"",vehicleReview:reuse&&!t.suggestedVehicle&&t.prefixes.length>0,notes:"",active:true,movements:t.movements}));
      const result=await call("scaleImportTables",{modelId:model.id,source,rows});for(const k of Object.keys(total))total[k]+=result[k]||0;
      processed=Math.min(i+10,preview.tables.length);setMessage("Processadas "+fmt(processed)+"/"+fmt(preview.tables.length)+" · novas "+fmt(total.created)+" · existentes "+fmt(total.skipped)+" · conflitos "+fmt(total.conflicts));
    }
    await onImported();setPreview(null);
  }catch(cause){setError((cause.message||"Falha")+" · "+processed+" tabelas processadas. Reimporte a mesma empresa e dia para retomar sem duplicar.");}finally{setBusy(false);}
 }
 const dates=inventory?.companies.get(company);
 return <Card title="Importar programação do Pontual (CSV)" description="Utilize exportações com ou sem operação. Somente as partidas, chegadas programadas e informações de planejamento serão aproveitadas." defaultOpen={false}>
  <div className="space-y-3"><Notice error={error} message={message}/><p className="text-sm">Tipo de dia do modelo: <strong>{model.dayTypeCode} · {model.dayTypeName}</strong>{model.importReference&&<> · referência importada: {model.importReference.company} · {dateLabel(model.importReference.date)}</>}</p>
   <Field label="Arquivo CSV do Pontual"><input type="file" accept=".csv,text/csv" disabled={busy||model.active===false} onChange={e=>{void select(e.target.files?.[0]);e.target.value="";}}/></Field>
   {inventory&&<><div className="grid gap-2 sm:grid-cols-2"><Control label="Empresa no arquivo" required disabled={busy} value={company} onChange={v=>{setCompany(v);setDate("");setPreview(null);}} options={[["","Selecione"],...[...inventory.companies.keys()].sort().map(v=>[v,v])]}/><Control label="Dia de referência no arquivo" required disabled={busy} value={date} onChange={v=>{setDate(v);setPreview(null);}} options={[["","Selecione"],...[...(dates||new Map()).entries()].sort().map(([v,n])=>[v,dateLabel(v)+" · "+fmt(n)+" viagens"])]}/></div>
    <p className="text-xs text-slate-500">{inventory.result.hasVehicle?"Coluna de associação de veículo disponível.":"Arquivo sem associação de veículos."} {inventory.result.hasOperation?"Dados de realização detectados; não serão convertidos em operação da nova escala.":"Sem dados de operação identificados."}</p>
    <Button type="button" secondary onClick={inspect} disabled={busy||!company||!date||model.active===false}>Preparar tabelas do dia</Button></>}
   {preview&&<><div className="grid grid-cols-2 lg:grid-cols-4 gap-2"><Metric label="Viagens" value={fmt(preview.tripCount)}/><Metric label="Tabelas" value={fmt(preview.tables.length)}/><Metric label="Prefixo estável" value={fmt(preview.stableVehicles)}/><Metric label="Múltiplos prefixos" value={fmt(preview.mixedVehicles)}/></div>
    {preview.sourceConflicts>0&&<p role="alert" className="text-sm text-red-700">{preview.sourceConflicts} partidas com dados divergentes para a mesma identificação. Revise o arquivo antes de importar.</p>}
    {preview.missingTable>0&&<p className="text-sm text-amber-700 dark:text-amber-300">{preview.missingTable} tabela(s) sem OSO ou número informado serão mantidas para revisão.</p>}
    <Field label="Reaproveitar prefixo de veículo como padrão?"><select value={reuse?"yes":"no"} onChange={e=>setReuse(e.target.value==="yes")} disabled={busy||!inventory.result.hasVehicle}><option value="no">Não · deixar veículos em branco</option><option value="yes">Sim · apenas quando todas as viagens têm o mesmo prefixo</option></select></Field>
    <div className="max-h-56 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>OSO</th><th>Tabela</th><th>Linhas</th><th>Viagens</th><th>Prefixos observados</th></tr></thead><tbody>{preview.tables.slice(0,30).map(t=><tr key={t.sourceKey} className="border-t border-slate-200 dark:border-slate-700"><td>{t.oso||"—"}</td><td>{t.tableCode||"Revisar"}</td><td>{t.lineCount}</td><td>{t.movements.length}</td><td>{reuse&&t.suggestedVehicle?t.suggestedVehicle:t.prefixes.length>1?t.prefixes.join(", ")+" · revisar":t.prefixes[0]||"—"}</td></tr>)}</tbody></table><p className="p-2 text-xs text-slate-500">Prévia das primeiras 30 tabelas; todas as selecionadas serão importadas.</p></div>
    <div className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700"><strong>Comparar OSOs com modelo anterior (opcional)</strong>
      <div className="flex flex-wrap items-end gap-2"><div className="flex-1 min-w-48"><Control label="Modelo de referência" value={comparisonId} onChange={v=>{setComparisonId(v);setComparison(null);}} options={[["","Selecione"],...models.filter(m=>m.id!==model.id).map(m=>[m.id,m.name+" · "+m.dayTypeCode])]}/></div><Button type="button" secondary disabled={busy||!comparisonId} onClick={compare}>Comparar programação</Button></div>
      {comparison&&<><div className="grid grid-cols-2 lg:grid-cols-4 gap-2"><Metric label="OSOs novas" value={comparison.added.length}/><Metric label="Ausentes no novo dia" value={comparison.absent.length}/><Metric label="Programação igual" value={comparison.same.length}/><Metric label="Mesmo código, programação diferente" value={comparison.changed.length}/></div>{[["Novas",comparison.added],["Ausentes",comparison.absent],["Alteradas",comparison.changed]].filter(([,items])=>items.length).map(([label,items])=><p className="text-sm" key={label}>{label}: {items.slice(0,30).join(", ")}{items.length>30?"…":""}</p>)}<p className="text-xs text-slate-500">A comparação ignora prefixos e classificação manual de KM. Não substitui ou exclui OSOs automaticamente.</p></>}
    </div>
    <Button type="button" disabled={busy||model.active===false||!!preview.sourceConflicts} onClick={commit}>Importar {fmt(preview.tables.length)} tabelas para o modelo</Button></>}
   {busy&&<p className="text-sm text-slate-500" role="status">Processando… mantenha esta tela aberta.</p>}
  </div>
 </Card>;
}
function tableDraft(row){return {...newTable(),...row,movements:(row.movements||[]).map(m=>({...m,start:minuteClock(m.startMinute),end:minuteClock(m.endMinute),km:m.km??""}))};}
function movementValue(m){
 const startMinute=clockMinute(m.start),endMinute=m.end?clockMinute(m.end):null;
 if(startMinute===null||(m.end&&endMinute===null))throw new Error("Informe horários no formato HH:MM (até 47:59 para dia seguinte).");
 return {kind:m.kind,accounting:m.accounting,tripType:m.tripType,lineCode:m.lineCode,itineraryCode:m.itineraryCode,origin:m.origin,destination:m.destination,startMinute,endMinute,km:numeric(m.km),notes:m.notes};
}
function TableEditor({tables,save,disabled,workRule,config,model}){
 const [draft,setDraft]=useState(newTable),[editing,setEditing]=useState(""),[query,setQuery]=useState(""),[page,setPage]=useState(0),[error,setError]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const set=(k,v)=>setDraft(d=>({...d,[k]:v}));
 const setMove=(i,k,v)=>setDraft(d=>({...d,movements:d.movements.map((m,n)=>i===n?{...m,[k]:v}:m)}));
 const filtered=useMemo(()=>tables.filter(t=>[t.oso,t.tableCode,t.vehiclePrefix,t.vehicleType,...t.movements.map(m=>m.lineCode)].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.oso.localeCompare(b.oso,"pt-BR",{numeric:true})||a.tableCode.localeCompare(b.tableCode,"pt-BR",{numeric:true})),[query,tables]);
 const stats=useMemo(()=>movementSummary(draft.movements.map(m=>({...m,startMinute:clockMinute(m.start)??0,endMinute:clockMinute(m.end),km:numeric(m.km)})).filter(m=>m.km==null||Number.isFinite(m.km))),[draft.movements]);
 const issues=scaleIssues("tables",{...draft,movements:draft.movements.map(m=>({...m,startMinute:clockMinute(m.start),endMinute:clockMinute(m.end),km:numeric(m.km)}))},config,model);const at=field=>issues.filter(i=>i.field===field);
 function edit(row){setDraft(tableDraft(row));setEditing(row.id);setError("");setMessage("");}
 function reset(){setDraft(newTable());setEditing("");setError("");setMessage("");}
 async function submit(e){
  e.preventDefault();setBusy(true);setError("");setMessage("");
  try{const record={oso:draft.oso,tableCode:draft.tableCode,vehiclePrefix:draft.vehiclePrefix,vehicleType:draft.vehicleType,vehicleReview:draft.vehicleReview,notes:draft.notes,active:draft.active,movements:draft.movements.map(movementValue)};const result=await save("tables",editing,record);setEditing(result.id);setMessage("Tabela salva.");}catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 return <div className="space-y-3">
  <Card title="Tabelas de carro" defaultOpen><div className="space-y-3"><Control label="Pesquisar por OSO, tabela, linha ou prefixo" value={query} onChange={v=>{setQuery(v);setPage(0);}}/><div className="flex justify-between items-center"><p className="text-sm text-slate-500">{fmt(filtered.length)} tabelas encontradas</p><Button type="button" onClick={reset} secondary disabled={disabled}>Nova tabela manual</Button></div>
   <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>OSO</th><th>Tabela</th><th>Prefixo padrão</th><th>Movimentos</th><th>KM conhecido</th><th>Situação</th><th></th></tr></thead><tbody>{filtered.slice(page*20,(page+1)*20).map(t=><tr key={t.id} className="border-t border-slate-200 dark:border-slate-700"><td>{t.oso||"—"}</td><td>{t.tableCode||"Revisar"}</td><td>{t.vehiclePrefix||"—"}{t.vehicleReview?" · revisar":""}</td><td>{t.movements.length}</td><td>{fmt(movementSummary(t.movements).total)}</td><td>{t.active===false?"Arquivada":t.needsTableReview?"Revisar":scaleIssues("tables",t,config,model).some(i=>i.level==="required")?"Pendência obrigatória":scaleIssues("tables",t,config,model).length?"Com alertas":"Planejada"}</td><td><Button type="button" secondary onClick={()=>edit(t)}>Editar</Button></td></tr>)}</tbody></table></div>
   {filtered.length>20&&<div className="flex items-center justify-between"><Button type="button" secondary disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</Button><span>{page+1} / {Math.ceil(filtered.length/20)}</span><Button type="button" secondary disabled={(page+1)*20>=filtered.length} onClick={()=>setPage(p=>p+1)}>Próxima</Button></div>}</div></Card>
  <Card title={editing?"Editar tabela · "+(draft.tableCode||"a revisar"):"Nova tabela manual"} defaultOpen><form className="space-y-3" onSubmit={submit}><Notice error={error} message={message}/><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Control issues={at("oso")} label="OSO" value={draft.oso} onChange={v=>set("oso",v)}/><Control issues={at("tableCode")} label="Número/nome da tabela" required={draft.active!==false} value={draft.tableCode} onChange={v=>set("tableCode",v)}/><Control issues={at("vehiclePrefix")} label="Prefixo padrão (opcional)" value={draft.vehiclePrefix} onChange={v=>{set("vehiclePrefix",v);if(v.trim())set("vehicleReview",false);}}/><Control label="Tipo de veículo" value={draft.vehicleType} onChange={v=>set("vehicleType",v)}/></div><Control label="Observação" value={draft.notes} onChange={v=>set("notes",v)}/>
   <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"><Metric label="KM conhecido" value={fmt(stats.total)}/><Metric label="A classificar" value={fmt(stats.unclassified)}/><Metric label="Operacional" value={fmt(stats.commercial)}/><Metric label="KM ocioso" value={fmt(stats.idle)}/><Metric label="Pleno voo" value={fmt(stats.pleno_voo)}/><Metric label="Sem KM" value={stats.unknownKm}/></div>
   <p className="text-sm text-slate-500">Viagens circulares: {stats.circular} · trechos ida/volta: {stats.directional} · sem formato classificado: {stats.unknownTripType}{workRule? " · equivalentes classificadas: "+fmt(stats.circular*workRule.circularTripWeight+stats.directional*workRule.directionTripWeight):" · configure os pesos por vigência para calcular equivalência"}.</p>
   {draft.vehicleReview&&<label className="text-sm text-amber-700"><input type="checkbox" checked={draft.vehicleReview} onChange={e=>set("vehicleReview",e.target.checked)}/> Associação histórica variável · revisar prefixo</label>}
   {stats.gapCount>0&&<p className="text-xs text-slate-500">{stats.gapCount} intervalos entre movimentos, totalizando {dayMinutes(stats.gapMinutes)}. Podem representar parada ou deslocamento; confirme antes de classificar.</p>}
   {stats.overlaps>0&&<p className="text-sm text-amber-600">{stats.overlaps} sobreposição(ões) indicada(s) nos horários. Revise a programação.</p>}<p className="text-xs text-slate-500">Use 24:30 para 00:30 do dia seguinte. Movimentos sem monitoramento devem ser acrescentados manualmente; o sistema não presume sua distância ou classificação.</p>
   {draft.movements.map((m,i)=><fieldset key={i} className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700"><legend className="font-semibold text-sm px-1">Movimento {i+1} · {labelOf(MOVEMENT_TYPES,m.kind)}</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
    <Control label="Movimento" value={m.kind} onChange={v=>setMove(i,"kind",v)} options={MOVEMENT_TYPES}/><Control label="Classificação de KM" value={m.accounting} options={ACCOUNTING_TYPES} onChange={v=>setMove(i,"accounting",v)}/>
    {m.kind==="service"&&<><Control label="Linha" required value={m.lineCode} onChange={v=>setMove(i,"lineCode",v)}/><Control label="Itinerário" required value={m.itineraryCode} onChange={v=>setMove(i,"itineraryCode",v)}/><Control label="Formato da viagem" value={m.tripType} onChange={v=>setMove(i,"tripType",v)} options={TRIP_TYPES}/></>}
    <Control issues={at("movements."+i+".start")} label="Partida (HH:MM)" required value={m.start} onChange={v=>setMove(i,"start",v)} placeholder="05:30"/><Control issues={at("movements."+i+".end")} label="Chegada (HH:MM)" value={m.end} onChange={v=>setMove(i,"end",v)} placeholder="06:45"/><Control issues={at("movements."+i+".km")} label="KM" type="number" min={0} step="0.001" value={m.km} onChange={v=>setMove(i,"km",v)}/><Control label="Origem" value={m.origin} onChange={v=>setMove(i,"origin",v)}/><Control label="Destino" value={m.destination} onChange={v=>setMove(i,"destination",v)}/><Control label="Observações" value={m.notes} onChange={v=>setMove(i,"notes",v)}/>
    <div className="self-end"><Button type="button" secondary disabled={disabled} onClick={()=>setDraft(d=>({...d,movements:d.movements.filter((_,n)=>n!==i)}))}>Remover movimento</Button></div></div></fieldset>)}
   <div className="flex flex-wrap items-center gap-2"><Button type="button" secondary disabled={disabled||draft.movements.length>=250} onClick={()=>setDraft(d=>({...d,movements:[...d.movements,{...newMove(),start:d.movements.at(-1)?.end||""}]}))}>Adicionar movimento</Button><Button disabled={disabled||busy||issues.some(i=>i.level==="required")}>Salvar tabela</Button>{editing&&<Button type="button" secondary onClick={reset}>Nova tabela</Button>}{editing&&<label className="text-sm"><input type="checkbox" checked={draft.active!==false} onChange={e=>set("active",e.target.checked)}/> Ativa</label>}</div>
  </form></Card>
 </div>;
}
function WorkerFields({draft,set,config,employees,employeeCursor,loadEmployees,loading,at=()=>[]}){
 const [search,setSearch]=useState("");
 const choices=useMemo(()=>{
  const q=search.toLowerCase().trim();
  const a=employees.filter(e=>e.active!==false&&[e.employeeCode,e.name].join(" ").toLowerCase().includes(q)).slice(0,100);
  const current=employees.find(e=>e.id===draft.employeeId);if(current&&!a.some(e=>e.id===current.id))a.unshift(current);
  return [["","Sem vínculo / preencher referência manual"],...a.map(e=>[e.id,[e.employeeCode,e.name].filter(Boolean).join(" · ")])];
 },[employees,draft.employeeId,search]);
 const groups=[["","Sem grupo"],...config.groups.map(g=>[g.code,g.code+" · "+g.name])];
 if(draft.groupCode&&!groups.some(([v])=>v===draft.groupCode))groups.push([draft.groupCode,draft.groupCode+" (legado)"]);
 return <><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
   <Control label="Função" value={draft.role} onChange={v=>set("role",v)} options={employeeRoleChoices}/><Control label="Categoria da equipe" value={draft.workerType} options={WORKER_TYPES} onChange={v=>set("workerType",v)}/><Control issues={at("groupCode")} label="Grupo de escala" value={draft.groupCode} options={groups} onChange={v=>set("groupCode",v)}/>
   <Control label="Pesquisar colaborador" value={search} onChange={setSearch} placeholder="Matrícula ou nome"/>
   <Control label="Colaborador cadastrado" value={draft.employeeId} options={choices} onChange={v=>{const employee=employees.find(e=>e.id===v);set("employeeId",v);if(employee){set("employeeCode",employee.employeeCode||"");set("employeeName",employee.name||"");}}}/>
   {employeeCursor&&<div className="self-end"><Button type="button" secondary disabled={loading} onClick={loadEmployees}>Carregar todos os colaboradores</Button></div>}
   <Control issues={at("employeeCode")} label="Matrícula de referência" value={draft.employeeCode} onChange={v=>set("employeeCode",v)} disabled={!!draft.employeeId}/><Control label="Nome de referência" value={draft.employeeName} onChange={v=>set("employeeName",v)} disabled={!!draft.employeeId}/>
 </div><p className="text-xs text-slate-500">Colaborador vinculado usa a ficha da empresa. Enquanto os cadastros não forem importados, a referência manual permite planejar sem criar credenciais.</p></>;
}
const dutyDraft=row=>({...newDuty(),...row,segments:row.segments.map(s=>({...s,start:minuteClock(s.startMinute),end:minuteClock(s.endMinute)}))});
const segmentValue=s=>({startMinute:clockMinute(s.start),endMinute:clockMinute(s.end),tableId:s.tableId,label:s.label});
function DutyEditor({duties,tables,config,workRule,model,save,employees,employeeCursor,loadEmployees,employeeLoading,disabled}){
 const [draft,setDraft]=useState(newDuty),[editing,setEditing]=useState(""),[query,setQuery]=useState(""),[page,setPage]=useState(0),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const filtered=duties.filter(d=>[d.code,d.name,d.employeeCode,d.employeeName,d.groupCode,d.workerType].join(" ").toLowerCase().includes(query.toLowerCase()));
 const summary=dutySummary({...draft,segments:draft.segments.map(segmentValue)},config,workRule?.normalMinutes??null,model.dayTypeId);
 const range=scaleRange(config,model.dayTypeId,model.dayTypeCode),parity=expectedTurn(draft.code,range);
 const issues=scaleIssues("duties",{...draft,segments:draft.segments.map(segmentValue)},config,model,workRule?.normalMinutes??null),at=field=>issues.filter(i=>i.field===field);
 const set=(k,v)=>setDraft(d=>({...d,[k]:v}));
 const changeType=v=>setDraft(d=>{
   if(v==="extra"){const segments=[d.segments[0]||newSegment(),d.segments[1]||newSegment()].map((s,i)=>({...s,label:i===0?config.extra.firstSuffix:config.extra.secondSuffix}));return {...d,dutyType:v,segments};}return {...d,dutyType:v};
 });
 const setSegment=(i,k,v)=>setDraft(d=>({...d,segments:d.segments.map((s,n)=>n===i?{...s,[k]:v}:s)}));
 const reset=()=>{setDraft(newDuty());setEditing("");setError("");setMessage("");};
 async function submit(e){
  e.preventDefault();setBusy(true);setError("");setMessage("");
  try{
    const {employeeId,employeeCode,employeeName,role,workerType,groupCode,code,name,dutyType,notes,active}=draft,segments=draft.segments.map(segmentValue);
    if(segments.some(s=>s.startMinute===null||s.endMinute===null))throw new Error("Informe início e fim válidos em todas as pegadas.");
    const result=await save("duties",editing,{employeeId,employeeCode,employeeName,role,workerType,groupCode,code,name,dutyType,notes,active,segments});setEditing(result.id);setMessage("Jornada salva.");
  }catch(cause){setError(cause.message);}finally{setBusy(false);}
 }
 return <div className="space-y-3"><Card title="Jornadas da escala" defaultOpen><div className="space-y-3"><Control label="Pesquisar escala, grupo ou colaborador" value={query} onChange={v=>{setQuery(v);setPage(0);}}/><div className="flex justify-between items-center"><p className="text-sm text-slate-500">{fmt(filtered.length)} jornadas</p><Button type="button" secondary disabled={disabled} onClick={reset}>Nova jornada</Button></div><div className="overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Escala</th><th>Tipo</th><th>Função</th><th>Colaborador</th><th>Grupo</th><th>Horas trabalhadas</th><th></th></tr></thead><tbody>{filtered.slice(page*30,(page+1)*30).map(d=><tr key={d.id} className="border-t border-slate-200 dark:border-slate-700"><td>{d.code} {d.active===false?"(arquivada)":""}</td><td>{d.dutyType==="extra"?"Carro extra":"Normal"}</td><td>{labelOf(employeeRoleChoices,d.role)}</td><td>{[d.employeeCode,d.employeeName].filter(Boolean).join(" · ")||"Não atribuído"}</td><td>{d.groupCode||"—"}</td><td>{dayMinutes(dutySummary(d,config,workRule?.normalMinutes,model.dayTypeId).work)}</td><td><Button type="button" secondary onClick={()=>{setDraft(dutyDraft(d));setEditing(d.id);setMessage("");setError("");}}>Editar</Button></td></tr>)}</tbody></table></div>
   {filtered.length>30&&<div className="flex justify-between items-center"><Button type="button" secondary disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</Button><span>{page+1}/{Math.ceil(filtered.length/30)}</span><Button secondary type="button" disabled={(page+1)*30>=filtered.length} onClick={()=>setPage(p=>p+1)}>Próxima</Button></div>}</div></Card>
  <Card title={editing?"Editar jornada · "+draft.code:"Nova jornada do funcionário"} defaultOpen><form className="space-y-3" onSubmit={submit}><Notice error={error} message={message}/>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Control issues={at("code")} label="Número/nome da escala" required value={draft.code} onChange={v=>set("code",v)}/><Control label="Descrição" value={draft.name} onChange={v=>set("name",v)}/><Control label="Tipo de jornada" value={draft.dutyType} onChange={changeType} options={[["normal","Normal"],["extra","Carro extra · duas pegadas"]]}/></div>
   {range&&<p className="text-xs text-slate-500">Faixa para este tipo de dia: {range.from}–{range.to}{parity?" · Turno indicado pela paridade configurada: "+parity:""}.</p>}
   <WorkerFields at={at} draft={draft} set={set} config={config} employees={employees} employeeCursor={employeeCursor} loadEmployees={loadEmployees} loading={employeeLoading}/>
   <p className="text-sm text-slate-500">Cada pegada possui horário e tabela próprios. Horários após meia-noite podem ser informados como 24:10, 25:00 etc.</p>
   {draft.segments.map((s,i)=><fieldset key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="font-semibold text-sm px-1">Pegada {i+1} {s.label&&" · "+(draft.code||"")+s.label}</legend><div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-4">
     <Control issues={at("segments."+i+".label")} label="Identificação/sufixo" value={s.label} onChange={v=>setSegment(i,"label",v)}/><Control issues={at("segments."+i+".tableId")} label="Tabela de carro" value={s.tableId} onChange={v=>setSegment(i,"tableId",v)} options={tableOptions(tables)}/><Control issues={at("segments."+i+".start")} label="Início HH:MM" required value={s.start} onChange={v=>setSegment(i,"start",v)}/><Control label="Fim HH:MM" required value={s.end} onChange={v=>setSegment(i,"end",v)}/>
     {draft.dutyType==="normal"&&draft.segments.length>1&&<Button type="button" secondary onClick={()=>setDraft(d=>({...d,segments:d.segments.filter((_,n)=>n!==i)}))}>Remover pegada</Button>}</div></fieldset>)}
   {draft.dutyType==="normal"&&draft.segments.length<6&&<Button type="button" secondary onClick={()=>setDraft(d=>({...d,segments:[...d.segments,newSegment()]}))}>Adicionar pegada</Button>}
   <div className="grid grid-cols-2 lg:grid-cols-5 gap-2"><Metric label="Trabalhado" value={dayMinutes(summary.work)}/><Metric label="Intervalos" value={dayMinutes(summary.interval)}/><Metric label="Amplitude" value={dayMinutes(summary.span)}/><Metric label="Jornada de referência" value={summary.target==null?"Não configurada":dayMinutes(summary.target)}/><Metric label="Excedente indicativo" value={summary.excess==null?"—":dayMinutes(summary.excess)}/></div>
   {issues.map((w,i)=><p key={i} className={"text-sm "+(w.level==="required"?"text-red-600":"text-amber-700 dark:text-amber-300")}>{w.level==="required"?"Obrigatório: ":"Atenção: "}{w.message}</p>)}
   <Control label="Observações" value={draft.notes} onChange={v=>set("notes",v)}/><div className="flex items-center gap-3"><Button disabled={busy||disabled||issues.some(i=>i.level==="required")}>Salvar jornada</Button>{editing&&<><Button type="button" secondary onClick={reset}>Nova jornada</Button><label className="text-sm"><input type="checkbox" checked={draft.active!==false} onChange={e=>set("active",e.target.checked)}/> Ativa</label></>}</div>
   <p className="text-xs text-slate-500">A referência normal vem da configuração de jornada aplicável ao início da vigência do modelo. Excedente e intervalo são apenas indicadores de planejamento, não folha de pagamento.</p>
  </form></Card>
 </div>;
}
function StaffEditor({staff,config,save,employees,employeeCursor,loadEmployees,employeeLoading,disabled}){
 const [draft,setDraft]=useState(newStaff),[editing,setEditing]=useState(""),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[query,setQuery]=useState(""),[page,setPage]=useState(0);
 const set=(k,v)=>setDraft(d=>({...d,[k]:v}));const filtered=staff.filter(r=>[r.employeeCode,r.employeeName,r.groupCode,r.workerType,r.availability,r.offTypeCode].join(" ").toLowerCase().includes(query.toLowerCase()));
 const reset=()=>{setDraft(newStaff());setEditing("");setError("");setMessage("");};
 async function submit(e){e.preventDefault();setBusy(true);setError("");setMessage("");try{
  const {employeeId,employeeCode,employeeName,role,workerType,groupCode,availability,offTypeCode,from,to,notes,active}=draft;
  const result=await save("staff",editing,{employeeId,employeeCode,employeeName,role,workerType,groupCode,availability,offTypeCode,from,to,notes,active});setEditing(result.id);setMessage("Quadro de equipe salvo.");
 }catch(cause){setError(cause.message);}finally{setBusy(false);}}
 const off=[["","Sem tipo de folga"],...config.offTypes.map(t=>[t.code,t.code+" · "+t.name])];
 if(draft.offTypeCode&&!off.some(([v])=>v===draft.offTypeCode))off.push([draft.offTypeCode,draft.offTypeCode+" (legado)"]);
 return <div className="space-y-3"><Card title="Quadro de equipe e folgas" defaultOpen><div className="space-y-3"><Control label="Pesquisar equipe, grupo ou matrícula" value={query} onChange={v=>{setQuery(v);setPage(0);}}/><div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{WORKER_TYPES.map(([v,l])=><Metric key={v} label={l} value={staff.filter(s=>s.active!==false&&s.workerType===v).length}/>)}</div><div className="overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Colaborador</th><th>Grupo</th><th>Categoria</th><th>Situação</th><th>Período</th><th></th></tr></thead><tbody>{filtered.slice(page*30,(page+1)*30).map(r=><tr key={r.id} className="border-t border-slate-200 dark:border-slate-700"><td>{[r.employeeCode,r.employeeName].filter(Boolean).join(" · ")}</td><td>{r.groupCode||"—"}</td><td>{labelOf(WORKER_TYPES,r.workerType)}</td><td>{labelOf(AVAILABILITY_TYPES,r.availability)} {r.offTypeCode||""} {r.active===false?"(arquivado)":""}</td><td>{dateLabel(r.from)} – {dateLabel(r.to)}</td><td><Button secondary type="button" onClick={()=>{setDraft({...newStaff(),...r});setEditing(r.id);setError("");setMessage("");}}>Editar</Button></td></tr>)}</tbody></table></div>
 {filtered.length>30&&<div className="flex justify-between items-center"><Button secondary type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</Button><span>{page+1}/{Math.ceil(filtered.length/30)}</span><Button secondary type="button" disabled={(page+1)*30>=filtered.length} onClick={()=>setPage(p=>p+1)}>Próxima</Button></div>}</div></Card>
 <Card title={editing?"Editar membro da equipe":"Planejar equipe, folguista, ferista ou reserva"} defaultOpen><form className="space-y-3" onSubmit={submit}><Notice error={error} message={message}/><WorkerFields draft={draft} set={set} config={config} employees={employees} employeeCursor={employeeCursor} loadEmployees={loadEmployees} loading={employeeLoading}/>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Control label="Disponibilidade" value={draft.availability} options={AVAILABILITY_TYPES} onChange={v=>set("availability",v)}/><Control label="Tipo de folga" value={draft.offTypeCode} options={off} onChange={v=>set("offTypeCode",v)}/><Control label="Data inicial" type="date" value={draft.from} onChange={v=>set("from",v)}/><Control label="Data final" type="date" value={draft.to} onChange={v=>set("to",v)}/></div>
  <Control label="Observações" value={draft.notes} onChange={v=>set("notes",v)}/><div className="flex flex-wrap items-center gap-3"><Button disabled={busy||disabled}>Salvar membro da equipe</Button><Button type="button" secondary onClick={reset}>Novo membro</Button>{editing&&<label className="text-sm"><input type="checkbox" checked={draft.active!==false} onChange={e=>set("active",e.target.checked)}/> Ativo</label>}</div><p className="text-xs text-slate-500">Este cadastro auxilia o planejamento de folgas e coberturas. Substituição automática diante de férias, escala mensal e controle de limite de horas dependem das regras reais da empresa.</p>
 </form></Card></div>;
}
export function TransportScaleWorkspace({api,tenantId,days,employees,employeeCursor,loadEmployees,employeeLoading,canConfigure=false}){
 const [models,setModels]=useState([]),[modelCursor,setModelCursor]=useState(""),[model,setModel]=useState(null),[draft,setDraft]=useState(newModel),[editing,setEditing]=useState(""),[config,setConfig]=useState(DEFAULT_SCALE_CONFIG),[configRevision,setConfigRevision]=useState(0),[workRule,setWorkRule]=useState(null),[tables,setTables]=useState([]),[duties,setDuties]=useState([]),[staff,setStaff]=useState([]),[tab,setTab]=useState("tables"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const call=useCallback(async(action,data={})=>(await api({action,tenantId,...data})).data,[api,tenantId]);
 const loadModels=useCallback(async()=>{const result=await call("scaleListModels");setModels(result.rows||[]);setModelCursor(result.nextCursor||"");},[call]);
 const loadConfig=useCallback(async()=>{const result=await call("scaleGetConfig");setConfig(result.record||DEFAULT_SCALE_CONFIG);setConfigRevision(r=>r+1);},[call]);
 useEffect(()=>{let cancelled=false;const timer=window.setTimeout(()=>{void Promise.all([loadModels(),loadConfig()]).catch(cause=>{if(!cancelled)setError(cause.message);});},0);return()=>{cancelled=true;window.clearTimeout(timer);};},[loadModels,loadConfig]);
 const loadAll=useCallback(async(id,kind)=>{
  let cursor="",result=[];
  do{const page=await call("scaleListRecords",{modelId:id,kind,cursor});result=[...result,...page.rows];cursor=page.nextCursor||"";if(result.length>20000)throw new Error("Modelo muito grande para carregamento nesta tela.");}while(cursor);
  return result;
 },[call]);
 const refreshSelected=useCallback(async id=>{
  const [context,t,d,s]=await Promise.all([call("scaleModelContext",{modelId:id}),loadAll(id,"tables"),loadAll(id,"duties"),loadAll(id,"staff")]);
  setModel(context.model);setConfig(context.config||DEFAULT_SCALE_CONFIG);setWorkRule(context.workRule);setTables(t);setDuties(d);setStaff(s);
 },[call,loadAll]);
 async function open(id){setBusy(true);setError("");setMessage("");try{await refreshSelected(id);setTab("tables");}catch(cause){setError(cause.message);}finally{setBusy(false);}}
 async function more(){setBusy(true);setError("");try{const result=await call("scaleListModels",{cursor:modelCursor});setModels(m=>[...m,...result.rows]);setModelCursor(result.nextCursor||"");}catch(cause){setError(cause.message);}finally{setBusy(false);}}
 async function saveModel(e){e.preventDefault();setBusy(true);setError("");setMessage("");try{
  const result=await call("scaleSaveModel",{id:editing||undefined,record:draft});setDraft(newModel());setEditing("");await loadModels();await refreshSelected(result.id);setTab("tables");setMessage("Modelo salvo.");
 }catch(cause){setError(cause.message);}finally{setBusy(false);}}
 async function saveRecord(kind,id,record){
  const result=await call("scaleSaveRecord",{kind,modelId:model.id,id:id||undefined,record});const rows=await loadAll(model.id,kind);
  if(kind==="tables")setTables(rows);else if(kind==="duties")setDuties(rows);else setStaff(rows);
  return result;
 }
 const set=(k,v)=>setDraft(d=>({...d,[k]:v}));
 const activeTables=tables.filter(t=>t.active!==false);
 const modelKm=activeTables.reduce((acc,t)=>{const m=movementSummary(t.movements);for(const k of Object.keys(acc))acc[k]+=m[k];return acc;},{total:0,unclassified:0,idle:0,pleno_voo:0,unknownKm:0});
 return <div className="space-y-4">
  <Card title="Planejamento de escala" description="Modelos por tipo de dia e jornada. Nenhum modelo é operação diária ou folha de pagamento até futura homologação e publicação." defaultOpen>
   <div className="space-y-3"><Notice error={error} message={message}/>
   {!days.some(d=>d.active!==false)&&<p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">Cadastre primeiro um tipo de dia no Planejamento (DU, SAB, DOM, atípico ou a nomenclatura da empresa).</p>}
   <form onSubmit={saveModel} className="space-y-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <Control label="Número/nome do modelo de escala" required value={draft.name} onChange={v=>set("name",v)} placeholder="SAB - Atípico"/>
    <Control label="Tipo de dia" required value={draft.dayTypeId} onChange={v=>set("dayTypeId",v)} options={dayOptions(days)}/>
    <Control label="Início da vigência" type="date" value={draft.validFrom} onChange={v=>set("validFrom",v)}/><Control label="Fim da vigência" type="date" value={draft.validTo} onChange={v=>set("validTo",v)}/>
   </div><Control label="Observações" value={draft.notes} onChange={v=>set("notes",v)}/><div className="flex flex-wrap items-center gap-2"><Button disabled={busy||!days.some(d=>d.active!==false)}>{editing?"Salvar modelo":"Criar modelo"}</Button>{editing&&<><Button type="button" secondary onClick={()=>{setDraft(newModel());setEditing("");}}>Cancelar edição</Button><label className="text-sm"><input type="checkbox" checked={draft.active!==false} onChange={e=>set("active",e.target.checked)}/> Ativo</label></>}<Button secondary type="button" disabled={busy} onClick={()=>{void loadModels().catch(cause=>setError(cause.message));}}>Atualizar modelos</Button></div></form>
   {models.length>0&&<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{models.map(m=><article key={m.id} className={("rounded-xl border p-3 space-y-2 ")+(model?.id===m.id?"border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20":"border-slate-200 dark:border-slate-700")}><div><strong>{m.name}</strong><p className="text-xs text-slate-500">{m.dayTypeCode} · {m.dayTypeName} · {dateLabel(m.validFrom)} {m.active===false?" · arquivado":""}</p>{m.importReference&&<p className="text-xs text-slate-500">CSV: {m.importReference.company} · {dateLabel(m.importReference.date)}</p>}</div><div className="flex gap-2"><Button type="button" secondary disabled={busy} onClick={()=>open(m.id)}>Abrir</Button><Button type="button" secondary disabled={busy} onClick={()=>{setDraft({...newModel(),name:m.name,dayTypeId:m.dayTypeId,validFrom:m.validFrom,validTo:m.validTo,notes:m.notes,active:m.active!==false});setEditing(m.id);}}>Editar cabeçalho</Button></div></article>)}</div>}
   {modelCursor&&<Button secondary type="button" disabled={busy} onClick={more}>Carregar mais modelos</Button>}
   </div>
  </Card>
  {canConfigure&&<ScaleConfig key={tenantId+":"+configRevision} config={config} days={days} call={call} onSaved={async()=>{const result=await call("scaleGetConfig");setConfig(result.record||DEFAULT_SCALE_CONFIG);setConfigRevision(r=>r+1);}}/>}
  {model&&<><Card title={"Modelo selecionado · "+model.name} description={model.dayTypeCode+" · "+model.dayTypeName} defaultOpen><div className="space-y-3"><div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Metric label="Tabelas ativas" value={fmt(activeTables.length)}/><Metric label="Movimentos" value={fmt(activeTables.reduce((n,t)=>n+t.movements.length,0))}/><Metric label="Jornadas ativas" value={fmt(duties.filter(d=>d.active!==false).length)}/><Metric label="Equipe ativa" value={fmt(staff.filter(r=>r.active!==false).length)}/></div>
    <p className="text-sm text-slate-500">KM planejados conhecidos: {fmt(modelKm.total)} · a classificar: {fmt(modelKm.unclassified)} · ocioso: {fmt(modelKm.idle)} · pleno voo: {fmt(modelKm.pleno_voo)} · movimentos sem KM: {modelKm.unknownKm}.</p>
    {model.active===false&&<p className="text-sm text-amber-700">Modelo arquivado · somente consulta.</p>}
    <div className="flex flex-wrap gap-2">{[["tables","Tabelas de carro e viagens"],["duties","Jornadas / escalas"],["staff","Equipe e folgas"]].map(([k,l])=><Button key={k} type="button" secondary={tab!==k} onClick={()=>setTab(k)}>{l}</Button>)}</div></div></Card>
    {tab==="tables"&&<><PontualScaleImport key={model.id} model={model} models={models} loadTables={id=>loadAll(id,"tables")} call={call} onImported={async()=>{await refreshSelected(model.id);await loadModels();}}/><TableEditor key={model.id} tables={tables} save={saveRecord} workRule={workRule} config={config} model={model} disabled={model.active===false}/></>}
    {tab==="duties"&&<DutyEditor key={model.id} duties={duties} tables={tables} model={model} workRule={workRule} config={config} save={saveRecord} employees={employees} employeeCursor={employeeCursor} loadEmployees={loadEmployees} employeeLoading={employeeLoading} disabled={model.active===false}/>}
    {tab==="staff"&&<StaffEditor key={model.id} staff={staff} config={config} save={saveRecord} employees={employees} employeeCursor={employeeCursor} loadEmployees={loadEmployees} employeeLoading={employeeLoading} disabled={model.active===false}/>}
  </>}
 </div>;
}
