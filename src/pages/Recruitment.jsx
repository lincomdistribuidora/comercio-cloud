import { useEffect, useState, useSyncExternalStore } from "react";
import { BriefcaseBusiness, Users, Settings2, Plus, Download, RefreshCw, ExternalLink, Trash2, GraduationCap } from "lucide-react";
import { Button, Card, Field } from "../components/ui";
import { recruitmentCall, downloadResume } from "../application/recruitmentApi.js";
import { connectionState, subscribeConnection } from "../application/connectionMode.js";
import { APPLICATION_STATUSES, JOB_FIELDS, JOB_STATUSES, MAX_RECRUITMENT_JOBS, defaultRecruitmentJob,
  defaultRecruitmentSettings, filterPublicJobs, jobIsOpen, validateRecruitmentJob, validateRecruitmentSettings } from "../domain/recruitment.js";
import { storefrontSectionUrl } from "../domain/storefront.js";
import { can } from "../domain/policy.js";
import { PEOPLE_DEVELOPMENT_PERMISSION } from "../domain/peopleDevelopment.js";
import { PeopleDevelopment } from "./PeopleDevelopment.jsx";

const statusLabels = {draft:"Rascunho",open:"Aberta",closed:"Encerrada",new:"Recebida",review:"Em análise",interview:"Entrevista",accepted:"Selecionada",declined:"Não selecionada"};
const jobFields = [
  ["title","Título da vaga"],["department","Área / departamento"],["location","Cidade / local de trabalho"],
  ["employment","Tipo de contratação (CLT, estágio, PJ...)"],["modality","Modalidade (presencial, remoto, híbrido...)"],
  ["salary","Remuneração / faixa salarial"],["schedule","Carga horária / jornada"],["benefits","Benefícios"],
  ["careerPlan","Planos e oportunidades de carreira"],["duties","Atividades e rotina"],["experience","Experiências desejadas"],
  ["education","Formação e conhecimentos"],["description","Descrição da oportunidade"],["instructions","Orientações para candidatura"],
];
const emptyApplications = { jobId:"", rows:[], nextCursor:null, loaded:false };
const match = (value, query) => String(value || "").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().includes(query.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase());
function Check({ checked, onChange, children, disabled = false }) {
  return <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="w-auto shrink-0" checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)}/>{children}</label>;
}
function JobStatus({ job }) {
  const open = jobIsOpen(job);
  return <span className={"rounded-full border px-2 py-1 text-xs font-semibold " + (open ? "border-emerald-500/50 text-emerald-600 dark:text-emerald-300" : "border-slate-400/40")}>
    {job.status === "open" && !open ? "Prazo expirado" : statusLabels[job.status]}
  </span>;
}

export function Recruitment({ data, member, tenantId, onOpenWebsite }) {
  const mode = useSyncExternalStore(subscribeConnection,connectionState,()=>"online");
  const [config,setConfig] = useState(null), [settings,setSettings] = useState(defaultRecruitmentSettings);
  const [tab,setTab] = useState("jobs"), [draft,setDraft] = useState(null), [editingId,setEditingId] = useState("");
  const [query,setQuery] = useState(""), [statusFilter,setStatusFilter] = useState("");
  const [jobId,setJobId] = useState(""), [applications,setApplications] = useState(emptyApplications);
  const [candidateQuery,setCandidateQuery] = useState(""), [candidateStatus,setCandidateStatus] = useState("");
  const [busy,setBusy] = useState(false), [error,setError] = useState(""), [message,setMessage] = useState("");
  const [reload,setReload] = useState(0);
  const [peopleSelection,setPeopleSelection] = useState(null);
  const online = mode === "online";
  const allowed = member?.role !== "seller" && can(member,"recruitment.manage");
  const peopleAllowed = allowed && can(member,PEOPLE_DEVELOPMENT_PERMISSION);
  useEffect(() => {
    if (!allowed || !online) return undefined;
    let active = true;
    recruitmentCall("read",{tenantId}).then(result=>{
      if (!active) return;
      setConfig(result); setSettings(result.settings); setError("");
    }).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[tenantId,allowed,online,reload]);
  if (!allowed) return <Card collapsible={false}>Sem acesso ao recrutamento.</Card>;
  const jobs = config?.jobs || [];
  const path = data?.subscription?.storeAccess?.path?.replace(/login$/, "home");
  const publicHref = path ? storefrontSectionUrl(path,"vagas") : "";
  const siteActive = data.settings?.enabledModules?.includes("website") && data.settings?.publicSite?.enabled === true;
  function editSetting(key,value){setSettings(previous=>({...previous,[key]:value}));}
  function editJob(key,value){setDraft(previous=>({...previous,[key]:value}));}
  async function execute(task, success = "") {
    if (busy || !online) return false;
    setBusy(true); setError(""); setMessage("");
    try { await task(); if(success)setMessage(success); return true; }
    catch(e){setError(e.message || "Não foi possível concluir a operação."); return false;}
    finally{setBusy(false);}
  }
  function applyConfig(result){setConfig(result);setSettings(result.settings);}
  async function saveSettings(event) {
    event.preventDefault();
    await execute(async()=>applyConfig(await recruitmentCall("saveSettings",{tenantId,settings:validateRecruitmentSettings(settings)})),"Configuração salva.");
  }
  async function saveJob(event) {
    event.preventDefault();
    const ok = await execute(async()=>{
      const job = validateRecruitmentJob({...draft,requirements:draft.requirements.map(item=>item.trim()).filter(Boolean)},config.settings);
      const result = await recruitmentCall("saveJob",{tenantId,jobId:editingId||undefined,job});
      applyConfig(result);
    },"Vaga salva.");
    if(ok){setDraft(null);setEditingId("");}
  }
  function startJob(job) {
    setTab("jobs"); setEditingId(job?.id || "");
    setDraft(job ? {...defaultRecruitmentJob(),...job,requirements:[...job.requirements]} : defaultRecruitmentJob());
  }
  const refreshJobList = () => {setReload(n=>n+1);setError("");};
  async function loadApplications(id,more = false) {
    if(!id)return;
    setJobId(id);setTab("applications");
    if(!more){setApplications({...emptyApplications,jobId:id});setCandidateQuery("");setCandidateStatus("");}
    await execute(async()=>{
      const result=await recruitmentCall("applications",{tenantId,jobId:id,cursor:more ? applications.nextCursor : undefined});
      setApplications(previous=>({jobId:id,rows:more && previous.jobId===id ? [...previous.rows,...result.applications] : result.applications,nextCursor:result.nextCursor,loaded:true}));
    });
  }
  async function updateStatus(id,status) {
    await execute(async()=>{
      await recruitmentCall("status",{tenantId,jobId,applicationId:id,status});
      setApplications(previous=>({...previous,rows:previous.rows.map(row=>row.id===id?{...row,status}:row)}));
    },"Etapa atualizada.");
  }
  async function removeCandidate(candidate) {
    if(!window.confirm("Excluir definitivamente os dados e o currículo desta candidatura?"))return;
    await execute(async()=>{
      await recruitmentCall("deleteApplication",{tenantId,jobId,applicationId:candidate.id});
      setApplications(previous=>({...previous,rows:previous.rows.filter(row=>row.id!==candidate.id)}));
    },"Candidatura excluída.");
  }
  const selectedJob=jobs.find(job=>job.id===jobId);
  const listedJobs=filterPublicJobs(jobs,{query}).filter(job=>!statusFilter||job.status===statusFilter);
  const candidates=applications.jobId===jobId ? applications.rows.filter(row=>(!candidateStatus||row.status===candidateStatus)&&match([row.name,row.email,row.experience].join(" "),candidateQuery)) : [];
  const disabled = busy || !online || !config;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-2">
      {[["jobs","Vagas",BriefcaseBusiness],["applications","Candidaturas",Users],...(peopleAllowed?[["people","Desenvolvimento de pessoas",GraduationCap]]:[]),["settings","Divulgação e configuração",Settings2]].map(([id,label,Icon])=>
        <button type="button" key={id} onClick={()=>{setPeopleSelection(null);setTab(id);}} aria-pressed={tab===id}
          className={"flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold "+(tab===id?"border-cyan-500 bg-cyan-500/15":"border-slate-400/30")}><Icon size={17}/>{label}</button>)}
      <button type="button" title="Atualizar vagas e configuração" aria-label="Atualizar vagas e configuração" disabled={!online||busy} onClick={refreshJobList} className="ml-auto grid size-11 place-items-center rounded-xl border border-slate-400/30 disabled:opacity-40"><RefreshCw size={18}/></button>
    </div>
    {!online && <p role="status" className="rounded-xl border border-amber-500/40 p-3 text-sm">Reconecte para consultar ou alterar vagas e candidaturas. Currículos não são armazenados no cache offline.</p>}
    {error && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-500/40 p-3 text-sm">{message}</p>}
    {!config && <Card collapsible={false}><p>{online ? "Carregando configurações de recrutamento..." : "Requer conexão online."}</p></Card>}
    {config && tab==="people" && peopleAllowed && online && <PeopleDevelopment tenantId={tenantId} selection={peopleSelection} onSelectionConsumed={()=>setPeopleSelection(null)}
      onCandidateLinked={(linkedJobId,id,personId)=>{setPeopleSelection(null);setApplications(previous=>previous.jobId!==linkedJobId?previous:{...previous,rows:previous.rows.map(row=>row.id===id?{...row,personId,hasPerson:Boolean(personId)}:row)});}}/>}
    {tab==="people"&&!online&&<Card collapsible={false}>As fichas e históricos não ficam armazenados offline. Reconecte para consultar.</Card>}
    {config && tab==="settings" && <Card title="Divulgação de oportunidades" collapsible={false} icon={Settings2}>
      <form className="space-y-4" onSubmit={saveSettings}>
        <Check checked={settings.enabled} onChange={v=>editSetting("enabled",v)}>Disponibilizar recrutamento no site público</Check>
        {!siteActive && <div className="rounded-xl border border-amber-500/40 p-3 text-sm">O módulo Site institucional precisa estar ativo e o site publicado para receber candidaturas. {can(member,"website.manage")&&data.settings.enabledModules?.includes("website")&&<button type="button" className="underline" onClick={onOpenWebsite}>Configurar site</button>}</div>}
        {siteActive&&publicHref&&<a href={publicHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-brand underline">Abrir página pública de vagas <ExternalLink size={15}/></a>}
        <Field label="Forma de divulgação"><select value={settings.mode} onChange={e=>editSetting("mode",e.target.value)}><option value="jobs">Vagas públicas e candidaturas por vaga</option><option value="email">Somente e-mail e orientações</option></select></Field>
        <Field label="E-mail para candidaturas" type="email" maxLength={254} required={settings.enabled&&settings.mode==="email"} value={settings.email} onChange={e=>editSetting("email",e.target.value)}/>
        <Field label="Apresentação da área de carreiras"><textarea rows={3} maxLength={1500} value={settings.introduction} onChange={e=>editSetting("introduction",e.target.value)}/></Field>
        <Field label="Orientações gerais"><textarea rows={3} maxLength={1800} value={settings.instructions} onChange={e=>editSetting("instructions",e.target.value)} placeholder="Como enviar o currículo, contato, prazos..."/></Field>
        {settings.mode==="jobs"&&<>
          <Field label="Aviso de privacidade das candidaturas" hint="Informe finalidade, prazo de guarda e canal para solicitar a exclusão dos dados."><textarea rows={3} maxLength={1500} value={settings.privacyNotice} onChange={e=>editSetting("privacyNotice",e.target.value)}/></Field>
          <Check checked={settings.carousel} onChange={v=>editSetting("carousel",v)}>Permitir vagas destacadas no carrossel</Check>
          <Check checked={settings.news} onChange={v=>editSetting("news",v)}>Permitir divulgação de vagas nas notícias</Check>
          <Check checked={settings.notice} onChange={v=>editSetting("notice",v)}>Permitir avisos de vagas no topo do site</Check>
          <p className="text-xs text-slate-500">Cada vaga tem seus próprios controles de destaque. Os avisos são exibidos no site, sem envio de e-mails ou notificações push.</p>
        </>}
        <Button disabled={disabled}>Salvar configuração</Button>
      </form>
    </Card>}
    {config && tab==="jobs" && <>
      {!draft&&<Card title="Vagas cadastradas" collapsible={false} icon={BriefcaseBusiness}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
            <Field label="Pesquisar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Título, local, área..."/></Field>
            <Field label="Situação"><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Todas</option>{JOB_STATUSES.map(status=><option key={status} value={status}>{statusLabels[status]}</option>)}</select></Field>
          </div>
          <Button type="button" disabled={disabled||jobs.length>=MAX_RECRUITMENT_JOBS} onClick={()=>startJob()} className="flex items-center gap-2"><Plus size={17}/> Nova vaga</Button>
        </div>
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg border border-slate-400/30 px-3 py-2">{jobs.length} de {MAX_RECRUITMENT_JOBS} vagas cadastradas</span>
          <span className="rounded-lg border border-emerald-500/40 px-3 py-2">{jobs.filter(job=>jobIsOpen(job)).length} abertas</span>
          <span className="rounded-lg border border-slate-400/30 px-3 py-2">{config.settings.enabled&&siteActive&&config.settings.mode==="jobs"?"Publicação habilitada":"Vagas não divulgadas no site"}</span>
        </div>
        {!listedJobs.length&&<p className="py-4 text-sm text-slate-500">Nenhuma vaga encontrada.</p>}
        <div className="divide-y divide-slate-400/20">
          {listedJobs.map(job=><article key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{job.title}</h3><JobStatus job={job}/></div><p className="text-sm text-slate-500 dark:text-slate-300">{[job.department,job.location,job.employment,job.modality].filter(Boolean).join(" · ")}</p>{job.deadline&&<p className="text-xs">Inscrições até {job.deadline.split("-").reverse().join("/")}</p>}</div>
            <div className="flex flex-wrap gap-2"><Button type="button" secondary disabled={disabled} onClick={()=>startJob(job)}>Editar</Button><Button type="button" secondary disabled={disabled} onClick={()=>void loadApplications(job.id)}>Candidaturas</Button>
              {siteActive&&config.settings.enabled&&config.settings.mode==="jobs"&&jobIsOpen(job)&&path&&<a aria-label="Ver vaga pública" href={storefrontSectionUrl(path,"vaga-"+job.id)} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl border border-slate-400/30"><ExternalLink size={16}/></a>}
              {job.status!=="open"&&<button type="button" title="Excluir vaga sem candidatos" aria-label={"Excluir vaga "+job.title} disabled={disabled} onClick={()=>{if(window.confirm("Excluir esta vaga? Apenas vagas sem candidaturas podem ser removidas."))void execute(async()=>applyConfig(await recruitmentCall("deleteJob",{tenantId,jobId:job.id})),"Vaga excluída.");}} className="grid size-10 place-items-center rounded-xl border border-red-500/40 text-red-600 disabled:opacity-40"><Trash2 size={17}/></button>}
            </div>
          </article>)}
        </div>
      </Card>}
      {draft&&<Card title={editingId?"Editar vaga":"Nova vaga"} collapsible={false}>
        <form className="space-y-5" onSubmit={saveJob}>
          <div className="grid gap-3 md:grid-cols-2">
            {jobFields.map(([key,label])=><div key={key} className={JOB_FIELDS[key]>300?"md:col-span-2":""}><Field label={label}
              required={key==="title"}>{JOB_FIELDS[key]>300?<textarea rows={3} maxLength={JOB_FIELDS[key]} value={draft[key]} onChange={e=>editJob(key,e.target.value)}/>:<input required={key==="title"} maxLength={JOB_FIELDS[key]} value={draft[key]} onChange={e=>editJob(key,e.target.value)}/>}</Field></div>)}
            <Field label="Prazo final (opcional)" type="date" value={draft.deadline} onChange={e=>editJob("deadline",e.target.value)}/>
            <Field label="Situação"><select value={draft.status} onChange={e=>editJob("status",e.target.value)}>{JOB_STATUSES.map(status=><option key={status} value={status}>{statusLabels[status]}</option>)}</select></Field>
            <Field label="Candidatura"><select value={draft.applicationMode} onChange={e=>editJob("applicationMode",e.target.value)}><option value="form">Formulário pelo site</option><option value="email">E-mail, seguindo orientações</option><option value="both">Formulário ou e-mail</option></select></Field>
            {draft.applicationMode!=="form"&&<Field label="E-mail específico (opcional)" type="email" maxLength={254} value={draft.email} onChange={e=>editJob("email",e.target.value)} placeholder={config.settings.email||"Utiliza o e-mail geral"}/>}
          </div>
          {draft.applicationMode!=="email"&&<div className="space-y-3 rounded-xl border border-slate-400/30 p-4">
            <h3 className="font-semibold">Exigências do formulário</h3>
            <Check checked={draft.requirePhone} onChange={v=>editJob("requirePhone",v)}>Telefone obrigatório</Check>
            <Check checked={draft.requireExperience} onChange={v=>editJob("requireExperience",v)}>Descrição da experiência obrigatória</Check>
            <Field label="Currículo"><select value={draft.resume} onChange={e=>editJob("resume",e.target.value)}><option value="required">Obrigatório (texto ou PDF de até 2 MB)</option><option value="optional">Opcional</option><option value="hidden">Não solicitar currículo</option></select></Field>
          </div>}
          <Field label="Requisitos profissionais obrigatórios (um por linha)" hint="Até 10 requisitos objetivos, autodeclarados pelo candidato. Não solicite dados sensíveis ou critérios discriminatórios."><textarea rows={4} value={draft.requirements.join("\n")} onChange={e=>editJob("requirements",e.target.value.split("\n"))} placeholder={"Ex.: Disponibilidade para o horário informado\nExperiência com atendimento"}/></Field>
          <p className="text-xs text-slate-500">O formulário exige a confirmação de todos os requisitos. Candidaturas por e-mail são conferidas manualmente.</p>
          <div className="space-y-1 rounded-xl border border-slate-400/30 p-4">
            <h3 className="font-semibold">Destaques públicos</h3>
            <Check checked={draft.highlight} onChange={v=>editJob("highlight",v)}>Destacar vaga no carrossel</Check>
            <Check checked={draft.news} onChange={v=>editJob("news",v)}>Destacar vaga nas notícias</Check>
            <Check checked={draft.notice} onChange={v=>editJob("notice",v)}>Mostrar aviso de vaga no site</Check>
          </div>
          <div className="flex flex-wrap gap-2"><Button disabled={disabled}>Salvar vaga</Button><Button type="button" secondary onClick={()=>{setDraft(null);setEditingId("");}}>Cancelar</Button></div>
        </form>
      </Card>}
    </>}
    {config && tab==="applications" && <Card title="Candidaturas" collapsible={false} icon={Users}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Vaga"><select disabled={disabled} value={jobId} onChange={e=>{if(e.target.value)void loadApplications(e.target.value);else{setJobId("");setApplications(emptyApplications);}}}><option value="">Selecione uma vaga</option>{jobs.map(job=><option key={job.id} value={job.id}>{job.title}</option>)}</select></Field>
        <Field label="Pesquisar candidatos"><input value={candidateQuery} onChange={e=>setCandidateQuery(e.target.value)} placeholder="Nome, e-mail ou experiência"/></Field>
        <Field label="Etapa"><select value={candidateStatus} onChange={e=>setCandidateStatus(e.target.value)}><option value="">Todas</option>{APPLICATION_STATUSES.map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></Field>
      </div>
      {selectedJob&&<div className="my-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm">{candidates.length} de {applications.rows.length} candidaturas carregadas. Os filtros atuam sobre os registros carregados.</p><Button type="button" secondary disabled={disabled} onClick={()=>void loadApplications(jobId)}>Atualizar candidaturas</Button></div>}
      {busy&&!applications.loaded&&<p role="status">Consultando candidaturas...</p>}
      {selectedJob&&applications.loaded&&!candidates.length&&<p className="py-5 text-sm">Nenhuma candidatura corresponde aos filtros.</p>}
      <div className="space-y-3">{candidates.map(candidate=><article key={candidate.id} className="space-y-3 rounded-xl border border-slate-400/30 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{candidate.name}</h3><p className="break-all text-sm">{candidate.email}{candidate.phone?" · "+candidate.phone:""}</p><p className="text-xs text-slate-500">{new Date(candidate.createdAt).toLocaleString("pt-BR")}</p></div><Field label="Etapa"><select disabled={disabled||Boolean(candidate.personId||candidate.hasPerson)} value={candidate.status} onChange={e=>void updateStatus(candidate.id,e.target.value)}>{APPLICATION_STATUSES.map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></Field></div>
        {candidate.experience&&<details><summary className="cursor-pointer font-medium">Experiência</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{candidate.experience}</p></details>}
        {candidate.confirmedRequirements?.length>0&&<details><summary className="cursor-pointer font-medium">Requisitos autodeclarados</summary><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{candidate.confirmedRequirements.map((requirement,i)=><li key={i}>{requirement}</li>)}</ul></details>}
        {candidate.resumeText&&<details><summary className="cursor-pointer font-medium">Currículo em texto</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{candidate.resumeText}</p></details>}
        <div className="flex flex-wrap gap-2">
          {candidate.resumeChunks>0&&<Button type="button" secondary disabled={disabled} onClick={()=>void execute(async()=>downloadResume((await recruitmentCall("download",{tenantId,jobId,applicationId:candidate.id})).pdf))} className="flex items-center gap-2"><Download size={16}/> Baixar currículo PDF</Button>}
          <a className="inline-flex min-h-10 items-center rounded-xl border border-slate-400/30 px-3 text-sm font-semibold" href={"mailto:"+candidate.email}>Contatar por e-mail</a>
          {peopleAllowed&&candidate.status==="accepted"&&<Button type="button" disabled={disabled} onClick={()=>{setPeopleSelection(candidate);setTab("people");}}>{candidate.personId?"Abrir ficha do colaborador":"Criar ficha do colaborador"}</Button>}
          <Button type="button" secondary disabled={disabled} onClick={()=>void removeCandidate(candidate)} className="text-red-600">Excluir dados</Button>
        </div>
      </article>)}</div>
      {applications.nextCursor&&<Button type="button" secondary disabled={disabled} onClick={()=>void loadApplications(jobId,true)}>Carregar mais candidaturas</Button>}
    </Card>}
  </div>;
}
