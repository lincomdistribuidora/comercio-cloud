import { useReducer, useRef, useState } from "react";
import { Bot, Check, Copy, Maximize2, Mic, Minimize2, Square, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ProductVoiceFloating } from "./ProductVoiceFloating";
import { VoicePanel } from "./VoicePanel";
import { VoiceDictation } from "./VoiceDictation";
import { initialProductVoiceWindow, productVoiceWindow } from "../domain/productVoiceWindow.js";
import { DEVELOPER_VOICE_TOPICS, developerVoiceDraft, developerVoiceHandoff, developerVoiceTopic } from "../domain/developerVoiceAssistant.js";

const field = "w-full min-w-0 rounded-lg border border-slate-400/50 bg-surface p-2 text-sm";
const button = "inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-slate-400/50 px-2 py-1 text-sm font-semibold disabled:opacity-40";

/** Voice suggestions are reviewed locally; never writes GitHub, customer data or production. */
export function DeveloperVoiceAssistant({ profile, onNavigate }) {
  const { t, i18n } = useTranslation();
  const [windowState, dispatch] = useReducer(productVoiceWindow, initialProductVoiceWindow);
  const [topic,setTopic] = useState("module");
  const [request,setRequest] = useState("");
  const [criteria,setCriteria] = useState("");
  const [evidence,setEvidence] = useState("");
  const [pending,setPending] = useState("");
  const [listening,setListening] = useState(false);
  const [status,setStatus] = useState("");
  const [copyStatus,setCopyStatus] = useState("");
  const control = useRef(null);
  const simulation = profile.githubAccessStatus === "simulated" || import.meta.env.MODE === "emulator" || import.meta.env.VITE_USE_EMULATORS === "true";
  const canHandoff = !simulation && profile.githubAccessStatus === "granted";
  const view = windowState.view;
  const open = view !== "closed";
  const draft = { branch:profile.branchName, topic, request, criteria, evidence, simulation };
  const prepared = developerVoiceDraft(draft);
  const handoff = canHandoff ? developerVoiceHandoff(draft) : "";
  const suggestion = developerVoiceTopic(pending,topic);
  const topicLabel = value => t("developerVoice.topics."+value);
  const toggle = () => control.current?.toggle();
  function close() {
    if ((listening || pending || request || criteria || evidence) && !window.confirm(t("developerVoice.confirmClose"))) return;
    window.dispatchEvent(new CustomEvent("orbita:stop-voice"));
    dispatch("close");
    setTopic("module");setRequest("");setCriteria("");setEvidence("");setPending("");setStatus("");setCopyStatus("");setListening(false);
  }
  function accept() {
    if (!pending.trim()) return;
    setRequest(current => [current,pending.trim()].filter(Boolean).join("\n").slice(0,6000));
    setTopic(suggestion);setPending("");setCopyStatus("");
  }
  async function copy(value) {
    try { await navigator.clipboard.writeText(value);setCopyStatus(t("developerVoice.copied")); }
    catch { setCopyStatus(t("developerVoice.copyFailed")); }
  }
  function navigate() {
    const target=DEVELOPER_VOICE_TOPICS.find(item=>item.id===topic);
    if (!target) return;
    dispatch("minimize");onNavigate(target);
  }
  function content(expanded) {
    return <div className="orbit-voice-content min-w-0 space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Bot size={24} className="shrink-0 text-cyan-600 dark:text-cyan-300"/>
        <div className="min-w-0 flex-1"><b>{t("developerVoice.title")}</b><p role="status" className={listening?"text-xs font-semibold text-emerald-600 dark:text-emerald-300":"text-xs"}>{t(listening?"developerVoice.listening":"developerVoice.stopped")}</p></div>
        <button type="button" onClick={toggle} aria-label={t(listening?"developerVoice.stop":"developerVoice.start")} title={t(listening?"developerVoice.stop":"developerVoice.start")} className={button+" "+(listening?"bg-red-700 text-white":"bg-emerald-700 text-white")}>{listening?<Square size={17}/>:<Mic size={17}/>}</button>
        <button type="button" className={button} aria-label={t(expanded?"developerVoice.compact":"developerVoice.expand")} onClick={()=>dispatch(expanded?"compact":"expand")}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
        <button type="button" className={button+" text-red-600 dark:text-red-300"} aria-label={t("close")} onClick={close}><X size={19}/></button>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-300">{profile.branchName} → dev · {t(simulation?"developerVoice.simulation":"developerVoice.reviewOnly")}</p>
      <p className="text-xs text-slate-500 dark:text-slate-300">{t("developerVoice.notice")}</p>
      <label className="block text-xs font-semibold">{t("developerVoice.topic")}<select className={field} value={topic} onChange={event=>{setTopic(event.target.value);setCopyStatus("");}}>{DEVELOPER_VOICE_TOPICS.map(item=><option key={item.id} value={item.id}>{topicLabel(item.id)}</option>)}</select></label>
      {status && <p role="status" className="break-words text-xs">{status}</p>}
      {pending && <section aria-label={t("developerVoice.pending")} className="space-y-2 rounded-xl border border-amber-500/60 p-2">
        <b>{t("developerVoice.pending")}</b><p className="break-words">{pending}</p><p className="text-xs">{t("developerVoice.suggestedTopic")}: {topicLabel(suggestion)}</p>
        <div className="flex flex-wrap gap-2"><button type="button" className={button+" bg-emerald-700 text-white"} onClick={accept}><Check size={15}/>{t("developerVoice.accept")}</button><button type="button" className={button} onClick={()=>setPending("")}>{t("developerVoice.reject")}</button></div>
      </section>}
      <label className="block text-xs font-semibold">{t("developerVoice.request")}<textarea className={field} rows={expanded?5:3} maxLength={6000} value={request} onChange={event=>{setRequest(event.target.value);setCopyStatus("");}} placeholder={t("developerVoice.placeholder")}/></label>
      {expanded && <>
        <label className="block text-xs font-semibold">{t("developerVoice.criteria")}<textarea className={field} rows={3} maxLength={3000} value={criteria} onChange={event=>{setCriteria(event.target.value);setCopyStatus("");}}/></label>
        <label className="block text-xs font-semibold">{t("developerVoice.evidence")}<textarea className={field} rows={3} maxLength={3000} value={evidence} onChange={event=>{setEvidence(event.target.value);setCopyStatus("");}}/></label>
      </>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={navigate}>{t(topic==="deploy"?"developerVoice.openInventory":"developerVoice.openGuide")}</button>
        <button type="button" className={button+" bg-cyan-700 text-white"} disabled={!prepared} onClick={()=>copy(prepared)}><Copy size={15}/>{t("developerVoice.copyRequest")}</button>
        {canHandoff && <button type="button" className={button} disabled={!handoff} onClick={()=>copy(handoff)}><Copy size={15}/>{t("developerVoice.copyHandoff")}</button>}
      </div>
      {copyStatus && <p role="status" className="text-xs">{copyStatus}</p>}
      {expanded && prepared && <details><summary className="cursor-pointer font-semibold">{t("developerVoice.preview")}</summary><pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-slate-400/40 p-2 text-xs">{prepared}</pre>{handoff&&<pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-slate-400/40 p-2 text-xs">{handoff}</pre>}</details>}
    </div>;
  }
  return <>
    <button data-voice-trigger type="button" aria-expanded={view==="compact" || view==="expanded"} className={button+" border-cyan-500/50"} onClick={()=>dispatch("restore")}><Bot size={20}/>{t("developerVoice.trigger")}</button>
    {/* The recognition owner stays mounted across compact, expanded and minimized. */}
    {open && <div hidden><VoiceDictation controlRef={control} hideVoiceSettings showVoicePreference={false}
      contextLabel="desenvolvimento" language={i18n.resolvedLanguage==="ja"?"ja-JP":i18n.resolvedLanguage==="en"?"en-US":"pt-BR"} onListeningChange={setListening} onStatusChange={setStatus}
      onFinalTranscript={text=>setPending(current=>[current,text.trim()].filter(Boolean).join(" ").slice(0,6000))}/></div>}
    <ProductVoiceFloating view={view} onMinimize={()=>dispatch("minimize")} onRestore={()=>dispatch("restore")}
      listening={listening} pending={Number(Boolean(pending))} onStop={toggle}
      labels={{compact:t("developerVoice.compactRegion"),minimized:t("developerVoice.minimizedRegion"),move:t("developerVoice.move"),moveHint:t("developerVoice.moveHint"),restore:t("developerVoice.restore"),opened:t("developerVoice.title"),listening:t("developerVoice.listening"),stopped:t("developerVoice.stopped"),pending:t("developerVoice.pendingCount"),stop:t("developerVoice.stop"),minimize:t("developerVoice.minimize")}}>
      {view==="compact"&&content(false)}
    </ProductVoiceFloating>
    <VoicePanel open={view==="expanded"} label={t("developerVoice.title")} onMinimize={()=>dispatch("compact")} onOutside={()=>dispatch("minimize")}>
      {view==="expanded"&&content(true)}
    </VoicePanel>
  </>;
}
