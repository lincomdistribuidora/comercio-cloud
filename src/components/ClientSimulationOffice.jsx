import { useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ShieldCheck, Search, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { Button, Card, Field } from "./ui";
import { SupportAssistance } from "./SupportAssistance";
import { DirectSimulationLab } from "./DirectSimulationLab";

const validId = value => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const activeTicket = ticket => ["open","in_progress","waiting_user"].includes(ticket.status);
const hasCopy=()=>!!document.querySelector("#client-simulation-office [data-testid=customer-simulation-snapshot], #client-simulation-office [data-testid=transport-simulation-snapshot]");
export function ClientSimulationOffice({ user, initialTenantId="" }) {
  const { t }=useTranslation(), s=key=>t("assist.office."+key);
  const [id,setId]=useState(initialTenantId);
  const [result,setResult]=useState(null),[selected,setSelected]=useState(""),[mode,setMode]=useState("direct");
  const [reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const sequence=useRef(0);
  useEffect(()=>()=>{sequence.current++;},[]);
  const ticket=result?.tickets?.find(item=>item.id===selected&&activeTicket(item));
  function clear(){
    sequence.current++;setResult(null);setSelected("");setMode("direct");setReason("");setNotice("");setError("");setBusy(false);
  }
  async function invoke(action,extra={}){
    if(!user.platformAdmin||repository.currentUid?.()!==user.uid)throw Error(t("assist.sessionChanged"));
    const {data}=await httpsCallable(firebase.functions,"supportTickets")({action,tenantId:id.trim(),...extra});
    if(repository.currentUid?.()!==user.uid)throw Error(t("assist.sessionChanged"));
    if(data.company?.id!==id.trim())throw Error(s("wrongCompany"));
    return data;
  }
  async function lookup(e){
    e.preventDefault();
    if(!validId(id.trim()))return;
    if(hasCopy()&&!window.confirm(t("assist.simulation.discardConfirm")))return;
    const callId=++sequence.current;
    setResult(null);setSelected("");setMode("direct");setReason("");setBusy(true);setError("");setNotice("");
    try{
      const data=await invoke("simulationLookup");
      if(sequence.current!==callId)return;
      setResult(data);const candidates=data.tickets.filter(activeTicket);
      setSelected(candidates.find(item=>item.simulationRequest)?.id||candidates[0]?.id||"");
    }catch(err){if(sequence.current===callId)setError(err.message);}
    finally{if(sequence.current===callId)setBusy(false);}
  }
  async function request(){
    if(!result||result.company.own||!reason.trim()||busy||!window.confirm(s("requestConfirm")))return;
    const callId=++sequence.current;
    setBusy(true);setError("");setNotice("");setSelected("");
    try{
      const data=await invoke("simulationRequest",{reason:reason.trim()});
      if(sequence.current!==callId)return;
      if(data.ticket.tenantId!==result.company.id)throw Error(s("wrongCompany"));
      setResult(old=>({...old,tickets:[data.ticket,...old.tickets.filter(item=>item.id!==data.ticket.id)]}));
      setSelected(data.ticket.id);setReason("");setNotice(s(data.created?"requested":"existingRequest"));
    }catch(err){if(sequence.current===callId)setError(err.message);}
    finally{if(sequence.current===callId)setBusy(false);}
  }
  if(!user?.platformAdmin)return null;
  return <div id="client-simulation-office" className="scroll-mt-24" data-testid="client-simulation-office">
    <Card title={s("title")} description={s("description")} icon={ShieldCheck} collapsible defaultOpen>
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/60 p-3 text-sm"><ShieldCheck size={20} className="shrink-0 text-amber-600"/><p><strong>{t("assist.simulation.badge")}</strong> · {s("safety")}</p></div>
        <form onSubmit={lookup} className="flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1"><Field label={s("tenantId")} required disabled={busy} value={id} maxLength={128} placeholder={s("idHint")} onChange={e=>{if(hasCopy()&&!window.confirm(t("assist.simulation.discardConfirm")))return;clear();setId(e.target.value);}}/></div>
          <Button type="submit" disabled={busy||!validId(id.trim())}><span className="flex items-center gap-2">{result?<RefreshCw size={16}/>:<Search size={16}/>} {s(result?"refresh":"lookup")}</span></Button>
        </form>
        {busy&&<p role="status">{s("loading")}</p>}
        {error&&<p role="alert" className="rounded-xl border border-red-500 p-3 text-red-600 dark:text-red-300">{error}</p>}
        {notice&&<p role="status" className="rounded-xl border border-emerald-500 p-3">{notice}</p>}
        {result&&<div className="space-y-3 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
          <header><strong>{result.company.name||result.company.id}</strong><p className="break-all text-xs text-slate-500">{result.company.id}</p></header>
          <div className="flex flex-wrap gap-2">
            <Button type="button" secondary={mode!=="direct"} onClick={()=>{if(mode!=="direct"&&(!hasCopy()||window.confirm(t("assist.simulation.discardConfirm"))))setMode("direct");}}>{t("assist.direct.title")}</Button>
            {!result.company.own&&<Button type="button" secondary={mode!=="assisted"} onClick={()=>{if(mode!=="assisted"&&(!hasCopy()||window.confirm(t("assist.simulation.discardConfirm"))))setMode("assisted");}}>{s("assistedMode")}</Button>}
          </div>
          {mode==="direct"?<DirectSimulationLab key={user.uid+":"+result.company.id} user={user} tenantId={result.company.id}/>:result.company.own?<p>{s("own")}</p>:<>
            {!!result.tickets.filter(activeTicket).length&&<label className="block text-sm">{s("ticket")}<select className="block w-full rounded-lg border bg-surface p-2" value={selected} disabled={busy} onChange={e=>{if(ticket&&!window.confirm(t("assist.simulation.discardConfirm")))return;setSelected(e.target.value);}}><option value="">{s("chooseTicket")}</option>{result.tickets.filter(activeTicket).map(item=><option key={item.id} value={item.id}>{item.number} · {item.title}</option>)}</select></label>}
            {result.limited&&<p className="text-xs text-amber-700 dark:text-amber-300">{s("limited")}</p>}
            {ticket&&<><a className="text-sm underline text-brand" href={"/#/suporte?ticketId="+encodeURIComponent(ticket.id)} target="_blank" rel="noreferrer">{s("openTicket")}</a><SupportAssistance key={user.uid+":"+ticket.id} ticket={ticket} user={user} admin initialOpen/></>}
            {!ticket&&<p className="text-sm">{s("noTicket")}</p>}
            <details className="rounded-lg border border-amber-500/50 p-3" open={!ticket}><summary className="cursor-pointer font-semibold">{s("requestTitle")}</summary>
              <div className="mt-3 space-y-3"><p className="text-sm">{s("requestHint")}</p>
                <label className="block text-sm">{s("reason")}<textarea value={reason} maxLength={500} rows={2} disabled={busy} className="mt-1 block w-full rounded-lg border bg-surface p-2" onChange={e=>setReason(e.target.value)}/></label>
                <Button type="button" disabled={busy||!reason.trim()} onClick={request}>{s("requestButton")}</Button>
              </div>
            </details>
          </>}
        </div>}
      </div>
    </Card>
  </div>;
}
