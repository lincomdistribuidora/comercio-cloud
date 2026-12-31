import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { Button } from "./ui";

const empty = () => ({title:"",segment:"",description:"",kind:"template",pricing:"estimate",price:"",model:"orbita_standard",developerPercent:50,repositoryUrl:"",contactUrl:"",rightsConfirmed:false,published:false});
const css = "mt-1 block w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700";
export function DeveloperProjects({ active }) {
  const { t } = useTranslation();
  const [projects,setProjects] = useState(null), [draft,setDraft] = useState(empty);
  const [busy,setBusy] = useState(false), [error,setError] = useState(""), [notice,setNotice] = useState("");
  useEffect(()=>{
    let live=true;
    httpsCallable(firebase.functions,"developerProjects")({action:"list"})
      .then(({data})=>{if(live)setProjects(data.projects || []);})
      .catch(cause=>{if(live)setError(cause.message);});
    return ()=>{live=false;};
  },[]);
  const change = (key,value) => setDraft(current=>({...current,[key]:value}));
  const pool = draft.model==="orbita_standard" ? 50 : 100;
  async function save(event) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try {
      const {data} = await httpsCallable(firebase.functions,"developerProjects")({action:"save",...(draft.id ? {id:draft.id} : {}),project:{
        ...draft,priceCents:draft.pricing === "estimate" ? null : Math.round(Number(draft.price)*100),
      }});
      setProjects(current=>[data.project,...(current||[]).filter(project=>project.id!==data.project.id)]);
      setDraft({...data.project,price:data.project.priceCents==null?"":String(data.project.priceCents/100)});
      setNotice(t("developerProjects.saved"));
    } catch(cause) {setError(cause.message);}
    finally {setBusy(false);}
  }
  return <section className="space-y-5 rounded-2xl border border-current/15 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{t("developerWorkspace.projects")}</h2><p className="mt-2 text-sm text-slate-500">{t("developerProjects.intro")}</p></div><Button type="button" secondary onClick={()=>{setDraft(empty());setNotice("");setError("");}}>{t("developerProjects.new")}</Button></div>
    {projects===null && !error && <p role="status">{t("loading")}</p>}
    {projects?.length===0 && <p className="text-sm text-slate-500">{t("developerProjects.empty")}</p>}
    {!!projects?.length && <div className="grid gap-2 sm:grid-cols-2">{projects.map(project=><button type="button" key={project.id} disabled={busy} onClick={()=>{setDraft({...project,price:project.priceCents==null?"":String(project.priceCents/100)});setNotice("");setError("");}} className={`rounded-xl border p-3 text-left ${draft.id===project.id?"border-cyan-500":"border-current/15"}`}><b className="block">{project.title}</b><span className="text-xs text-slate-500">{project.segment} · {t("developerProjects."+project.kind)} · {t(project.published?"developerProjects.published":"developerProjects.draft")}</span></button>)}</div>}
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm">{t("developerProjects.name")}<input className={css} required maxLength={100} value={draft.title} onChange={e=>change("title",e.target.value)}/></label>
      <label className="text-sm">{t("developerProjects.segment")}<input className={css} required maxLength={100} value={draft.segment} onChange={e=>change("segment",e.target.value)}/></label>
      <label className="text-sm">{t("developerProjects.kind")}<select className={css} value={draft.kind} onChange={e=>setDraft(current=>({...current,kind:e.target.value,published:false}))}><option value="template">{t("developerProjects.template")}</option><option value="contribution">{t("developerProjects.contribution")}</option></select></label>
      <label className="text-sm">{t("developerProjects.repository")}<input className={css} type="url" required={draft.kind==="contribution"} value={draft.repositoryUrl} onChange={e=>change("repositoryUrl",e.target.value)} placeholder="https://github.com/owner/repository"/></label>
      <label className="text-sm sm:col-span-2">{t("developerProjects.description")}<textarea className={css} required rows={4} maxLength={1200} value={draft.description} onChange={e=>change("description",e.target.value)}/></label>
      <label className="text-sm">{t("developerProjects.pricing")}<select className={css} value={draft.pricing} onChange={e=>change("pricing",e.target.value)}>{["estimate","monthly","one_time"].map(value=><option key={value} value={value}>{t("developerProjects."+value)}</option>)}</select></label>
      {draft.pricing!=="estimate" && <label className="text-sm">{t("developerProjects.price")}<input className={css} type="number" min="0" max="1000000" step="0.01" required value={draft.price} onChange={e=>change("price",e.target.value)}/></label>}
      <label className="text-sm">{t("developerProjects.model")}<select className={css} value={draft.model} onChange={e=>setDraft(current=>({...current,model:e.target.value,developerPercent:e.target.value==="orbita_standard"?50:100}))}><option value="orbita_standard">{t("developerProjects.orbita_standard")}</option><option value="independent">{t("developerProjects.independent")}</option></select></label>
      <label className="text-sm">{t("developerProjects.share")} (%)<input className={css} type="number" min="0" max={pool} step="1" required value={draft.developerPercent} onChange={e=>change("developerPercent",Number(e.target.value))}/></label>
      <div className="rounded-xl bg-slate-500/10 p-3 text-sm sm:col-span-2">{t("developerProjects.split",{collaborators:pool-draft.developerPercent,bonus:draft.model==="orbita_standard"?20:0,operation:draft.model==="orbita_standard"?30:0})}</div>
      {draft.kind==="template" && <><label className="text-sm sm:col-span-2">{t("developerProjects.contact")}<input className={css} type="url" value={draft.contactUrl} required={draft.published} onChange={e=>change("contactUrl",e.target.value)}/></label><label className="flex gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={draft.rightsConfirmed} onChange={e=>setDraft(current=>({...current,rightsConfirmed:e.target.checked,published:e.target.checked&&current.published}))}/>{t("developerProjects.rights")}</label><label className="flex gap-2 text-sm sm:col-span-2"><input type="checkbox" disabled={!draft.published && (!active || !draft.rightsConfirmed)} checked={draft.published} onChange={e=>change("published",e.target.checked)}/>{t("developerProjects.publish")}</label>{!active&&<p className="text-xs text-slate-500 sm:col-span-2">{t("developerProjects.approval")}</p>}</>}
      <p className="text-xs leading-5 text-slate-500 sm:col-span-2">{t("developerProjects.disclaimer")}</p>
      {error&&<p role="alert" className="text-sm text-rose-600 sm:col-span-2">{error}</p>}{notice&&<p role="status" className="text-sm text-emerald-600 sm:col-span-2">{notice}</p>}
      <div><Button disabled={busy || projects===null}>{busy?t("partnerPortal.saving"):t("developerProjects.save")}</Button></div>
    </form>
  </section>;
}
