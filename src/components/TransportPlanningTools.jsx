import { useMemo, useState } from "react";
import { Card, Button, Field } from "./ui";
import { PONTUAL_FILE_LIMIT, PONTUAL_BATCH_SIZE, parsePontualKml } from "../domain/transportPontual";
import { readEmployeeCsv, previewEmployeeImport, employeeRoleChoices, employeeStatusChoices } from "../domain/transportEmployeeImport";

const mark = (valid) => valid ? "!border-emerald-500" : "!border-amber-500";
const count = value => new Intl.NumberFormat("pt-BR").format(value);
const dateLabel = value => value ? value.split("-").reverse().join("/") : "…";
const messageClass = "rounded-xl p-3 text-sm bg-slate-100 dark:bg-slate-800";
function Notice({ error, message }) {
  return <>{error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{error}</p>}{message && <p role="status" className={messageClass}>{message}</p>}</>;
}
function RoutePreview({ coords }) {
  if (coords.length < 2) return null;
  // O desenho representa a geometria importada; não é um mapa-base nem uma medição oficial de KM.
  const pairs=coords.map(p=>p.split(",").map(Number));
  const lons=pairs.map(p=>p[0]), lats=pairs.map(p=>p[1]);
  const minX=Math.min(...lons),maxX=Math.max(...lons),minY=Math.min(...lats),maxY=Math.max(...lats);
  const cos=Math.cos((minY+maxY)/2*Math.PI/180), dx=(maxX-minX)*cos,dy=maxY-minY;
  const scale=Math.min(650/Math.max(dx,1e-9),260/Math.max(dy,1e-9));
  const points=pairs.map(([x,y])=>[25+(x-minX)*cos*scale,25+(maxY-y)*scale]);
  return <div className="rounded-xl border border-slate-300 p-3 dark:border-slate-700"><svg role="img" aria-label="Traçado do itinerário, sem mapa-base" viewBox="0 0 700 310" className="h-64 w-full rounded-lg bg-slate-100 dark:bg-slate-900">
    <polyline points={points.map(p=>p.join(",")).join(" ")} fill="none" stroke="#0891b2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx={points[0][0]} cy={points[0][1]} r="5" fill="#16a34a"/><circle cx={points.at(-1)[0]} cy={points.at(-1)[1]} r="5" fill="#dc2626"/>
  </svg><p className="text-xs text-slate-500">Traçado sem mapa-base · verde: início do trajeto · vermelho: fim do trajeto</p></div>;
}
export function TransportPontualCatalog({ api, tenantId }) {
  const [parsed,setParsed]=useState(null), [busy,setBusy]=useState(false), [error,setError]=useState(""), [message,setMessage]=useState("");
  const [lineFilter,setLineFilter]=useState(""), [appliedFilter,setAppliedFilter]=useState(""), [rows,setRows]=useState([]), [cursor,setCursor]=useState(""), [queried,setQueried]=useState(false);
  const [geometry,setGeometry]=useState(null),[conflictRows,setConflictRows]=useState([]),[lineScope,setLineScope]=useState("");
  const scoped=useMemo(()=>{
    if(!parsed)return [];
    const codes=new Set(lineScope.split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean));
    return codes.size?parsed.rows.filter(r=>codes.has(r.lineCode)):parsed.rows;
  },[parsed,lineScope]);
  async function selectFile(file) {
    if(!file)return;
    setBusy(true);setError("");setMessage("");setParsed(null);setConflictRows([]);setLineScope("");
    try{
      if(!/\.kml$/i.test(file.name)||file.size>PONTUAL_FILE_LIMIT)throw new Error("Selecione um KML de até 100 MB.");
      const text=await file.text();
      // Give the UI an opportunity to render the loading state before parsing a large local file.
      await new Promise(resolve=>setTimeout(resolve,0));
      setParsed(parsePontualKml(text));
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function list(append=false) {
    const filter=append?appliedFilter:lineFilter.trim();
    const result=(await api({ action:"listItineraries",tenantId,lineCode:filter,cursor:append?cursor:"" })).data;
    setRows(current=>append?[...current,...result.rows]:result.rows);setCursor(result.nextCursor||"");setAppliedFilter(filter);setQueried(true);setGeometry(null);
  }
  async function fetchList(append=false) {
    setBusy(true);setError("");
    try{await list(append);}catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function commit() {
    if(!scoped.length||parsed?.errors.length)return;
    if(!window.confirm("Importar "+count(scoped.length)+" versões para o catálogo desta organização? Trajetos repetidos serão reutilizados."))return;
    setBusy(true);setError("");setConflictRows([]);let total={created:0,closed:0,skipped:0,newGeometries:0,conflicts:0};const conflicts=[];let processed=0;
    try{
      for(let i=0;i<scoped.length;i+=PONTUAL_BATCH_SIZE){
        const result=(await api({action:"importItineraries",tenantId,rows:scoped.slice(i,i+PONTUAL_BATCH_SIZE)})).data;
        for(const key of ["created","closed","skipped","newGeometries"])total[key]+=result[key]||0;
        total.conflicts+=result.conflicts?.length||0;conflicts.push(...(result.conflicts||[]));processed=Math.min(i+PONTUAL_BATCH_SIZE,scoped.length);
        setConflictRows(conflicts.slice(0,100));setMessage(count(processed)+" / "+count(scoped.length)+" versões processadas · "+count(total.created)+" novas · "+count(total.closed)+" encerradas · "+count(total.skipped)+" já existentes · "+count(total.conflicts)+" conflitos · "+count(total.newGeometries)+" geometrias novas.");
      }
      setParsed(null);await list(false);
    }catch(cause){setError((cause.message||"Erro de importação")+". "+count(processed)+" versões processadas; importe novamente o mesmo arquivo para retomar sem duplicar os registros já gravados.");}
    finally{setBusy(false);}
  }
  async function showGeometry(item) {
    setBusy(true);setError("");
    try {const result=(await api({action:"getItineraryGeometry",tenantId,geometryId:item.geometryId})).data;setGeometry({item,coords:result.coordinates});}
    catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  return <Card title="Itinerários Pontual (KML)" description="Catálogo por linha, itinerário e vigência. Geometrias iguais compartilham um único armazenamento." defaultOpen>
    <div className="space-y-4">
      <Notice error={error} message={message}/>
      <Field label="Arquivo de itinerários" required hint="KML exportado no Pontual. O arquivo bruto não será enviado ao Firebase."><input type="file" accept=".kml,application/vnd.google-earth.kml+xml" disabled={busy} className={mark(Boolean(parsed))} onChange={e=>{void selectFile(e.target.files?.[0]);e.target.value="";}}/></Field>
      {parsed && <><div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[["Linhas",parsed.counts.lines],["Itinerários",parsed.counts.itineraries],["Versões",parsed.rows.length],["Geometrias distintas",parsed.counts.geometries],["Geometrias repetidas",parsed.counts.repeatedGeometries],["Sem fim informado",parsed.counts.openEnd],["Sem início informado",parsed.counts.unknownStart],["Revisar",parsed.errors.length]].map(([label,n])=><div key={label} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><p className="text-xs text-slate-500">{label}</p><strong className="text-xl">{count(n)}</strong></div>)}</div>
      <p className="text-sm text-slate-500">As reticências serão mantidas como limite de vigência não informado. O encerramento anterior ao novo início permite apuração histórica sem substituir versões.</p>
      {parsed.errors.length>0&&<div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">Revise o arquivo antes de importar.<ul>{parsed.errors.slice(0,10).map((e,i)=><li key={i}>{e}</li>)}</ul></div>}
      <Field label="Limitar às linhas da sua empresa (opcional)" hint="Códigos exatos separados por vírgula, mantendo zeros iniciais. Vazio importa todo o catálogo regional."><input disabled={busy} value={lineScope} onChange={e=>setLineScope(e.target.value)} placeholder="010, 121, 550"/></Field>
      <Button type="button" disabled={busy||parsed.errors.length>0||!scoped.length} onClick={commit}>Importar {count(scoped.length)} versões</Button></>}
      {busy&&<p role="status" className="text-sm text-slate-500">Processando… não feche esta tela.</p>}
      {conflictRows.length>0&&<div className="rounded-xl border border-amber-500 p-3"><strong>Conflitos preservados para revisão</strong><ul className="text-sm">{conflictRows.map((r,i)=><li key={i}>{r.lineCode} · {r.itineraryCode} · {dateLabel(r.startDate)}</li>)}</ul><p className="text-xs">Até 100 conflitos exibidos. Os registros existentes não foram substituídos.</p></div>}
      <div className="flex flex-wrap items-end gap-2"><div className="flex-1 min-w-40"><Field label="Buscar código exato da linha"><input value={lineFilter} onChange={e=>setLineFilter(e.target.value)} placeholder="Ex.: 010" onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void fetchList();}}}/></Field></div><Button type="button" secondary disabled={busy} onClick={()=>fetchList()}>Consultar catálogo</Button></div>
      {queried && <><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Linha</th><th>Itinerário</th><th>Início</th><th>Fim</th><th>Vigência</th><th>Pontos</th><th>Trajeto</th></tr></thead><tbody>{[...rows].sort((a,b)=>a.lineCode.localeCompare(b.lineCode)||a.itineraryCode.localeCompare(b.itineraryCode)||a.startDate.localeCompare(b.startDate)).map(r=><tr key={r.id} className="border-t border-slate-200 dark:border-slate-700"><td className="p-2">{r.lineCode}</td><td>{r.itineraryCode}</td><td>{dateLabel(r.startDate)}</td><td>{dateLabel(r.endDate)}</td><td>{r.openEnd?"Sem término informado":"Histórica"}</td><td>{count(r.coordinateCount)}</td><td><Button type="button" secondary disabled={busy} onClick={()=>showGeometry(r)}>Ver</Button></td></tr>)}</tbody></table></div>
      <div className="flex items-center justify-between"><p className="text-sm text-slate-500">{count(rows.length)} versões carregadas{appliedFilter?" · linha "+appliedFilter:""}</p>{cursor&&<Button type="button" secondary disabled={busy} onClick={()=>fetchList(true)}>Carregar mais</Button>}</div></>}
      {geometry&&<div className="space-y-2"><div className="flex items-center justify-between"><strong>{geometry.item.lineCode} · {geometry.item.itineraryCode} · {dateLabel(geometry.item.startDate)} – {dateLabel(geometry.item.endDate)}</strong><Button type="button" secondary onClick={()=>setGeometry(null)}>Fechar</Button></div><RoutePreview coords={geometry.coords}/></div>}
    </div>
  </Card>;
}
const DEFAULT_RULE={effectiveDate:"",normalTime:"07:00",overtimeDailyMinutes:"",overtimeMonthlyMinutes:"",overtimePercent:"",overtimeSpecialPercent:"",monthlyHours:"",driverSalary:"",collectorSalary:"",circularTripWeight:"1",directionTripWeight:"0.5",fullThreshold:"91",reference:""};
const ruleFields=[
  ["overtimeDailyMinutes","Limite diário de hora extra (minutos)",0,1440,1],
  ["overtimeMonthlyMinutes","Limite mensal de hora extra (minutos)",0,44640,1],
  ["overtimePercent","Adicional de hora extra (%)",0,1000,0.01],
  ["overtimeSpecialPercent","Adicional especial (%)",0,1000,0.01],
  ["monthlyHours","Divisor mensal (horas)",1,744,0.01],
  ["driverSalary","Salário-base motorista (R$)",0,1000000,0.01],
  ["collectorSalary","Salário-base cobrador (R$)",0,1000000,0.01],
  ["circularTripWeight","Peso de viagem circular",0,10,0.01,true],
  ["directionTripWeight","Peso de um trecho ida ou volta",0,10,0.01,true],
  ["fullThreshold","Mínimo para Pleno (%)",0,100,1,true],
];
const numberOrNull = value => value===""?null:Number(value);
const asTime = minutes => String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
export function TransportWorkRules({ api, tenantId }) {
  const [draft,setDraft]=useState(DEFAULT_RULE),[rows,setRows]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const set=(key,value)=>setDraft(d=>({...d,[key]:value}));
  async function list(){const result=(await api({action:"listWorkRules",tenantId})).data;setRows(result.rows||[]);}
  async function load(){setBusy(true);setError("");try{await list();}catch(cause){setError(cause.message);}finally{setBusy(false);}}
  function edit(row){setDraft({...DEFAULT_RULE,effectiveDate:row.effectiveDate,normalTime:asTime(row.normalMinutes),reference:row.reference||"",...Object.fromEntries(ruleFields.map(([k])=>[k,row[k]==null?"":String(row[k])]))});setMessage("Regra carregada para revisão. Alterações na mesma vigência preservam a versão anterior.");}
  async function save(event){
    event.preventDefault();setBusy(true);setError("");setMessage("");
    try{
      const [h,m]=draft.normalTime.split(":").map(Number),record={effectiveDate:draft.effectiveDate,normalMinutes:h*60+m,reference:draft.reference,...Object.fromEntries(ruleFields.map(([k])=>[k,numberOrNull(draft[k])]))};
      const result=(await api({action:"saveWorkRule",tenantId,record})).data;setMessage("Configuração gravada · versão "+result.version);await list();
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  return <Card title="Convenção, jornada e apuração" description="Regras internas por data de vigência, acessíveis apenas à administração autorizada." defaultOpen>
    <div className="space-y-3"><Notice error={error} message={message}/>
      <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Início da vigência" required><input required type="date" className={mark(Boolean(draft.effectiveDate))} value={draft.effectiveDate} onChange={e=>set("effectiveDate",e.target.value)}/></Field>
        <Field label="Horas normais por dia (HH:MM)" required><input required type="time" min="00:01" className={mark(Boolean(draft.normalTime)&&draft.normalTime!=="00:00")} value={draft.normalTime} onChange={e=>set("normalTime",e.target.value)}/></Field>
        {ruleFields.map(([key,label,min,max,step,required])=><Field key={key} label={label} required={required}><input type="number" required={required} min={min} max={max} step={step} value={draft[key]} className={required?mark(draft[key]!==""&&Number(draft[key])>=min&&Number(draft[key])<=max):""} onChange={e=>set(key,e.target.value)}/></Field>)}
        <div className="sm:col-span-2 lg:col-span-3"><Field label="Referência da convenção ou regra interna" hint="Ex.: convenção, acordo, data e documento de referência."><input maxLength={500} value={draft.reference} onChange={e=>set("reference",e.target.value)}/></Field></div>
        <p className="sm:col-span-2 lg:col-span-3 text-sm text-amber-700 dark:text-amber-300">Valores iniciais editáveis: 07:00, circular 1, trecho ida/volta 0,5 e Pleno 91%. Confirme com sua regra operacional e convenção vigente. Campos financeiros em branco não são zero. Esta tela registra regras; não calcula folha ou remuneração oficial.</p>
        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-2"><Button disabled={busy}>Salvar configuração</Button><Button type="button" secondary disabled={busy} onClick={()=>setDraft(DEFAULT_RULE)}>Nova vigência</Button><Button type="button" secondary disabled={busy} onClick={load}>Consultar vigências</Button></div>
      </form>
      {rows.length>0&&<div className="space-y-2">{rows.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><div><strong>{dateLabel(row.effectiveDate)} · {asTime(row.normalMinutes)} · versão {row.version}</strong><p className="text-xs text-slate-500">Circular {row.circularTripWeight} · trecho {row.directionTripWeight} · Pleno {row.fullThreshold}%</p></div><Button secondary type="button" onClick={()=>edit(row)}>Revisar</Button></div>)}</div>}
    </div>
  </Card>;
}
const importFields=[["employeeCode","Matrícula",true],["name","Nome",true],["role","Função/cargo",true],["phone","Telefone",false],["email","E-mail",false],["active","Situação ativa",false]];
const statusLabel={active:"Ativo",inactive:"Inativo",preserve:"Não alterar (novos: ativos)",unresolved:"Revisão obrigatória"};
export function TransportEmployeeImporter({ api,tenantId,onImported }) {
  const [source,setSource]=useState(null), [filename,setFilename]=useState(""), [mapping,setMapping]=useState({}),[roleMap,setRoleMap]=useState({}),[statusMap,setStatusMap]=useState({}), [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const preview=useMemo(()=>source?previewEmployeeImport(source,mapping,roleMap,statusMap):null,[source,mapping,roleMap,statusMap]);
  const roles=useMemo(()=>source&&mapping.role>=0?[...new Set(source.records.map(r=>r[mapping.role]).filter(Boolean))].sort():[],[source,mapping.role]);
  const pendingStatuses=preview?.statusGroups.filter(group=>group.resolution==="unresolved")||[];
  function changeColumn(key,column){
    setMapping(current=>({...current,[key]:column}));
    if(key==="role")setRoleMap({});
    if(key==="active")setStatusMap({});
  }
  async function select(file){
    if(!file)return;setBusy(true);setError("");setMessage("");setSource(null);setFilename("");setRoleMap({});setStatusMap({});
    try{if(file.size>10*1024*1024)throw new Error("Selecione um CSV de até 10 MB.");const buffer=await file.arrayBuffer();let text;try{text=new TextDecoder("utf-8",{fatal:true}).decode(buffer);}catch{text=new TextDecoder("windows-1252").decode(buffer);}
      const result=readEmployeeCsv(text);setSource(result);setMapping(result.mapping);setFilename(file.name);
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function commit(){
    if(!preview?.rows.length||preview.errors.length||pendingStatuses.length)return;
    const summary=preview.statusSummary;
    if(!window.confirm("Importar "+count(preview.rows.length)+" colaboradores? Ativos: "+count(summary.active)+"; inativos: "+count(summary.inactive)+"; sem alteração de situação (novos ativos): "+count(summary.preserve)+". Matrículas existentes serão atualizadas pelos campos mapeados."))return;
    setBusy(true);setError("");let processed=0;const total={created:0,updated:0,skipped:0,conflicts:0};const conflicts=[];
    try{for(let i=0;i<preview.rows.length;i+=40){
      const result=(await api({action:"importEmployees",tenantId,rows:preview.rows.slice(i,i+40)})).data;
      for(const key of ["created","updated","skipped"])total[key]+=result[key]||0;total.conflicts+=result.conflicts?.length||0;conflicts.push(...(result.conflicts||[]));processed=Math.min(i+40,preview.rows.length);
      setMessage(count(processed)+" / "+count(preview.rows.length)+" processados · novos "+count(total.created)+" · atualizados "+count(total.updated)+" · iguais "+count(total.skipped)+" · conflitos "+count(total.conflicts));
    }if(conflicts.length)setError("Matrículas com conflitos preservadas: "+conflicts.slice(0,30).join(", "));setSource(null);setFilename("");await onImported();}
    catch(cause){setError((cause.message||"Erro de importação")+". "+count(processed)+" colaboradores processados. Reimporte para retomar.");}
    finally{setBusy(false);}
  }
  return <Card title="Importar colaboradores (Globus ou outro sistema)" description="Importação CSV mapeável por matrícula, nome e função, sem recriar colaboradores já cadastrados." defaultOpen={false}>
    <div className="space-y-3"><Notice error={error} message={message}/><Field label="Exportação CSV dos colaboradores" hint="Aceita ponto e vírgula, vírgula ou tabulação, UTF-8 ou Windows-1252."><input type="file" accept=".csv,.tsv,text/csv" disabled={busy} onChange={e=>{void select(e.target.files?.[0]);e.target.value="";}}/></Field>
      {source&&<>
        <p className="break-words text-sm"><strong>{filename}</strong> · {count(source.records.length)} registros identificados{source.emptyRows>0?" · "+count(source.emptyRows)+" linhas vazias ignoradas":""}. Confira as colunas antes de importar.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{importFields.map(([key,label,required])=><Field key={key} label={label} required={required}><select disabled={busy} value={mapping[key]??-1} className={required?mark(mapping[key]>=0):""} onChange={e=>changeColumn(key,Number(e.target.value))}><option value={-1}>Não importar</option>{source.headers.map((h,i)=><option key={i} value={i}>{h||"Coluna "+(i+1)}</option>)}</select></Field>)}</div>
        {!!roles.length&&<details className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><summary className="cursor-pointer font-semibold">Mapear nomes de funções ({count(roles.length)})</summary><div className="grid gap-2 sm:grid-cols-2 mt-3">{roles.map(role=><Field key={role} label={role}><select disabled={busy} value={roleMap[role]||""} onChange={e=>setRoleMap(m=>({...m,[role]:e.target.value}))}><option value="">Reconhecer automaticamente</option>{employeeRoleChoices.map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></Field>)}</div></details>}
        {preview.statusGroups.length>0&&<details open className={"rounded-xl border p-3 "+(pendingStatuses.length?"border-red-400 dark:border-red-800":"border-emerald-400 dark:border-emerald-800")}>
          <summary className="cursor-pointer font-semibold">Mapear situações do arquivo ({count(preview.statusGroups.length)}) {pendingStatuses.length>0?"· "+count(pendingStatuses.length)+" a revisar":"· conferidas"}</summary>
          <div className="mt-3 space-y-3">
            <p className="text-sm text-slate-500">Confira as sugestões, inclusive A = Ativo. Códigos próprios, licenças, afastamentos e setores precisam de decisão da empresa. Nenhuma situação desconhecida é convertida automaticamente. Inativo impede a seleção normal do colaborador na escala, mas não o exclui nem altera vínculos de RH.</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{preview.statusGroups.map(group=><Field key={group.value} label={(group.value||"(Em branco)")+" · "+count(group.count)+" registro(s)"} required={group.resolution==="unresolved"} hint={group.resolution==="unresolved"?"Defina como importar este código.":statusLabel[group.resolution]}>
              <select disabled={busy} value={Object.hasOwn(statusMap,group.value)?statusMap[group.value]:""} className={group.resolution==="unresolved"?"!border-red-500":"!border-emerald-500"} onChange={e=>setStatusMap(m=>({...m,[group.value]:e.target.value}))}>
                <option value="">{group.automatic==="unresolved"?"Selecione a situação…":"Automático · "+statusLabel[group.automatic]}</option>
                {employeeStatusChoices.map(([code,label])=><option key={code} value={code}>{label}</option>)}
              </select>
            </Field>)}</div>
            <p className="text-xs text-slate-500">Não alterar situação preserva o cadastro existente; colaboradores novos entram ativos. A importação mantém apenas a situação ativa/inativa operacional, não o texto de afastamento/lotação nem datas de disponibilidade.</p>
          </div>
        </details>}
        {mapping.active<0&&<p className="rounded-xl border border-amber-400 p-3 text-sm text-amber-800 dark:text-amber-200">Situação não mapeada: preserva cadastros existentes e cria novos como ativos. Confira se isso é adequado antes de importar.</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-sm">
          {[["Válidos",preview.rows.length],["Pendências",source.records.length-preview.rows.length],["Ativos",preview.statusSummary.active],["Inativos",preview.statusSummary.inactive],["Não alterar situação",preview.statusSummary.preserve]].map(([label,value])=><div key={label} className={"rounded-xl border p-3 "+(label==="Pendências"&&value?"border-red-400":"border-slate-200 dark:border-slate-700")}><p className="text-xs text-slate-500">{label}</p><strong className="text-lg tabular-nums">{count(value)}</strong></div>)}
        </div>
        <p className="text-xs text-slate-500">As matrículas são texto para preservar zeros à esquerda. Somente os campos mapeados serão enviados; datas de nascimento, admissão e sexo não são importados por esta tela.</p>
        {preview.errors.length>0&&<div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"><strong>Revise as pendências antes de importar</strong><ul>{preview.errors.slice(0,15).map((e,i)=><li key={i}>{e}</li>)}</ul>{preview.errors.length>15&&<p>Mais {count(preview.errors.length-15)} ocorrência(s) de validação.</p>}</div>}
        {preview.rows.length>0&&<div className="overflow-x-auto"><p className="text-xs text-slate-500">Prévia dos primeiros {count(Math.min(10,preview.rows.length))} registros válidos.</p><table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Matrícula</th><th>Nome</th><th>Função</th><th>Situação a importar</th></tr></thead><tbody>{preview.rows.slice(0,10).map(r=><tr key={r.employeeCode} className="border-t border-slate-200 dark:border-slate-700"><td>{r.employeeCode}</td><td>{r.name}</td><td>{employeeRoleChoices.find(([v])=>v===r.role)?.[1]||r.role}</td><td>{statusLabel[r.active===true?"active":r.active===false?"inactive":"preserve"]}</td></tr>)}</tbody></table></div>}
        <Button type="button" disabled={busy||!preview.rows.length||Boolean(preview.errors.length)||Boolean(pendingStatuses.length)} onClick={commit}>Importar {count(preview.rows.length)} colaboradores</Button>
      </>}
      {busy&&<p role="status" className="text-sm text-slate-500">Processando… não feche esta tela.</p>}
    </div>
  </Card>;
}
