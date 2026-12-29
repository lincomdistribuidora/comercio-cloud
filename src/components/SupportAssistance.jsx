import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { useTranslation } from "react-i18next";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { collectSyncDiagnostics } from "../application/syncDiagnostics.js";
import { ASSIST_PAGES, ASSIST_SCOPES, SIMULATION_PAGES, simulationAllowed } from "../../functions/src/domain/supportAssistance.js";
import { diagnosticCode } from "../../functions/src/domain/supportDiagnostics.js";
import { Button } from "./ui";
import { CustomerSimulation } from "./CustomerSimulation.jsx";

function encodeImage(source, width, height) {
  const scale = Math.min(1, 1024 / width, 768 / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.8,0.65,0.45,0.25]) {
    const image = canvas.toDataURL("image/jpeg", quality);
    if (image.length <= 240000) return image;
  }
  throw Error("Imagem muito grande.");
}
async function captureScreen() {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video:true, audio:false });
  const video = document.createElement("video");
  try {
    video.srcObject = stream; video.muted = true;
    await video.play();
    if (!video.videoWidth || !video.videoHeight) throw Error("Captura indisponível.");
    return encodeImage(video, video.videoWidth, video.videoHeight);
  } finally {
    stream.getTracks().forEach(track => track.stop());
    video.srcObject = null;
  }
}
export function SupportAssistance({ ticket, user, admin, initialOpen = false }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(initialOpen);
  const [session, setSession] = useState(null);
  const [scopes, setScopes] = useState([]);
  const [pages, setPages] = useState([]);
  const [minutes, setMinutes] = useState(30);
  const [consent, setConsent] = useState(false);
  const [page, setPage] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [clock, setClock] = useState(Date.now);
  const call = useCallback(async (action, extra = {}) => {
    if (repository.currentUid?.() !== user.uid) throw Error(t("assist.sessionChanged"));
    const { data } = await httpsCallable(firebase.functions, "supportTickets")({ action, ticketId:ticket.id, ...extra });
    if (repository.currentUid?.() !== user.uid) throw Error(t("assist.sessionChanged"));
    return data;
  }, [ticket.id, user.uid, t]);
  const load = useCallback(async () => {
    const data = await call("assistRead");
    setSession(data.session); setClock(Date.now());
  }, [call]);
  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const data = await call("assistRead");
        if (active) { setSession(data.session); setClock(Date.now()); }
      } catch (error) { if (active) { setSession(null); setMessage(error.message); } }
    };
    const start = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 15000);
    const tick = setInterval(() => { if (active) setClock(Date.now()); }, 1000);
    return () => { active = false; clearTimeout(start); clearInterval(timer); clearInterval(tick); };
  }, [open, call]);
  const active = session?.status === "active" && session.expiresAt > clock && !["resolved","closed"].includes(ticket.status);
  const selectedPage = session?.pages?.includes(page) ? page : session?.pages?.[0] || "";
  const requester = ticket.requesterUid === user.uid;
  if (!ticket.tenantId || (!admin && !requester)) return null;
  async function perform(task, reload = true) {
    setBusy(true); setMessage("");
    try { await task(); if (reload) await load(); }
    catch (error) { setMessage(error.message || t("assist.error")); }
    finally { setBusy(false); }
  }
  const toggleValue = (setter, value, checked) => setter(prev => checked ? [...prev,value] : prev.filter(item => item !== value));
  async function sendDiagnostic() {
    const diagnostics = await collectSyncDiagnostics(user.uid, ticket.tenantId);
    await call("assistDiagnostic", { page:selectedPage, diagnostics });
  }
  async function acceptRequest() {
    const data = await call("assistAccept", { requestId: session.request.id });
    let result;
    try {
      const fresh = await repository.refreshCatalog(ticket.tenantId, data.request.page);
      result = { code:"ok", count:fresh.products.filter(p => !p.archived).length };
    } catch (error) { result = { code:diagnosticCode(error.code) }; }
    await call("assistResult", { requestId:data.request.id, result });
  }
  return <details className="mt-4 rounded-xl border border-amber-500/50 p-3" open={open} onToggle={e => {
    setOpen(e.currentTarget.open); if (!e.currentTarget.open) { setSession(null); setPreview(null); }
  }}>
    <summary className="cursor-pointer font-semibold text-sm">{t("assist.title")}</summary>
    {open && <div className="space-y-3 pt-3 text-sm">
      <p>{t("assist.description")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <strong>{active ? t("assist.active") : t("assist.inactive")}</strong>
        {active && <span>{t("assist.until")} {new Date(session.expiresAt).toLocaleTimeString()}</span>}
        <Button secondary disabled={busy} onClick={() => void perform(load, false)}>{t("support.refresh")}</Button>
        {requester && active && <Button disabled={busy} onClick={() => void perform(async () => { await call("assistRevoke"); setSession(null); setPreview(null); })}>{t("assist.revoke")}</Button>}
      </div>
      {requester && !active && !["resolved","closed"].includes(ticket.status) && <fieldset className="space-y-2 rounded-xl border p-3">
        <legend className="font-semibold">{t("assist.authorize")}</legend>
        <p>{t("assist.permissions")}</p>
        <div className="grid gap-1 sm:grid-cols-2">{ASSIST_SCOPES.map(scope => <label key={scope} className="flex gap-2"><input type="checkbox" checked={scopes.includes(scope)} onChange={e=>toggleValue(setScopes,scope,e.target.checked)}/>{t("assist.scopes."+scope)}</label>)}</div>
        {scopes.includes("simulation") && <p className="rounded-lg border border-amber-500/50 p-2">{t("assist.simulation.consent")}</p>}
        <p>{t("assist.pages")}</p>
        <div className="grid gap-1 sm:grid-cols-2">{ASSIST_PAGES.map(value => <label key={value} className="flex gap-2"><input type="checkbox" checked={pages.includes(value)} onChange={e=>toggleValue(setPages,value,e.target.checked)}/>{t("assist.page."+value)}</label>)}</div>
        <label className="flex items-center gap-2">{t("assist.duration")} <select className="rounded border bg-surface p-2" value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[15,30,60].map(value=><option key={value} value={value}>{value} min</option>)}</select></label>
        <label className="flex gap-2"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t("assist.consent")}</label>
        <Button disabled={busy || !consent || !scopes.length || !pages.length || (scopes.includes("simulation") && !pages.some(p=>SIMULATION_PAGES.includes(p)))} onClick={() => void perform(async () => {
          await call("assistGrant",{scopes,pages,minutes,consent}); setConsent(false); setPreview(null);
        })}>{t("assist.authorize")}</Button>
      </fieldset>}
      {active && <>
        <p>{session.scopes.map(scope => t("assist.scopes."+scope)).join(" · ")}</p>
        <label className="block">{t("assist.pageSelect")} <select aria-label={t("assist.pageSelect")} className="rounded border bg-surface p-2" value={selectedPage} onChange={e=>{setPage(e.target.value);setPreview(null);}}>{session.pages.map(value=><option key={value} value={value}>{t("assist.page."+value)}</option>)}</select></label>
        {requester && session.scopes.includes("diagnostics") && <Button secondary disabled={busy} onClick={() => void perform(sendDiagnostic)}>{t("assist.sendDiagnostics")}</Button>}
        {requester && session.scopes.includes("snapshot") && <div className="space-y-2 rounded-xl border p-3">
          <p>{t("assist.captureHint")}</p>
          {typeof navigator.mediaDevices?.getDisplayMedia === "function" && <Button secondary disabled={busy} onClick={() => void perform(async ()=>setPreview({page:selectedPage,image:await captureScreen()}),false)}>{t("assist.capture")}</Button>}
          <label className="block">{t("assist.chooseImage")}<input type="file" accept="image/png,image/jpeg,image/webp" className="block max-w-full" disabled={busy} onChange={event=>{
            const file=event.target.files?.[0]; if (!file) return;
            event.target.value="";
            void perform(async()=>{if(file.size>15*1024*1024) throw Error(t("assist.error")); const bitmap=await createImageBitmap(file); try {setPreview({page:selectedPage,image:encodeImage(bitmap,bitmap.width,bitmap.height)});} finally{bitmap.close();}},false);
          }}/></label>
          {preview?.page===selectedPage && <><img src={preview.image} alt={t("assist.preview")} className="max-h-72 max-w-full rounded border"/><p>{t("assist.previewWarning")}</p><div className="flex gap-2"><Button disabled={busy} onClick={()=>void perform(async()=>{await call("assistSnapshot",{page:selectedPage,image:preview.image});setPreview(null);})}>{t("assist.sendSnapshot")}</Button><Button secondary onClick={()=>setPreview(null)}>{t("assist.cancel")}</Button></div></>}
        </div>}
        {session.diagnostics && <details className="rounded-xl border p-3"><summary>{t("assist.latestDiagnostic")} · {t("assist.page."+session.diagnostics.page)}</summary><pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(session.diagnostics.content,null,2)}</pre></details>}
        {session.snapshot && <details className="rounded-xl border p-3"><summary>{t("assist.latestSnapshot")} · {t("assist.page."+session.snapshot.page)}</summary><img src={session.snapshot.content} alt={t("assist.latestSnapshot")} className="max-w-full mt-2 rounded border"/></details>}
        {admin && !requester && session.scopes.includes("guided") && ["sales","products"].includes(selectedPage) && <Button secondary disabled={busy || ["pending","accepted"].includes(session.request?.status)} onClick={()=>void perform(()=>call("assistRequest",{page:selectedPage,operation:"refreshCatalog"}))}>{t("assist.requestCatalog")}</Button>}
        {session.scopes.includes("simulation")&&SIMULATION_PAGES.includes(selectedPage)&&!simulationAllowed(session,selectedPage,clock)&&<p className="rounded-lg border border-amber-500/50 p-2">{t("assist.simulation.newConsent")}</p>}
        {admin && !requester && simulationAllowed(session,selectedPage,clock) && <CustomerSimulation key={ticket.id+":"+session.grantedAt+":"+selectedPage} call={call} page={selectedPage}/>}
        {session.request && <div className="rounded-xl border p-3 space-y-2">
          <p>{t("assist.catalogAction")} · {t("assist.page."+session.request.page)} · {t("assist.requestStatus."+session.request.status)}</p>
          {session.request.result && <p>{t("assist.result")}: {session.request.result.code} · {session.request.result.count ?? "—"}</p>}
          {requester && session.request.status==="pending" && <div className="flex gap-2"><Button disabled={busy} onClick={()=>void perform(acceptRequest)}>{t("assist.accept")}</Button><Button secondary disabled={busy} onClick={()=>void perform(()=>call("assistDecline",{requestId:session.request.id}))}>{t("assist.decline")}</Button></div>}
        </div>}
      </>}
      {!!session?.audit?.length && <details><summary>{t("assist.history")}</summary>{session.audit.map((entry,i)=><p key={i} className="text-xs">{new Date(entry.at).toLocaleString()} · {t("assist.audit."+entry.event,{defaultValue:entry.event})} · {entry.actorUid === ticket.requesterUid ? t("assist.customerActor") : t("assist.supportActor")}{entry.page?" · "+t("assist.page."+entry.page):""}</p>)}</details>}
      {message && <p role="alert">{message}</p>}
    </div>}
  </details>;
}
