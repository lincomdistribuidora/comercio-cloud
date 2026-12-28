import { useState } from "react";
import { AlertCircle, ChevronDown, CheckCircle2, Info, LayoutPanelTop } from "lucide-react";

/** Os estados indicam pendência obrigatória, opção ou preenchimento; texto acompanha a cor. */
export function CollapsibleSection({
  title, description, children, defaultOpen = false, className = "",
  contentClassName = "border-t border-current/10 p-4 sm:p-5", status, icon: Icon = LayoutPanelTop,
}) {
  const [open,setOpen] = useState(defaultOpen);
  const state = status === "required" ? ["Obrigatório", "border-red-500/60", "text-red-700 dark:text-red-300", AlertCircle]
    : status === "optional" ? ["Opcional", "border-amber-500/50", "text-amber-800 dark:text-amber-300", Info]
    : status === "complete" ? ["Preenchido", "border-current/15", "text-emerald-700 dark:text-emerald-300", CheckCircle2] : null;
  const StatusIcon = state?.[3];
  return <details open={open} onToggle={event=>setOpen(event.currentTarget.open)}
    onInvalidCapture={event=>{event.currentTarget.open=true;setOpen(true);}}
    className={`group min-w-0 overflow-hidden rounded-2xl border bg-surface text-ink ${state?.[1] || "border-current/15"} ${className}`}>
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand [&::-webkit-details-marker]:hidden">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><Icon size={18} aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>
        {description && <span className="mt-0.5 block text-xs font-normal opacity-75">{description}</span>}
        {state && <span className={`mt-1 inline-flex items-center gap-1 text-xs ${state[2]}`}><StatusIcon size={13} aria-hidden="true"/>{state[0]}</span>}
      </span>
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-current/15 transition-transform group-open:rotate-180"><ChevronDown size={16} aria-hidden="true"/></span>
    </summary>
    <div className={contentClassName}>{children}</div>
  </details>;
}
