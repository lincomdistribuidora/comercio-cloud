import { useState } from "react";
import { BriefcaseBusiness, ChevronLeft, ChevronRight, MapPin, Search, ArrowRight, Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { recruitmentCall, encodeResume } from "../application/recruitmentApi.js";
import { filterPublicJobs } from "../domain/recruitment.js";
import { storefrontSectionUrl } from "../domain/storefront.js";
import { Button, Field } from "./ui";

const jobHref = (path,job) => storefrontSectionUrl(path,"vaga-"+job.id);
const jobMail = (email, title, body="") => "mailto:"+email+"?subject="+encodeURIComponent("Candidatura: "+title)+(body?"&body="+encodeURIComponent(body):"");
const details = ["salary","benefits","careerPlan","schedule","duties","experience","education","description"];
const blankFilters = () => ({query:"",location:"",employment:"",modality:""});
const blankForm = () => ({name:"",email:"",phone:"",experience:"",resumeText:"",website:""});
export function RecruitmentHighlights({ recruitment, path }) {
  const { t }=useTranslation();
  const [index,setIndex]=useState(0);
  const jobs=(recruitment?.jobs||[]).filter(job=>job.highlight);
  if(!jobs.length)return null;
  const selected=jobs[index%jobs.length];
  return <section aria-label={t("recruitment.featured")} className="rounded-3xl border border-current/15 bg-surface p-5 sm:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-brand"><BriefcaseBusiness size={22}/>{t("recruitment.featured")}</h2>
      {jobs.length>1&&<div className="flex items-center gap-2">
        <button type="button" aria-label={t("recruitment.previous")} onClick={()=>setIndex((index%jobs.length+jobs.length-1)%jobs.length)} className="grid size-10 place-items-center rounded-xl border border-current/20"><ChevronLeft size={20}/></button>
        <span className="text-xs tabular-nums">{index%jobs.length+1}/{jobs.length}</span>
        <button type="button" aria-label={t("recruitment.next")} onClick={()=>setIndex((index+1)%jobs.length)} className="grid size-10 place-items-center rounded-xl border border-current/20"><ChevronRight size={20}/></button>
      </div>}
    </div>
    <div aria-live="polite" className="mt-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0"><h3 className="break-words text-2xl font-bold sm:text-3xl">{selected.title}</h3><p className="mt-2 text-sm opacity-80">{[selected.location,selected.employment,selected.modality].filter(Boolean).join(" · ")}</p>{selected.salary&&<p className="mt-2 font-semibold">{selected.salary}</p>}</div>
      <a href={jobHref(path,selected)} className="flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white">{t("recruitment.viewJob")} <ArrowRight size={18}/></a>
    </div>
  </section>;
}
export function RecruitmentNotices({ recruitment, path }) {
  const { t }=useTranslation();
  const jobs=(recruitment?.jobs||[]).filter(job=>job.notice);
  if(!jobs.length)return null;
  return <aside className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3 px-5 py-3 text-sm lg:px-10" aria-label={t("recruitment.notice")}><Bell size={18} className="shrink-0 text-brand"/><span className="font-semibold">{t("recruitment.notice")}</span>
    {jobs.map(job=><a key={job.id} href={jobHref(path,job)} className="rounded-lg border border-current/15 px-2.5 py-1.5 underline underline-offset-2">{job.title}</a>)}
  </aside>;
}
export function RecruitmentNews({ recruitment,path }) {
  const {t}=useTranslation();
  const jobs=(recruitment?.jobs||[]).filter(job=>job.news);
  if(!jobs.length)return null;
  return <div className="grid gap-4 md:grid-cols-2">{jobs.map(job=><article key={job.id} className="rounded-2xl border border-current/15 bg-surface p-5">
    <p className="text-xs font-semibold text-brand">{t("recruitment.opening")}</p>
    <h3 className="mt-2 text-xl font-semibold">{job.title}</h3>
    {job.location&&<p className="mt-2 text-sm">{job.location}</p>}
    <a href={jobHref(path,job)} className="mt-4 inline-flex items-center gap-2 font-semibold text-brand underline">{t("recruitment.viewJob")} <ArrowRight size={15}/></a>
  </article>)}</div>;
}
function ApplyForm({job, recruitment, path, company, onCancel}) {
  const {t}=useTranslation();
  const [form,setForm]=useState(blankForm),[confirmed,setConfirmed]=useState([]),[consentVersion,setConsentVersion]=useState(null);
  const [file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(false);
  const change=(key,value)=>setForm(previous=>({...previous,[key]:value}));
  const requirements=job.requirements||[];
  const notice = recruitment.privacyNotice || "";
  const consent = consentVersion === notice;
  const allConfirmed=requirements.every(item=>confirmed.includes(item));
  async function submit(event){
    event.preventDefault();
    if(busy||!allConfirmed||!consent)return;
    setBusy(true);setError("");
    try{
      const resumePdf=job.resume==="hidden"?"":await encodeResume(file);
      await recruitmentCall("apply",{path,jobId:job.id,resumePdf,application:{...form,consent,privacyNotice:recruitment.privacyNotice||"",
        confirmedRequirements:requirements.filter(item=>confirmed.includes(item))}});
      setSuccess(true);setForm(blankForm());setFile(null);setConfirmed([]);setConsentVersion(null);
    }catch(e){setError(e.message||t("recruitment.error"));}
    finally{setBusy(false);}
  }
  if(success)return <div role="status" className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4"><p className="font-semibold">{t("recruitment.received")}</p><p className="text-sm">{t("recruitment.receivedHint")}</p><Button type="button" secondary onClick={onCancel}>{t("recruitment.close")}</Button></div>;
  return <form onSubmit={submit} className="mt-4 space-y-4 rounded-xl border border-current/15 p-4">
    <h4 className="text-lg font-semibold">{t("recruitment.applyTitle",{title:job.title})}</h4>
    <p className="text-sm opacity-80">{t("recruitment.oneApplication")}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t("recruitment.name")} required autoComplete="name" maxLength={120} value={form.name} onChange={e=>change("name",e.target.value)}/>
      <Field label={t("recruitment.email")} required type="email" autoComplete="email" maxLength={254} value={form.email} onChange={e=>change("email",e.target.value)}/>
      <Field label={t("recruitment.phone")} type="tel" autoComplete="tel" required={job.requirePhone} maxLength={40} value={form.phone} onChange={e=>change("phone",e.target.value)}/>
    </div>
    <Field label={t("recruitment.experience")}><textarea required={job.requireExperience} maxLength={2500} rows={3} value={form.experience} onChange={e=>change("experience",e.target.value)}/></Field>
    {job.resume!=="hidden"&&<div className="space-y-3">
      <p className="text-sm font-medium">{job.resume==="required"?t("recruitment.resumeRequired"):t("recruitment.resumeOptional")}</p>
      <Field label={t("recruitment.pdf")}><input type="file" accept="application/pdf,.pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/></Field>
      <Field label={t("recruitment.resumeText")}><textarea rows={4} maxLength={12000} value={form.resumeText} onChange={e=>change("resumeText",e.target.value)}/></Field>
    </div>}
    {requirements.length>0&&<fieldset className="space-y-2 rounded-xl border border-current/15 p-3"><legend className="px-1 font-semibold">{t("recruitment.requirements")}</legend>
      <p className="text-sm">{t("recruitment.confirmRequirements")}</p>
      {requirements.map((item,i)=><label key={i} className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-0.5 w-auto shrink-0" checked={confirmed.includes(item)} onChange={e=>setConfirmed(previous=>e.target.checked?[...previous,item]:previous.filter(v=>v!==item))}/><span>{item}</span></label>)}
    </fieldset>}
    <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={e=>change("website",e.target.value)}/></label></div>
    <div className="space-y-2 rounded-xl border border-current/15 p-3 text-sm">
      <p className="font-medium">{t("recruitment.privacy")}</p>
      <p className="whitespace-pre-wrap">{recruitment.privacyNotice||t("recruitment.defaultPrivacy",{company})}</p>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 w-auto shrink-0" required checked={consent} onChange={e=>setConsentVersion(e.target.checked ? notice : null)}/>{t("recruitment.consent",{company})}</label>
    </div>
    {error&&<p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={busy||!allConfirmed||!consent}>{busy?t("recruitment.sending"):t("recruitment.submit")}</Button><Button type="button" secondary disabled={busy} onClick={onCancel}>{t("recruitment.cancel")}</Button></div>
  </form>;
}
export function PublicRecruitment({ recruitment, path, company, section }) {
  const { t }=useTranslation();
  const [filterState,setFilterState]=useState(()=>({section,values:blankFilters()}));
  const [applyId,setApplyId]=useState("");
  if(!recruitment)return null;
  const jobs=recruitment.jobs||[];
  // Links do carrossel e notícias redefinem a busca da seção, mas os filtros
  // selecionados depois continuam funcionando normalmente.
  const filters=filterState.section===section?filterState.values:blankFilters();
  const visible=filterPublicJobs(jobs,filters);
  const set=(key,value)=>setFilterState({section,values:{...filters,[key]:value}});
  const options=key=>[...new Set(jobs.map(job=>job[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  return <section id="vagas" className="scroll-mt-8 space-y-5" aria-labelledby="vacancies-heading">
    <div><p className="text-sm font-semibold text-brand">{t("recruitment.careers")}</p><h2 id="vacancies-heading" className="mt-2 text-3xl font-semibold">{t("recruitment.title")}</h2>
      {recruitment.introduction&&<p className="mt-3 whitespace-pre-wrap opacity-90">{recruitment.introduction}</p>}
      {recruitment.instructions&&<p className="mt-3 whitespace-pre-wrap text-sm">{recruitment.instructions}</p>}</div>
    {recruitment.mode==="email"?<div className="rounded-2xl border border-current/15 bg-surface p-5"><p className="mb-3">{t("recruitment.emailHint")}</p><a href={jobMail(recruitment.email,t("recruitment.spontaneous"))} className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white">{recruitment.email} <ArrowRight size={17}/></a></div>:<>
      {jobs.length>0&&<div className="grid gap-3 rounded-2xl border border-current/15 bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("recruitment.search")}><div className="flex items-center gap-2"><Search size={18}/><input aria-label={t("recruitment.search")} value={filters.query} onChange={e=>set("query",e.target.value)} placeholder={t("recruitment.searchHint")}/></div></Field>
        {["location","employment","modality"].map(key=><Field key={key} label={t("recruitment."+key)}><select value={filters[key]} onChange={e=>set(key,e.target.value)}><option value="">{t("recruitment.all")}</option>{options(key).map(value=><option key={value} value={value}>{value}</option>)}</select></Field>)}
      </div>}
      <p aria-live="polite" className="text-sm opacity-80">{t("recruitment.count",{count:visible.length})}</p>
      {!visible.length&&<p className="rounded-xl border border-current/15 p-5">{t("recruitment.empty")}</p>}
      <div className="grid gap-4 lg:grid-cols-2">{visible.map(job=><article id={"vaga-"+job.id} key={job.id} className="scroll-mt-8 space-y-4 rounded-2xl border border-current/15 bg-surface p-5">
        <div><h3 className="text-xl font-semibold">{job.title}</h3>{job.department&&<p className="mt-1 text-sm opacity-75">{job.department}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">{job.location&&<span className="flex items-center gap-1"><MapPin size={15}/>{job.location}</span>}{[job.employment,job.modality].filter(Boolean).map((value,i)=><span key={i} className="rounded-md border border-current/15 px-2 py-1">{value}</span>)}</div></div>
        {job.salary&&<p className="text-lg font-bold text-brand">{job.salary}</p>}
        {job.deadline&&<p className="text-sm">{t("recruitment.deadline",{date:job.deadline.split("-").reverse().join("/")})}</p>}
        {(details.some(key=>job[key]) || job.requirements?.length>0 || job.instructions) && <details open={section==="vaga-"+job.id || undefined} className="rounded-xl border border-current/15 p-3"><summary className="cursor-pointer font-semibold">{t("recruitment.details")}</summary>
          <div className="mt-3 space-y-3">{details.filter(key=>job[key]).map(key=><div key={key}><h4 className="text-sm font-semibold">{t("recruitment."+key)}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm">{job[key]}</p></div>)}
            {job.requirements?.length>0&&<div><h4 className="font-semibold">{t("recruitment.requirements")}</h4><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{job.requirements.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}
            {job.instructions&&<p className="whitespace-pre-wrap text-sm">{job.instructions}</p>}
          </div>
        </details>}
        <div className="flex flex-wrap gap-2">
          {job.applicationMode!=="email"&&<Button type="button" onClick={()=>setApplyId(previous=>previous===job.id?"":job.id)}>{t("recruitment.apply")}</Button>}
          {job.applicationMode!=="form"&&job.email&&<a href={jobMail(job.email,job.title)} className="inline-flex items-center rounded-xl border border-current/20 px-4 py-2.5 text-sm font-semibold">{t("recruitment.applyEmail")}</a>}
        </div>
        {applyId===job.id&&job.applicationMode!=="email"&&<ApplyForm key={job.id} job={job} recruitment={recruitment} path={path} company={company} onCancel={()=>setApplyId("")}/>}
      </article>)}</div>
    </>}
  </section>;
}
