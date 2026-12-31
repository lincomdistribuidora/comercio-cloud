import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "./ui";

// The frame boots the actual App with a memory-only adapter. Never send its
// parent the live tenant ID, session token, Firebase Auth or a real credential.
function isolatedPayload(result){
  const {format,capturedAt,revision,user,membership,owner,data,special}=result;
  return {format,capturedAt,revision,user,membership,owner,data,special};
}
export function ClientWorkspaceMirror({call,onClose}){
  const {t}=useTranslation(),s=k=>t("assist.mirror."+k);
  const dialog=useRef(null),frame=useRef(null),seq=useRef(0),alive=useRef(true);
  const [profiles,setProfiles]=useState([]),[selected,setSelected]=useState("");
  const [original,setOriginal]=useState(null),[nonce,setNonce]=useState("");
  const [busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState("");
  useEffect(()=>{
    const el=dialog.current;alive.current=true;el.showModal();
    return()=>{alive.current=false;el.close();};
  },[]);
  function confirmDiscard(){return !original||window.confirm(t("assist.simulation.discardConfirm"));}
  function close(){if(confirmDiscard())onClose();}
  async function list(){
    setBusy(true);setError("");const id=++seq.current;
    try{
      const result=await call("assistMirrorProfiles",{});
      if(!alive.current||id!==seq.current)return;
      setProfiles(result.profiles);setSelected(result.profiles.find(p=>p.role==="owner")?.uid||result.profiles[0]?.uid||"");
    }catch(e){if(alive.current)setError(e.message);}
    finally{if(alive.current&&id===seq.current)setBusy(false);}
  }
  function boot(value){
    setOriginal(isolatedPayload(value));setLoaded(false);setNonce("orbita-mirror-"+crypto.randomUUID());
  }
  async function load(){
    if(!selected||!confirmDiscard())return;
    setBusy(true);setError("");const id=++seq.current;
    try{
      const result=await call("assistMirrorLoad",{profileUid:selected});
      if(alive.current&&id===seq.current)boot(result);
    }catch(e){if(alive.current)setError(e.message);}
    finally{if(alive.current&&id===seq.current)setBusy(false);}
  }
  useEffect(()=>{
    if(!nonce||!original)return;
    const listener=event=>{
      if(event.origin!==location.origin||event.source!==frame.current?.contentWindow||event.data?.nonce!==nonce)return;
      if(event.data.type==="orbita-mirror-ready")event.source.postMessage({type:"orbita-mirror-snapshot",nonce,snapshot:original},location.origin);
      if(event.data.type==="orbita-mirror-loaded")setLoaded(true);
      if(event.data.type==="orbita-mirror-exit"&&window.confirm(t("assist.simulation.discardConfirm")))onClose();
    };
    window.addEventListener("message",listener);
    return()=>window.removeEventListener("message",listener);
  },[nonce,original,onClose,t]);
  return createPortal(<dialog ref={dialog} onCancel={e=>{e.preventDefault();close();}} aria-label={s("title")} data-testid="client-workspace-mirror"
    className="fixed inset-0 m-0 h-[100dvh] w-screen max-h-none max-w-none overflow-hidden border-0 bg-surface p-0 text-ink">
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/60 bg-amber-950 p-3 text-amber-100">
        <div className="flex items-center gap-2"><ShieldCheck size={19}/><strong>{s("badge")}</strong>{original&&<span>{original.membership.name} · {new Date(original.capturedAt).toLocaleString()} · {t("assist.simulation.revision")}: {original.revision}</span>}</div>
        <Button type="button" secondary onClick={close}>{s("close")}</Button>
      </header>
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        {!profiles.length&&<Button type="button" disabled={busy} onClick={list}>{s("profiles")}</Button>}
        {!!profiles.length&&<label className="text-sm">{s("profile")} <select disabled={busy} value={selected} onChange={e=>setSelected(e.target.value)}>
          {profiles.map(p=><option key={p.uid} value={p.uid}>{t("assist.direct.profileAlias",{index:p.simulationIndex})} ({t("assist.simulation."+p.role,{defaultValue:p.role})})</option>)}
        </select></label>}
        {!!selected&&<Button type="button" disabled={busy} onClick={load}><RefreshCw size={15} className="inline mr-1"/>{original?s("refresh"):s("load")}</Button>}
        {original&&<Button type="button" secondary disabled={busy} onClick={()=>{if(confirmDiscard())boot(original);}}>{s("reset")}</Button>}
        {error&&<p role="alert" className="text-red-600">{error}</p>}
        {!original&&<p className="text-sm">{s("intro")}</p>}
        {original&&!loaded&&<p role="status">{s("loading")}</p>}
      </div>
      {!original&&<p className="p-4 text-sm">{s("limits")}</p>}
      {original&&<iframe ref={frame} key={nonce} name={nonce} src="/mirror.html" sandbox="allow-scripts allow-same-origin allow-modals allow-downloads allow-forms"
        onLoad={()=>frame.current?.contentWindow?.postMessage({type:"orbita-mirror-snapshot",nonce,snapshot:original},location.origin)} title={s("title")} data-testid="client-workspace-frame" className="min-h-0 w-full flex-1 border-0"/>}
    </div>
  </dialog>,document.body);
}
