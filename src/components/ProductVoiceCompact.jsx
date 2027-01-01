import { Bot, Check, Maximize2, Mic, Square, X } from "lucide-react";
import { ProductVoicePreferences } from "./ProductVoicePreferences";
import { VoicePanelClose } from "./VoicePanel";

export function ProductVoiceCompact({ listening, status, onToggle, onExpand, onClose, suggestions = [], onAccept, onReject, acceptDisabled = false, preferences, modes, toggleDisabled = false, hasPending = false }) {
  return <div className="min-w-0 space-y-2 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={onExpand} title="Maximizar Órbit" aria-label="Maximizar Órbit" className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-700 text-white"><Bot size={24}/></button>
      <div className="min-w-0 flex-1"><b>Órbit</b><p role="status" className={listening ? "text-emerald-600 dark:text-emerald-300 text-xs" : "text-xs"}>{listening ? "Microfone ativo" : "Microfone parado"}</p></div>
      <button type="button" onClick={onToggle} disabled={toggleDisabled} title={listening ? "Parar microfone" : "Ativar microfone"} aria-label={listening ? "Parar microfone" : "Ativar microfone"} className={"grid size-10 shrink-0 place-items-center rounded-lg text-white disabled:opacity-50 " + (listening ? "bg-red-700" : "bg-emerald-700")}>{listening ? <Square size={18}/> : <Mic size={18}/>}</button>
      <button type="button" onClick={onExpand} title="Maximizar" aria-label="Restaurar painel completo" className="grid size-9 place-items-center rounded-lg border border-slate-400"><Maximize2 size={17}/></button>
      <VoicePanelClose confirmListening={listening} confirmPending={hasPending || suggestions.length > 0} onClose={onClose}/>
    </div>
    {modes}
    {preferences && <ProductVoicePreferences {...preferences} compact/>}
    {!listening && status && <p role="status" className="max-w-xs break-words text-xs">{status}</p>}
    {suggestions.length > 0 && <div className="border-t border-slate-400 pt-2">
      <p className="font-semibold" aria-live="polite">Sugestões pendentes ({suggestions.length})</p>
      <ul className="mt-2 space-y-2">
        {suggestions.map(({name,label,value,currentValue}) => <li key={name} className="flex items-center gap-2 rounded-lg border border-cyan-500/40 p-2">
          <div className="min-w-0 flex-1"><span className="block text-xs">{label}</span><b className="block break-words">{value}</b>{currentValue !== undefined && <span className="block break-words text-xs text-amber-700 dark:text-amber-300">Atual: {currentValue}</span>}</div>
          <button type="button" disabled={acceptDisabled} onClick={() => onAccept(name)} title="Aceitar" aria-label={"Aceitar " + label} className="grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-700 text-white disabled:opacity-50"><Check size={17}/></button>
          <button type="button" onClick={() => onReject(name)} title="Descartar" aria-label={"Descartar " + label} className="grid size-10 shrink-0 place-items-center rounded-lg border border-red-500 text-red-600 dark:text-red-300"><X size={17}/></button>
        </li>)}
      </ul>
    </div>}
  </div>;
}
