import { SupportAssistance } from "../components/SupportAssistance";
import { useCallback, useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { Button, Card, Field } from "../components/ui";
import Auth from "./Auth";
import { NotificationPreferences } from "../components/NotificationPreferences";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../components/LanguageSelector";

const statusIds = ["open","in_progress","waiting_user","resolved","closed"];
const priorityIds = ["low","normal","high","urgent"];
function ticketDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value === "number") return new Date(value);
  if (typeof value === "string") return new Date(value);
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  if (typeof value._seconds === "number") return new Date(value._seconds * 1000);
  return null;
}
const allowedTypes = ["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export function Support({ embedded = false }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ja" ? "ja-JP" : i18n.language === "en" ? "en-US" : "pt-BR";
  const [user,setUser] = useState(undefined);
  const [supportHash,setSupportHash] = useState(()=>window.location.hash);
  useEffect(()=>{
    const update=()=>setSupportHash(window.location.hash);
    window.addEventListener("hashchange",update);
    return ()=>window.removeEventListener("hashchange",update);
  },[]);
  const supportParams = new URLSearchParams(embedded ? "" : supportHash.split("?")[1] || "");
  const tenantId = supportParams.get("tenantId") || "";
  const ticketId = supportParams.get("ticketId") || "";
  const partnerSource = supportParams.get("source") === "socio";
  const requestedType = supportParams.get("type") === "new_module" ? "new_module" : "existing_issue";
  const [tickets,setTickets] = useState([]);
  const [isAdmin,setIsAdmin] = useState(null);
  const [filters,setFilters] = useState({from:"",to:"",type:"",priority:"",status:"",sort:"newest"});
  const [priorityDraft,setPriorityDraft] = useState({});
  const [loading,setLoading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [files,setFiles] = useState([]);
  const [reply,setReply] = useState({});
  const [adminNote,setAdminNote] = useState({});
  const [statusDraft,setStatusDraft] = useState({});
  const loadSequence = useRef(0);
  const invalidateLoad = useCallback(()=>{loadSequence.current++;},[]);
  useEffect(()=>{
    let observedUid;
    const unsubscribe=repository.observe(session=>{
      if(observedUid !== session?.uid){
        observedUid=session?.uid;
        invalidateLoad();
        setIsAdmin(null); setTickets([]); setError(""); setLoading(false);
      }
      setUser(session);
    });
    return ()=>{invalidateLoad(); unsubscribe?.();};
  },[invalidateLoad]);
  const load = useCallback(async () => {
    if (!user) return;
    const sequence=++loadSequence.current;
    setLoading(true); setError("");
    try {
      const {data} = await httpsCallable(firebase.functions,"supportTickets")({action:"list",...(ticketId?{ticketId}:{})});
      if(sequence !== loadSequence.current) return;
      setIsAdmin(data?.isAdmin === true);
      setTickets(Array.isArray(data?.tickets) ? data.tickets : (Array.isArray(data) ? data : []));
    } catch { if(sequence === loadSequence.current) { setIsAdmin(null); setTickets([]); setError(t("support.loadError")); } }
    finally { if(sequence === loadSequence.current) setLoading(false); }
  }, [user, t, ticketId]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function create(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    const selected=[...files];
    if(selected.some(file=>!allowedTypes.includes(file.type)||file.size>20*1024*1024)) {
      setError(t("support.invalidAttachment"));
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const created=await httpsCallable(firebase.functions,"supportTickets")({
        action:"create",
        type:data.get("type"),
        title:data.get("title"),
        category:data.get("category"),
        priority:data.get("priority"),
        description:data.get("description"),
        tenantId,
      });
      for(const file of selected) {
        const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);
        const storagePath="support/"+user.uid+"/"+created.data.id+"/"+crypto.randomUUID()+"-"+safeName;
        await uploadBytes(ref(firebase.storage,storagePath),file,{contentType:file.type});
        await httpsCallable(firebase.functions,"supportTickets")({
          action:"attach",ticketId:created.data.id,storagePath,name:file.name,size:file.size,type:file.type,
        });
      }
      form.reset(); setFiles([]); setNotice(t("support.ticketRegistered", { number: created.data.number }));
      await load();
    } catch { setError(t("support.createError")); }
    finally { setBusy(false); }
  }
  async function sendReply(ticketId) {
    const body=String(reply[ticketId]||"").trim();
    if(!body) return;
    setBusy(true); setError("");
    try {
      await httpsCallable(firebase.functions,"supportTickets")({action:"reply",ticketId,body});
      setReply(current=>({...current,[ticketId]:""}));
      await load();
    } catch { setError(t("support.replyError")); }
    finally { setBusy(false); }
  }
  async function updateTicket(ticket) {
    setBusy(true); setError("");
    try {
      await httpsCallable(firebase.functions,"supportTickets")({
        action:"update",ticketId:ticket.id,status:statusDraft[ticket.id]||ticket.status,priority:priorityDraft[ticket.id]||ticket.priority,note:adminNote[ticket.id]||"",
      });
      setNotice(t("support.ticketUpdated"));
      setStatusDraft(v=>{const n={...v};delete n[ticket.id];return n;});
      setPriorityDraft(v=>{const n={...v};delete n[ticket.id];return n;});
      setAdminNote(v=>{const n={...v};delete n[ticket.id];return n;});
      await load();
    } catch { setError(t("support.updateError")); }
    finally { setBusy(false); }
  }
  async function reopenTicket(ticketId) {
    setBusy(true); setError(""); setNotice("");
    try {
      await httpsCallable(firebase.functions,"supportTickets")({action:"reopen",ticketId});
      setNotice(t("support.ticketReopened"));
      setStatusDraft(v=>{const n={...v};delete n[ticketId];return n;});
      await load();
    } catch { setError(t("support.reopenError")); }
    finally { setBusy(false); }
  }
  async function openAttachment(file) {
    try {
      const url=file.signedUrl || await getDownloadURL(ref(firebase.storage,file.storagePath));
      window.open(url,"_blank","noopener,noreferrer");
    } catch { setError(t("support.attachmentOpenError")); }
  }
  if(user===undefined) return <main className="p-8">{t("support.loadingSupport")}</main>;
  if(!user) return embedded ? <p role="alert">{t("denied")}</p> : <Auth partner={partnerSource} initialRegister={partnerSource}/>;
  // The embedded menu is a presentation choice, not an authorization grant.
  // Never show administration or customer controls until the callable
  // confirms the signed-in user's actual role.
  if(isAdmin === null) return <div className="space-y-3">
    {error ? <><p role="alert">{error}</p><Button secondary disabled={loading} onClick={load}>{t("support.refresh")}</Button></> : <p role="status">{t("support.loadingSupport")}</p>}
  </div>;
  if(embedded && !isAdmin) return <p role="alert">{t("denied")}</p>;
  const visibleTickets = tickets.filter(ticket => {
    if (!isAdmin) return true;
    if (tenantId && ticket.tenantId !== tenantId) return false;
    const opened = ticketDate(ticket.createdAt);
    if (filters.from && (!opened || opened < new Date(filters.from + "T00:00:00"))) return false;
    if (filters.to && (!opened || opened > new Date(filters.to + "T23:59:59.999"))) return false;
    if (filters.type && ticket.type !== filters.type) return false;
    if (filters.priority && ticket.priority !== filters.priority) return false;
    if (filters.status && ticket.status !== filters.status) return false;
    return true;
  }).sort((a,b) => {
    const av = ticketDate(a.createdAt)?.getTime() || 0;
    const bv = ticketDate(b.createdAt)?.getTime() || 0;
    return filters.sort === "oldest" ? av-bv : bv-av;
  });
  const Container = embedded ? "section" : "main";
  return <Container className={embedded ? "orbita-fluid space-y-5" : "mx-auto orbita-fluid space-y-6 p-6 lg:p-10"}>
    {!embedded && <nav aria-label={t("support.navigation")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><LanguageSelector compact /><a className="font-semibold text-brand" href="/#/home">{t("support.orbitaHome")}</a><div className="flex flex-wrap gap-2 text-sm"><a className="rounded-lg px-3 py-2 underline" href="/#/parceiros">{t("support.partnerBenefits")}</a>{partnerSource&&<a className="rounded-lg px-3 py-2 underline" href="/#/parceiros/portal">{t("support.backToPartner")}</a>}<a className="rounded-lg px-3 py-2 underline" href="/#/login">{t("support.enterAsCustomer")}</a></div></nav>}
    <header><p className="text-sm font-semibold uppercase tracking-widest text-brand">{t("support.orbitaSupport")}</p><h1 className="mt-2 text-3xl font-semibold">{t("support.title")}</h1><p className="mt-2 text-sm text-slate-500">{isAdmin ? t("support.adminDescription") : t("support.customerDescription")}</p><p className="mt-2 text-sm">{t("support.destination")} <strong>yuri.takeo.miyazaki@gmail.com</strong></p></header>
    {!isAdmin&&<NotificationPreferences compact supportOnly />}
    {!isAdmin&&<Card title={t("support.openTicket")}>
      <form onSubmit={create} className="orbita-adaptive-grid grid gap-4 sm:grid-cols-2">
        <label>{t("support.requestType")}<select name="type" defaultValue={requestedType} className="block w-full rounded border p-2"><option value="existing_issue">{t("support.existingIssue")}</option><option value="new_module">{t("support.newModuleRequest")}</option></select></label>
        <Field label={t("support.category")} name="category" required placeholder={t("support.categoryPlaceholder")}/>
        <Field label={t("support.subject")} name="title" required maxLength={120}/>
        <label>{t("support.priority")}<select name="priority" className="block w-full rounded border p-2"><option value="normal">{t("support.priorities.normal")}</option><option value="low">{t("support.priorities.low")}</option><option value="high">{t("support.priorities.high")}</option><option value="urgent">{t("support.priorities.urgent")}</option></select></label>
        <label className="sm:col-span-2">{t("support.description")}<textarea name="description" required maxLength={5000} rows={5} className="mt-1 block w-full rounded-xl border border-slate-300 bg-transparent p-3 dark:border-slate-700" placeholder={t("support.descriptionPlaceholder")}/></label>
        <label className="sm:col-span-2">{t("support.attachmentsLabel")}<input className="mt-2 block w-full" type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.doc,.docx" onChange={e=>setFiles([...e.target.files].slice(0,10))}/><span className="text-xs text-slate-500">{t("support.filesSelected", { count: files.length })}</span></label>
        <div className="sm:col-span-2"><Button disabled={busy}>{busy ? t("support.sending") : t("support.submitTicket")}</Button></div>
      </form>
    </Card>}
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {ticketId&&<a className="text-sm text-brand underline" href="/#/suporte">{t("assist.office.allTickets")}</a>}
    <Card title={isAdmin ? t("support.adminTickets") : t("support.myTickets")} defaultOpen={embedded || !!ticketId || undefined}>
      {isAdmin && tenantId && <p className="mb-3 text-sm">{t("support.establishment")}: {tenantId} · <a className="underline" href="/#/suporte">{t("support.all")}</a></p>}
      {isAdmin&&<div className="orbita-adaptive-grid mb-4 grid gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800 sm:grid-cols-3">
        <label className="text-sm">{t("support.openedFrom")}<input type="date" value={filters.from} onChange={e=>setFilters(v=>({...v,from:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"/></label>
        <label className="text-sm">{t("support.openedTo")}<input type="date" value={filters.to} onChange={e=>setFilters(v=>({...v,to:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"/></label>
        <label className="text-sm">{t("support.sortByDate")}<select value={filters.sort} onChange={e=>setFilters(v=>({...v,sort:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="newest">{t("support.newestFirst")}</option><option value="oldest">{t("support.oldestFirst")}</option></select></label>
        <label className="text-sm">{t("support.type")}<select value={filters.type} onChange={e=>setFilters(v=>({...v,type:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="">{t("support.all")}</option><option value="existing_issue">{t("support.existingIssueShort")}</option><option value="new_module">{t("support.newModule")}</option></select></label>
        <label className="text-sm">{t("support.priority")}<select value={filters.priority} onChange={e=>setFilters(v=>({...v,priority:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="">{t("support.allF")}</option>{priorityIds.map(value=><option key={value} value={value}>{t("support.priorities."+value)}</option>)}</select></label>
        <label className="text-sm">{t("support.status")}<select value={filters.status} onChange={e=>setFilters(v=>({...v,status:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="">{t("support.all")}</option>{statusIds.map(value=><option key={value} value={value}>{t("support.statuses."+value)}</option>)}</select></label>
        <div className="flex items-end gap-2 sm:col-span-3"><p className="flex-1 text-sm text-slate-500">{t("support.ticketCount", { visible: visibleTickets.length, total: tickets.length })}</p><Button secondary onClick={()=>setFilters({from:"",to:"",type:"",priority:"",status:"",sort:"newest"})}>{t("support.clearFilters")}</Button><Button secondary disabled={loading} onClick={load}>{loading ? t("support.refreshing") : t("support.refreshQueue")}</Button></div>
      </div>}
      {!isAdmin&&<div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-500">{t("support.ticketCount", { visible: tickets.length, total: tickets.length })}</p><Button secondary disabled={loading} onClick={load}>{loading ? t("support.refreshing") : t("support.refresh")}</Button></div>}
      {loading&&!tickets.length&&<p>{t("support.loadingTickets")}</p>}
      {!tickets.length&&!loading&&<p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">{t("support.noTickets")}</p>}
      {!!tickets.length&&!visibleTickets.length&&<p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">{t("support.noMatchingTickets")}</p>}
      <div className="space-y-4">
        {visibleTickets.map(ticket=><article key={ticket.id} className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-slate-500">{ticket.number} · {ticket.requesterEmail||ticket.requesterUid}{ticket.tenantId?" · "+t("support.establishment")+": "+ticket.tenantId:""}{isAdmin&&" · "+t("support.profile")+": "+(ticket.requesterRoles||["cliente"]).map(role=>t("support.roles."+role,{defaultValue:role})).join(" / ")}</p><p className="mt-1 text-xs text-slate-500">{t("support.openedAt", { date: ticketDate(ticket.createdAt)?.toLocaleString(locale)||t("support.dateUnavailable") })}</p><h3 className="mt-1 text-lg font-semibold">{ticket.title}</h3><p className="mt-1 text-sm text-slate-500">{ticket.category} · {ticket.type==="new_module"?t("support.newModule"):t("support.existingFunctionality")}</p></div><div className="text-right text-sm"><p className="font-semibold">{t("support.statuses."+ticket.status,{defaultValue:ticket.status})}</p><p className="text-slate-500">{t("support.priority")}: {t("support.priorities."+ticket.priority,{defaultValue:ticket.priority})}</p></div></div>
          <p className="mt-4 whitespace-pre-wrap text-sm">{ticket.description}</p>
          {ticket.errorReport&&ticket.diagnostics&&<details className="mt-3 rounded-xl border border-amber-300 p-3 dark:border-amber-800"><summary className="cursor-pointer text-sm font-semibold">{t("support.diagnosticSent", { count: ticket.diagnostics.errors?.length||0 })}</summary><p className="mt-2 text-xs text-slate-500">{t("support.diagnosticDetails", { page: ticket.diagnostics.page||"—", version: ticket.diagnostics.appVersion||"—", browser: ticket.diagnostics.userAgent||"—" })}</p><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-900">{JSON.stringify(ticket.diagnostics.errors||[],null,2)}</pre></details>}{isAdmin&&ticket.errorReport&&ticket.history?.some(item=>item.note)&&<details className="mt-2 text-xs"><summary>{t("support.validationHistory")}</summary>{ticket.history.filter(item=>item.note).map((item,index)=><p key={index} className="mt-1">{item.createdAt?new Date(item.createdAt).toLocaleString(locale):""} · {item.note}</p>)}</details>}
          {ticket.errorReport && ticket.diagnostics?.sync && <details className="mt-3 rounded-xl border p-3"><summary>{t("assist.latestDiagnostic")}</summary><pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(ticket.diagnostics.sync,null,2)}</pre></details>}
          <SupportAssistance key={user.uid + ":" + ticket.id} ticket={ticket} user={user} admin={isAdmin} initialOpen={!!ticketId&&ticket.id===ticketId} />
          {ticket.attachments?.length>0&&<div className="mt-3"><p className="text-xs font-semibold text-slate-500">{t("support.attachments")}</p>{ticket.attachments.map(file=><button key={file.storagePath} className="mr-3 mt-1 text-sm text-brand underline" onClick={()=>openAttachment(file)}>{file.name}</button>)}</div>}
          <div className="mt-4 space-y-3 border-t pt-3 dark:border-slate-700">
            {(ticket.messages||[]).map(message=><div key={message.id} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"><p className="font-semibold">{message.actorName||t("support.user")} <span className="font-normal text-slate-500">· {message.createdAt?new Date(message.createdAt).toLocaleString(locale):""}</span></p><p className="mt-1 whitespace-pre-wrap">{message.body}</p></div>)}
            {ticket.status!=="closed"&&<div className="flex flex-col gap-2 sm:flex-row"><input className="min-w-0 flex-1 rounded-xl border bg-transparent p-2" value={reply[ticket.id]||""} onChange={e=>setReply(current=>({...current,[ticket.id]:e.target.value}))} placeholder={t("support.replyPlaceholder")}/><Button disabled={busy||!String(reply[ticket.id]||"").trim()} onClick={()=>sendReply(ticket.id)}>{t("support.reply")}</Button></div>}
          </div>
          {["resolved","closed"].includes(ticket.status)&&<Button secondary disabled={busy} onClick={()=>reopenTicket(ticket.id)}>{t("support.reopenTicket")}</Button>}
          {isAdmin&&<div className="orbita-adaptive-grid mt-4 grid gap-2 border-t pt-3 dark:border-slate-700 sm:grid-cols-[1fr_1fr_2fr_auto]"><select className="rounded border bg-transparent p-2" value={statusDraft[ticket.id]||ticket.status} onChange={e=>setStatusDraft(current=>({...current,[ticket.id]:e.target.value}))}>{statusIds.map(value=><option key={value} value={value}>{t("support.statuses."+value)}</option>)}</select><select className="rounded border bg-transparent p-2" value={priorityDraft[ticket.id]||ticket.priority} onChange={e=>setPriorityDraft(current=>({...current,[ticket.id]:e.target.value}))}>{priorityIds.map(value=><option key={value} value={value}>{t("support.priorities."+value)}</option>)}</select><input className="rounded border bg-transparent p-2" value={adminNote[ticket.id]||""} onChange={e=>setAdminNote(current=>({...current,[ticket.id]:e.target.value}))} placeholder={ticket.errorReport?t("support.validationNote"):t("support.internalNote")}/><Button disabled={busy} onClick={()=>updateTicket(ticket)}>{t("support.updateStatus")}</Button></div>}
        </article>)}
      </div>
    </Card>
    {!embedded && <a className="text-sm text-brand underline" href="/#/home">{t("support.backToOrbita")}</a>}
  </Container>;
}
