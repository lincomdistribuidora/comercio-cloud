import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, ClipboardList, GraduationCap, MessageSquare, Plus, Search, ShieldCheck, UserRound, Users, Target, Network, FileUp, BarChart3 } from "lucide-react";
import { Button, Card, Field } from "../components/ui";
import { recruitmentCall } from "../application/recruitmentApi.js";
import { recruitmentDate } from "../domain/recruitment.js";
import { ORG_LEVELS, ORG_LABELS, defaultOrganization, pathKey, pathLabel } from "../domain/hrAnalytics.js";
import { StructurePanel, ImportPanel, IndicatorsPanel, AgendaPanel, PersonAttendance } from "./PeopleOperations.jsx";
import { defaultPerson, defaultDevelopmentEvent, DEVELOPMENT_TYPES, DEVELOPMENT_STATUSES, PEOPLE_STATUSES,
  formatCpf, normalizeCpf, validatePerson, validateDevelopmentEvent, isDevelopmentOverdue } from "../domain/peopleDevelopment.js";

const personLabels = {active:"Ativo",inactive:"Afastado / inativo",departed:"Desligado"};
const eventLabels = {evaluation:"Avaliação",feedback:"Feedback",pdi:"Plano de desenvolvimento (PDI)",training:"Treinamento",onboarding:"Integração",meeting:"Acompanhamento",trail:"Trilha de desenvolvimento",goal:"Meta individual"};
const eventStatus = {planned:"Agendado",in_progress:"Em andamento",completed:"Concluído",canceled:"Cancelado"};
const eventIcons = {evaluation:ClipboardList,feedback:MessageSquare,pdi:Target,training:GraduationCap,onboarding:Users,meeting:CalendarDays,trail:GraduationCap,goal:Target};
const dateLabel = date => date ? date.split("-").reverse().join("/") : "—";
const personFields = [
  ["name","Nome completo",120,true],["employeeCode","Matrícula",60,false],["role","Cargo / função",120,true],
  ["manager","Gestor responsável",120,false],["email","E-mail",254,false,"email"],
  ["phone","Telefone",40,false,"tel"],
];
const blankPage = () => ({rows:[],nextCursor:null});

function PersonForm({ draft, setDraft, busy, source, organization, onSave, onCancel }) {
  const update = (key,value) => setDraft(previous=>({...previous,[key]:value}));
  return <Card title={draft.id?"Editar ficha":"Nova ficha de colaborador"} collapsible={false} icon={UserRound}>
    {source && <div className="mb-4 rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3 text-sm">
      Candidatura selecionada: <strong>{source.name}</strong> · {source.jobTitle}. Confirme o CPF e os dados da admissão.
    </div>}
    <form onSubmit={onSave} className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="CPF" hint={draft.id?"Identificador da ficha; não pode ser alterado.":"Informe os 11 dígitos ou o CPF formatado."}>
          <input required disabled={Boolean(draft.id)} inputMode="numeric" maxLength={14} value={draft.cpf} onChange={e=>update("cpf",e.target.value)} placeholder="000.000.000-00" autoComplete="off"/>
        </Field>
        {personFields.map(([key,label,max,required,type])=><Field key={key} label={label}>
          <input type={type || "text"} required={required} maxLength={max} value={draft[key]||""} onChange={e=>update(key,e.target.value)}/>
        </Field>)}
        {organization.paths.length>0&&<Field label="Selecionar lotação cadastrada"><select value={organization.paths.some(path=>pathKey(path)===pathKey(draft))?pathKey(draft):""} onChange={e=>{const selected=organization.paths.find(path=>pathKey(path)===e.target.value);if(selected)setDraft(previous=>({...previous,...selected}));}}><option value="">Preencher manualmente ou selecionar</option>{organization.paths.map(path=><option key={pathKey(path)} value={pathKey(path)}>{pathLabel(path)}</option>)}</select></Field>}
        {ORG_LEVELS.filter(level=>organization.levels.includes(level)||draft[level]).map(level=><Field key={level} label={ORG_LABELS[level]}><input maxLength={120} value={draft[level]||""} onChange={e=>update(level,e.target.value)}/></Field>)}
        <Field label="Data de admissão"><input type="date" required value={draft.admissionDate} onChange={e=>update("admissionDate",e.target.value)}/></Field>
        <Field label="Situação do vínculo"><select value={draft.status} onChange={e=>update("status",e.target.value)}>{PEOPLE_STATUSES.map(status=><option key={status} value={status}>{personLabels[status]}</option>)}</select></Field>
        {draft.status==="departed"&&<Field label="Data de desligamento"><input type="date" required min={draft.admissionDate} value={draft.departureDate} onChange={e=>update("departureDate",e.target.value)}/></Field>}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-300">Cadastre apenas informações profissionais necessárias. A ficha não cria uma conta de usuário ou permissões de funcionário no Órbita.</p>
      <div className="flex flex-wrap gap-2"><Button disabled={busy}>{draft.id?"Salvar alterações":"Criar ficha"}</Button><Button type="button" secondary disabled={busy} onClick={onCancel}>Cancelar</Button></div>
    </form>
  </Card>;
}

function EventForm({ draft, setDraft, busy, onSave, onCancel }) {
  const update = (key,value) => setDraft(previous=>({...previous,[key]:value}));
  return <Card title={draft.id?"Editar registro":"Novo registro de desenvolvimento"} collapsible={false} icon={ClipboardList}>
    <form className="space-y-4" onSubmit={onSave}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Tipo"><select value={draft.type} onChange={e=>update("type",e.target.value)}>{DEVELOPMENT_TYPES.map(type=><option key={type} value={type}>{eventLabels[type]}</option>)}</select></Field>
        <Field label="Situação"><select value={draft.status} onChange={e=>update("status",e.target.value)}>{DEVELOPMENT_STATUSES.map(status=><option key={status} value={status}>{eventStatus[status]}</option>)}</select></Field>
        <Field label="Título"><input required maxLength={160} value={draft.title} onChange={e=>update("title",e.target.value)} placeholder="Ex.: Avaliação de experiência de 45 dias"/></Field>
        <Field label="Responsável"><input required maxLength={120} value={draft.responsible} onChange={e=>update("responsible",e.target.value)} placeholder="Nome do responsável"/></Field>
        <Field label="Data prevista / do registro"><input required type="date" value={draft.date} onChange={e=>update("date",e.target.value)}/></Field>
        <Field label="Ferramenta / metodologia" hint="Ex.: 90°, 180°, 360°, entrevista por competências, formulário ou ferramenta interna."><input required={draft.type==="evaluation"} maxLength={200} value={draft.tool} onChange={e=>update("tool",e.target.value)} placeholder="Metodologia ou ferramenta utilizada"/></Field>
        {draft.status==="completed"&&<Field label="Data de conclusão"><input required type="date" value={draft.completedOn} onChange={e=>update("completedOn",e.target.value)}/></Field>}
        <Field label="Data da próxima avaliação / revisão"><input type="date" value={draft.followUpDate} onChange={e=>update("followUpDate",e.target.value)}/></Field>
      </div>
      {["goal","pdi"].includes(draft.type)&&<div className="grid gap-3 sm:grid-cols-2">
        <Field label="Meta mensurável / critério de sucesso"><textarea required={draft.type==="goal"} rows={2} maxLength={500} value={draft.target||""} onChange={e=>update("target",e.target.value)} placeholder="Ex.: concluir 3 capacitações e aplicar o procedimento"/></Field>
        <Field label="Progresso (%)"><input type="number" required min="0" max="100" step="1" value={draft.progress??0} onChange={e=>update("progress",Number(e.target.value))}/></Field>
      </div>}
      {draft.type==="trail"&&<div className="space-y-2 rounded-xl border border-slate-400/30 p-3">
        <h3 className="font-semibold">Etapas da trilha</h3>
        {(draft.steps||[]).map((step,index)=><div key={index} className="flex items-center gap-2">
          <input type="checkbox" className="w-auto" checked={step.done} aria-label={"Concluir etapa "+(index+1)} onChange={e=>update("steps",draft.steps.map((item,i)=>i===index?{...item,done:e.target.checked}:item))}/>
          <input required maxLength={160} aria-label={"Descrição da etapa "+(index+1)} value={step.title} onChange={e=>update("steps",draft.steps.map((item,i)=>i===index?{...item,title:e.target.value}:item))}/>
          <Button type="button" secondary onClick={()=>update("steps",draft.steps.filter((_,i)=>i!==index))}>Remover</Button>
        </div>)}
        <Button type="button" secondary disabled={(draft.steps||[]).length>=40} onClick={()=>update("steps",[...(draft.steps||[]),{title:"",done:false}])}>Adicionar etapa</Button>
      </div>}
      <Field label={draft.type==="pdi"?"Objetivo e metas do PDI":"Objetivo / competências trabalhadas"}><textarea rows={3} maxLength={2500} value={draft.objective} onChange={e=>update("objective",e.target.value)}/></Field>
      <Field label={draft.type==="feedback"?"Feedback recebido":"Resultado / evidências e feedback"} hint="Registre observações profissionais e resultados verificáveis."><textarea required={draft.status==="completed"} rows={4} maxLength={4000} value={draft.result} onChange={e=>update("result",e.target.value)}/></Field>
      <Field label="Ações combinadas / próximos passos"><textarea rows={3} maxLength={2500} value={draft.nextSteps} onChange={e=>update("nextSteps",e.target.value)}/></Field>
      <div className="flex flex-wrap gap-2"><Button disabled={busy}>Salvar registro</Button><Button type="button" secondary disabled={busy} onClick={onCancel}>Cancelar</Button></div>
    </form>
  </Card>;
}

function DevelopmentCard({ event, busy, onEdit, onRemove }) {
  const Icon = eventIcons[event.type] || ClipboardList;
  const late = isDevelopmentOverdue(event);
  return <article className="relative rounded-xl border border-slate-400/30 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"><Icon size={20}/></div>
        <div className="min-w-0"><p className="text-xs font-medium text-slate-500 dark:text-slate-300">{eventLabels[event.type]} · {dateLabel(event.date)}</p><h3 className="break-words font-semibold">{event.title}</h3><p className="break-words text-sm">{event.responsible}</p></div>
      </div>
      <span className={"rounded-full border px-2 py-1 text-xs font-semibold "+(late?"border-amber-500/50 text-amber-700 dark:text-amber-300":event.status==="completed"?"border-emerald-500/50 text-emerald-700 dark:text-emerald-300":"border-slate-400/40")}>{late?"Prazo vencido":eventStatus[event.status]}</span>
    </div>
    <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      {event.tool&&<div><p className="text-xs text-slate-500 dark:text-slate-300">Ferramenta utilizada</p><p className="break-words">{event.tool}</p></div>}
      {event.completedOn&&<div><p className="text-xs text-slate-500 dark:text-slate-300">Realizado em</p><p>{dateLabel(event.completedOn)}</p></div>}
      {event.followUpDate&&<div><p className="text-xs text-slate-500 dark:text-slate-300">Próxima avaliação / revisão</p><p>{dateLabel(event.followUpDate)}</p></div>}
    </div>
    {["goal","pdi","trail"].includes(event.type)&&<div className="mt-3 rounded-xl border border-slate-400/30 p-3">
      {event.target&&<p className="mb-2 text-sm"><strong>Meta:</strong> {event.target}</p>}
      <p className="text-sm font-medium">{event.type==="trail"?"Etapas concluídas: "+(event.steps||[]).filter(step=>step.done).length+" de "+(event.steps||[]).length:"Progresso: "+(event.progress??(event.status==="completed"?100:0))+"%"}</p>
      <progress className="w-full" max={100} value={event.type==="trail"?((event.steps||[]).length?(event.steps||[]).filter(step=>step.done).length/(event.steps||[]).length*100:0):(event.progress??(event.status==="completed"?100:0))}/>
      {(event.steps||[]).map((step,index)=><p key={index} className="text-sm">{step.done?"✓":"○"} {step.title}</p>)}
    </div>}
    {[[event.objective,"Objetivo / metas"],[event.result,"Resultado / feedback"],[event.nextSteps,"Ações combinadas"]].filter(([value])=>value).map(([value,label])=><div className="mt-3" key={label}><p className="text-xs font-medium text-slate-500 dark:text-slate-300">{label}</p><p className="whitespace-pre-wrap break-words text-sm">{value}</p></div>)}
    <div className="mt-4 flex flex-wrap gap-2"><Button type="button" secondary disabled={busy} onClick={onEdit}>Editar / atualizar</Button><Button type="button" secondary disabled={busy} onClick={onRemove} className="text-red-600">Excluir registro</Button></div>
  </article>;
}

export function PeopleDevelopment({ tenantId, selection, onSelectionConsumed, onCandidateLinked }) {
  const [initialSelection] = useState(selection);
  const [view,setView] = useState("people"), [organization,setOrganization] = useState(defaultOrganization), [importBusy,setImportBusy] = useState(false);
  const [cpf,setCpf] = useState(""), [person,setPerson] = useState(null), [personDraft,setPersonDraft] = useState(null);
  const [source,setSource] = useState(null), [directory,setDirectory] = useState(blankPage), [history,setHistory] = useState(blankPage);
  const [eventDraft,setEventDraft] = useState(null), [typeFilter,setTypeFilter] = useState(""), [statusFilter,setStatusFilter] = useState("");
  const [busy,setBusy] = useState(true), [error,setError] = useState(""), [message,setMessage] = useState(""), [notFound,setNotFound] = useState(false);
  const call = (action,payload={})=>recruitmentCall(action,{tenantId,...payload});
  async function execute(task, success="") {
    if(busy)return false;
    setBusy(true);setError("");setMessage("");
    try {await task(); if(success)setMessage(success);return true;}
    catch(e){setError(e.message || "Não foi possível concluir a operação.");return false;}
    finally{setBusy(false);}
  }
  // Inicialização: a seleção da tela de candidaturas é uma transferência única.
  useEffect(()=>{
    let active=true;
    async function init() {
      // Evita disparar leitura duplicada quando o StrictMode reinscreve o efeito.
      await Promise.resolve();
      if (!active) return;
      try {
        const structure=await recruitmentCall("hrOrganizationGet",{tenantId});
        if(active)setOrganization(structure.organization);
        if(initialSelection?.personId){
          const result=await recruitmentCall("personGet",{tenantId,personId:initialSelection.personId});
          const events=await recruitmentCall("developmentList",{tenantId,personId:result.person.id});
          if(active){setPerson(result.person);setHistory(events);}
        } else if(initialSelection) {
          if(active){
            setSource(initialSelection);
            setPersonDraft({...defaultPerson(),name:initialSelection.name,email:initialSelection.email||"",phone:initialSelection.phone||"",
              role:initialSelection.jobTitle||"",admissionDate:recruitmentDate()});
          }
        } else {
          const result=await recruitmentCall("peopleList",{tenantId});
          if(active)setDirectory(result);
        }
      } catch(e){if(active)setError(e.message);}
      finally {if(active)setBusy(false);}
    }
    void init();
    return ()=>{active=false;};
  },[tenantId,initialSelection]);
  async function open(personData) {
    const events=await call("developmentList",{personId:personData.id});
    setPerson(personData);setHistory(events);setPersonDraft(null);setEventDraft(null);setSource(null);setNotFound(false);
    setTypeFilter("");setStatusFilter("");
  }
  async function search(event) {
    event.preventDefault();
    await execute(async()=>{
      const result=await call("personFind",{cpf:normalizeCpf(cpf)});
      if(result.person)await open(result.person);
      else {setPerson(null);setHistory(blankPage());setNotFound(true);}
    });
  }
  async function refreshDirectory(more=false) {
    const result=await call("peopleList",{cursor:more?directory.nextCursor:undefined});
    setDirectory(previous=>({rows:more?[...previous.rows,...result.rows]:result.rows,nextCursor:result.nextCursor}));
  }
  async function goBack() {
    setPerson(null);setPersonDraft(null);setEventDraft(null);setHistory(blankPage());setSource(null);setCpf("");setNotFound(false);
    onSelectionConsumed?.();
    await execute(()=>refreshDirectory());
  }
  async function savePerson(event) {
    event.preventDefault();
    const savedSource=source;
    await execute(async()=>{
      const result=await call("personSave",{person:validatePerson(personDraft),personId:personDraft.id||undefined,
        source:savedSource?{jobId:savedSource.jobId,applicationId:savedSource.id}:undefined});
      // Atualiza o vínculo imediatamente, mesmo se a consulta seguinte falhar.
      if(savedSource)onCandidateLinked?.(savedSource.jobId,savedSource.id,result.person.id);
      setPerson(result.person);setPersonDraft(null);setSource(null);setNotFound(false);
      setHistory(blankPage());setHistory(await call("developmentList",{personId:result.person.id}));
      setOrganization((await call("hrOrganizationGet")).organization);
    },"Ficha salva com sucesso.");
  }
  async function removePerson() {
    if(!window.confirm("Excluir definitivamente esta ficha? O histórico deve estar vazio. O cadastro do usuário e a candidatura são independentes."))return;
    await execute(async()=>{
      await call("personDelete",{personId:person.id});
      if(person.source?.type==="recruitment")onCandidateLinked?.(person.source.jobId,person.source.applicationId,null);
      setPerson(null);setHistory(blankPage());setCpf("");setSource(null);
      await refreshDirectory();
    },"Ficha excluída.");
  }
  async function loadHistory(more=false) {
    const result=await call("developmentList",{personId:person.id,cursor:more?history.nextCursor:undefined});
    setHistory(previous=>({rows:more?[...previous.rows,...result.rows]:result.rows,nextCursor:result.nextCursor}));
  }
  async function saveEvent(event) {
    event.preventDefault();
    await execute(async()=>{
      await call("developmentSave",{personId:person.id,eventId:eventDraft.id||undefined,event:validateDevelopmentEvent(eventDraft)});
      setEventDraft(null);
      await loadHistory();
    },"Registro salvo.");
  }
  async function deleteEvent(event) {
    if(!window.confirm("Excluir definitivamente este registro do histórico?"))return;
    await execute(async()=>{await call("developmentDelete",{personId:person.id,eventId:event.id});await loadHistory();},"Registro excluído.");
  }
  async function reindexHistory() {
    await execute(async()=>{
      let cursor=null;
      do {const result=await call("hrAgendaReindex",{personId:person.id,cursor:cursor||undefined});cursor=result.nextCursor;}while(cursor);
    },"Histórico sincronizado com agenda e indicadores.");
  }
  function openAgendaPerson(personId){
    setView("people");
    void execute(async()=>open((await call("personGet",{personId})).person));
  }
  function switchView(next){
    if(next===view)return;
    setView(next);setError("");setMessage("");
    if(next==="people"&&!person&&!personDraft)void execute(()=>refreshDirectory());
  }
  const visibleHistory=history.rows.filter(event=>(!typeFilter||event.type===typeFilter)&&(!statusFilter||event.status===statusFilter));
  const upcoming=history.rows.filter(event=>event.status!=="canceled").flatMap(event=>[
    ...(["planned","in_progress"].includes(event.status)?[{id:event.id+"-date",title:event.title,date:event.date}]:[]),
    ...(event.followUpDate?[{id:event.id+"-review",title:"Revisão · "+event.title,date:event.followUpDate}]:[]),
  ])
    .sort((a,b)=>a.date.localeCompare(b.date));
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Desenvolvimento de pessoas</h2><p className="text-sm text-slate-500 dark:text-slate-300">Histórico profissional privado, da admissão ao acompanhamento contínuo.</p></div>
      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-300"><ShieldCheck size={16}/> Acesso restrito ao RH autorizado</span>
    </div>
    <div className="flex flex-wrap gap-2">
      {[["people","Colaboradores",Users],["structure","Estrutura organizacional",Network],["import","Importar folha",FileUp],["agenda","Agenda consolidada",CalendarDays],["indicators","Indicadores de RH",BarChart3]].map(([key,label,Icon])=><button key={key} type="button" aria-pressed={view===key} disabled={busy||importBusy} onClick={()=>switchView(key)} className={"flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold "+(view===key?"border-cyan-500 bg-cyan-500/15":"border-slate-400/30")}><Icon size={17}/>{label}</button>)}
    </div>
    {view==="structure"&&<StructurePanel tenantId={tenantId} organization={organization} onOrganization={setOrganization}/>}
    {view==="import"&&<ImportPanel tenantId={tenantId} onOrganization={setOrganization} onBusyChange={setImportBusy} onImported={()=>{setPerson(null);setPersonDraft(null);setEventDraft(null);setHistory(blankPage());setSource(null);setDirectory(blankPage());onSelectionConsumed?.();}}/>}
    {view==="agenda"&&<AgendaPanel tenantId={tenantId} organization={organization} onOrganization={setOrganization} onOpenPerson={openAgendaPerson}/>}
    {view==="indicators"&&<IndicatorsPanel tenantId={tenantId} organization={organization} onOrganization={setOrganization}/>}
    {view==="people"&&<>
    {busy&&<p role="status" className="text-sm">Consultando o servidor...</p>}
    {error&&<p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}
    {message&&<p role="status" className="rounded-xl border border-emerald-500/40 p-3 text-sm">{message}</p>}
    {personDraft?<PersonForm draft={personDraft} setDraft={setPersonDraft} busy={busy} source={source} organization={organization} onSave={savePerson} onCancel={()=>{if(person){setPersonDraft(null);setSource(null);}else void goBack();}}/>:
      !person?<Card title="Localizar colaborador" collapsible={false} icon={Search}>
        <form onSubmit={search} className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1"><Field label="CPF do colaborador"><input required value={cpf} onChange={e=>{setCpf(e.target.value);setNotFound(false);}} maxLength={14} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00"/></Field></div>
          <Button disabled={busy}>Buscar ficha</Button>
          <Button type="button" secondary disabled={busy} onClick={()=>{setSource(null);setPersonDraft({...defaultPerson(),cpf,admissionDate:recruitmentDate()});}} className="flex items-center gap-2"><Plus size={17}/> Nova ficha</Button>
        </form>
        {notFound&&<p role="status" className="mt-3 text-sm">Não há ficha com este CPF neste estabelecimento. Você pode cadastrar uma nova.</p>}
        <div className="mt-5 flex items-center justify-between gap-2"><h3 className="font-semibold">Colaboradores cadastrados</h3><Button type="button" secondary disabled={busy} onClick={()=>void execute(()=>refreshDirectory())}>Atualizar lista</Button></div>
        {!directory.rows.length&&!busy&&<p className="py-4 text-sm text-slate-500">Nenhuma ficha nesta lista.</p>}
        <div className="mt-2 divide-y divide-slate-400/20">{directory.rows.map(row=><article key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div><h4 className="font-semibold">{row.name}</h4><p className="text-sm text-slate-500 dark:text-slate-300">{[row.role,pathLabel(row,organization.levels),row.cpfMasked,personLabels[row.status]].filter(Boolean).join(" · ")}</p></div>
          <Button type="button" secondary disabled={busy} onClick={()=>void execute(async()=>open((await call("personGet",{personId:row.id})).person))}>Abrir ficha</Button>
        </article>)}</div>
        {directory.nextCursor&&<Button type="button" secondary disabled={busy} onClick={()=>void execute(()=>refreshDirectory(true))}>Carregar mais colaboradores</Button>}
      </Card>:<>
        <div className="flex flex-wrap gap-2"><Button type="button" secondary disabled={busy} onClick={()=>void goBack()} className="flex items-center gap-2"><ArrowLeft size={16}/> Voltar à consulta</Button>
          <Button type="button" secondary disabled={busy} onClick={()=>{setPersonDraft({...person});setEventDraft(null);}}>Editar ficha</Button>
          <Button type="button" secondary disabled={busy} className="text-red-600" onClick={()=>void removePerson()}>Excluir ficha</Button></div>
        <Card collapsible={false} icon={UserRound}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid size-14 place-items-center rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"><UserRound size={30}/></div>
            <div className="flex-1"><h3 className="text-lg font-semibold">{person.name}</h3><p className="text-sm">{[person.role,pathLabel(person,organization.levels)].filter(Boolean).join(" · ")}</p></div>
            <span className="rounded-lg border border-slate-400/30 px-3 py-1 text-sm">{personLabels[person.status]}</span>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[["CPF",formatCpf(person.cpf)],["Matrícula",person.employeeCode],["Admissão",dateLabel(person.admissionDate)],["Gestor",person.manager],...ORG_LEVELS.map(level=>[ORG_LABELS[level],person[level]]),["E-mail",person.email],["Telefone",person.phone],["Desligamento",person.departureDate&&dateLabel(person.departureDate)],["Origem",person.source?.type==="recruitment"?"Recrutamento · "+person.source.jobTitle:person.source?.type==="payroll"?"Importação da folha / DP":"Cadastro interno"]].filter(([,value])=>value).map(([label,value])=><div key={label}><dt className="text-xs text-slate-500 dark:text-slate-300">{label}</dt><dd className="break-words font-medium">{value}</dd></div>)}
          </dl>
        </Card>
        <Card title="Agenda de acompanhamento" icon={CalendarDays} collapsible={false}>
          {upcoming.length?<div className="flex flex-wrap gap-2">{upcoming.map(item=><div key={item.id} className={"min-w-40 rounded-xl border px-3 py-2 "+(item.date<recruitmentDate()?"border-amber-500/40":"border-slate-400/30")}><p className="text-xs font-semibold">{dateLabel(item.date)} {item.date<recruitmentDate()?"· data passada":""}</p><p className="text-sm">{item.title}</p></div>)}</div>:<p className="text-sm text-slate-500">Nenhuma avaliação ou revisão agendada nos registros carregados.</p>}
          {history.nextCursor&&<p className="mt-2 text-xs text-slate-500">A agenda considera os registros carregados. Use Carregar mais no histórico para consultar os anteriores.</p>}
        </Card>
        <PersonAttendance key={person.id} tenantId={tenantId} person={person}/>
        {eventDraft?<EventForm draft={eventDraft} setDraft={setEventDraft} busy={busy} onSave={saveEvent} onCancel={()=>setEventDraft(null)}/>:<Card title="Linha do tempo de desenvolvimento" icon={ClipboardList} collapsible={false}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {DEVELOPMENT_TYPES.map(type=>{const Icon=eventIcons[type];return <Button key={type} type="button" secondary disabled={busy} onClick={()=>setEventDraft({...defaultDevelopmentEvent(),type})} className="flex items-center gap-2"><Icon size={16}/> {eventLabels[type]}</Button>;})}
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <Field label="Tipo de registro"><select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="">Todos</option>{DEVELOPMENT_TYPES.map(type=><option key={type} value={type}>{eventLabels[type]}</option>)}</select></Field>
            <Field label="Situação"><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Todas</option>{DEVELOPMENT_STATUSES.map(status=><option key={status} value={status}>{eventStatus[status]}</option>)}</select></Field>
          </div>
          <p className="mb-3 text-sm text-slate-500">{visibleHistory.length} de {history.rows.length} registros carregados</p>
          <div className="space-y-3">{visibleHistory.map(event=><DevelopmentCard key={event.id} event={event} busy={busy} onEdit={()=>setEventDraft({...defaultDevelopmentEvent(),...event,progress:event.progress??(event.status==="completed"?100:0)})} onRemove={()=>void deleteEvent(event)}/>)}</div>
          {!visibleHistory.length&&<p className="py-4 text-sm text-slate-500">Nenhum registro nessa seleção.</p>}
          <div className="mt-4 flex flex-wrap gap-2"><Button type="button" secondary disabled={busy} onClick={()=>void execute(()=>loadHistory())}>Atualizar histórico</Button><Button type="button" secondary disabled={busy} onClick={()=>void reindexHistory()}>Sincronizar registros anteriores com agenda e indicadores</Button>{history.nextCursor&&<Button type="button" secondary disabled={busy} onClick={()=>void execute(()=>loadHistory(true))}>Carregar mais registros</Button>}</div>
        </Card>}
      </>}
    </>}
  </div>;
}
