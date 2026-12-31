import { useCallback, useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FlaskConical, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { Button } from "./ui";
import { ClientWorkspaceMirror } from "./ClientWorkspaceMirror";
import { CustomerSimulation } from "./CustomerSimulation";
import { SIMULATION_PAGES } from "../../functions/src/domain/supportAssistance.js";

const directAction={assistSimulationProfiles:"simulationDirectProfiles",assistSimulationLoad:"simulationDirectLoad"};
const hasCopy=()=>!!document.querySelector("[data-testid=direct-simulation-lab] [data-testid=customer-simulation-snapshot], [data-testid=direct-simulation-lab] [data-testid=transport-simulation-snapshot]");
export function DirectSimulationLab({user,tenantId}){
  const {t}=useTranslation(), s=key=>t("assist.direct."+key);
  const [session,setSession]=useState(null),[page,setPage]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [mirrorOpen,setMirrorOpen]=useState(false);
  const sequence=useRef(0), active=useRef(null);
  const invoke=useCallback(async(action,extra={})=>{
    if(!user.platformAdmin||repository.currentUid?.()!==user.uid)throw Error("session-changed");
    const {data}=await httpsCallable(firebase.functions,"supportTickets")({...extra,action,tenantId});
    if(repository.currentUid?.()!==user.uid||data.tenantId!==tenantId)throw Error("session-changed");
    return data;
  },[tenantId,user.uid,user.platformAdmin]);
  useEffect(()=>()=>{
    sequence.current++;
    const id=active.current?.sessionId;
    active.current=null;
    if(id)void invoke("simulationDirectClose",{sessionId:id}).catch(()=>{});
  },[invoke]);
  const sessionId=session?.sessionId;
  useEffect(()=>{
    const started=active.current;
    if(!sessionId||started?.sessionId!==sessionId)return;
    let mounted=true,deadline=performance.now()+Math.max(0,started.expiresAt-started.serverNow);
    const stop=message=>{
      if(!mounted||active.current?.sessionId!==sessionId)return;
      active.current=null;sequence.current++;setSession(null);setMirrorOpen(false);setNotice(message);
    };
    const poll=async()=>{
      try{
        const fresh=await invoke("simulationDirectRead",{sessionId});
        if(!mounted||active.current?.sessionId!==sessionId)return;
        deadline=performance.now()+Math.max(0,fresh.expiresAt-fresh.serverNow);
        active.current=fresh;setSession(fresh);
        setPage(old=>fresh.pages.includes(old)?old:fresh.pages[0]||"");
      }catch{stop("invalid");}
    };
    const timeout=setInterval(()=>{if(performance.now()>=deadline)stop("expired");},1000);
    const timer=setInterval(()=>void poll(),15000);
    return()=>{mounted=false;clearInterval(timeout);clearInterval(timer);};
    // The server expiry is fixed; polling updates the deadline without
    // recreating the timers or closing a live session.
  },[sessionId,invoke]);
  async function start(){
    const id=++sequence.current;setBusy(true);setError("");setNotice("");
    try{
      const data=await invoke("simulationDirectStart");
      if(sequence.current!==id){void invoke("simulationDirectClose",{sessionId:data.sessionId}).catch(()=>{});return;}
      active.current=data;setSession(data);
      setPage(data.pages.includes("products")?"products":data.pages[0]||"");
    }catch(err){if(sequence.current===id)setError(err.message);}
    finally{if(sequence.current===id)setBusy(false);}
  }
  function close(){
    if(hasCopy()&&!window.confirm(t("assist.simulation.discardConfirm")))return;
    const id=active.current?.sessionId;
    active.current=null;sequence.current++;setSession(null);setMirrorOpen(false);setNotice("closed");
    if(id)void invoke("simulationDirectClose",{sessionId:id}).catch(()=>{});
  }
  async function call(action,extra){
    const id=active.current?.sessionId;
    if(!id||!directAction[action])throw Error(s("invalid"));
    try{
      const data=await invoke(directAction[action],{...extra,sessionId:id});
      if(active.current?.sessionId!==id||data.sessionId!==id)throw Error(s("invalid"));
      return data;
    }catch(err){
      // Auth/expiry failure immediately removes copy; data limits remain
      // visible as recoverable errors in the individual simulation page.
      if(["functions/permission-denied","functions/failed-precondition","functions/unauthenticated","functions/not-found"].includes(err.code)||err.message==="session-changed"){
        active.current=null;sequence.current++;setSession(null);setMirrorOpen(false);setNotice("invalid");
      }
      throw err;
    }
  }
  return <section className="space-y-3 rounded-xl border border-amber-500/60 p-4" data-testid="direct-simulation-lab">
    <h3 className="flex items-center gap-2 font-semibold"><FlaskConical size={20} className="text-amber-500"/>{s("title")}</h3>
    <p className="text-sm">{s("description")}</p>
    <p className="text-sm text-slate-600 dark:text-slate-300">{s("privacy")}</p>
    {error&&<p role="alert" className="text-red-600 dark:text-red-300">{error}</p>}
    {notice&&<p role="status" className="rounded-lg border border-amber-500/50 p-2 text-sm">{s(notice)}</p>}
    {!session?<Button type="button" disabled={busy} onClick={start}>{busy?s("starting"):s("start")}</Button>:<>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm">{s("page")}
          <select className="rounded-lg border bg-surface p-2" value={page} onChange={e=>{if(page!==e.target.value&&(!hasCopy()||window.confirm(t("assist.simulation.discardConfirm"))))setPage(e.target.value);}}>
            {session.pages.filter(id=>SIMULATION_PAGES.includes(id)).map(id=><option key={id} value={id}>{t("assist.page."+id)}</option>)}
          </select>
        </label>
        {session.pages.some(id=>["products","stock","sales"].includes(id))&&<Button type="button" onClick={()=>setMirrorOpen(true)}>{t("assist.mirror.open")}</Button>}
        <Button type="button" secondary onClick={close}><span className="flex items-center gap-2"><X size={16}/>{s("close")}</span></Button>
      </div>
      <p className="text-xs text-slate-500">{s("expires")} {new Date(session.expiresAt).toLocaleTimeString()} · {s("audit")}</p>
      {mirrorOpen&&session.pages.some(id=>["products","stock","sales"].includes(id))&&<ClientWorkspaceMirror key={sessionId+":"+session.pages.join(",")} call={call} pages={session.pages} onClose={()=>setMirrorOpen(false)}/>}
      {page&&session.pages.includes(page)?<CustomerSimulation key={sessionId+":"+page} page={page} call={call} direct/>:<p>{s("noPages")}</p>}
    </>}
  </section>;
}
