import { Settings2 } from "lucide-react";

/** Os dois painéis usam os mesmos estados controlados da página de produtos. */
export function ProductVoicePreferences({ uppercase, onUppercaseChange, onlyMissing, onOnlyMissingChange, compact = false }) {
  return <fieldset className={"min-w-0 space-y-2 rounded-lg border border-cyan-500/40 " + (compact ? "p-2 text-xs" : "p-3 text-sm")}>
    <legend className="flex items-center gap-1 px-1 font-semibold"><Settings2 size={14} aria-hidden="true"/> Sugestões por voz</legend>
    <label className="flex cursor-pointer items-center gap-2 font-medium">
      <input type="checkbox" checked={uppercase} onChange={event => onUppercaseChange(event.target.checked)}/>
      Caixa alta nas sugestões
    </label>
    <label className="flex cursor-pointer items-center gap-2 font-medium">
      <input type="checkbox" checked={onlyMissing} onChange={event => onOnlyMissingChange(event.target.checked)}/>
      Somente campos não preenchidos
    </label>
    <p className="text-xs text-slate-600 dark:text-slate-300" aria-live="polite">{onlyMissing
      ? "Modo geral: apenas campos vazios. Para editar um campo preenchido, desmarque ou use Editar com Órbita."
      : "Modo geral: todos os campos, inclusive os já preenchidos. Confirme as alterações antes de aplicar."}</p>
  </fieldset>;
}
