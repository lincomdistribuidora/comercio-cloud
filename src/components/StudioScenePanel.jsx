import { useId, useState } from "react";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, PanelsTopLeft } from "lucide-react";

const control = "grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-surface text-slate-600 hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:border-slate-700 dark:text-slate-200";

/** The two directions are independent; hiding the panel does not remount its
 * scene list or reset the vertical disclosure. */
export default function StudioScenePanel({ collapsed, onToggle, actions, compactContent, children }) {
  const [verticalOpen, setVerticalOpen] = useState(false);
  const contentId = useId();
  const compactId = useId();
  const verticalLabel = (verticalOpen ? "Recolher" : "Expandir") + " roteiro por cenas verticalmente";
  const horizontalLabel = (collapsed ? "Expandir" : "Recolher") + " roteiro por cenas horizontalmente";
  return <section aria-label="Roteiro por cenas" data-collapsed={collapsed} className="studio-scene-panel company-card min-w-0 rounded-2xl border border-slate-200 bg-surface shadow-sm dark:border-slate-700">
    <div className={"studio-scene-header bg-surface flex min-w-0 items-center gap-2 " + (collapsed ? "p-2" : "px-3 py-4 sm:px-4")}>
      {!collapsed && <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300"><PanelsTopLeft size={18}/></span>}
      <h3 className="studio-scene-heading min-w-0 flex-1 break-words font-semibold">Roteiro por cenas</h3>
      {!collapsed && <button type="button" className={control} title={verticalLabel} aria-label={verticalLabel} aria-controls={contentId} aria-expanded={verticalOpen} onClick={()=>setVerticalOpen(value=>!value)}><ChevronDown size={18} className={verticalOpen ? "rotate-180" : ""} aria-hidden="true"/></button>}
      <button type="button" className={control} title={horizontalLabel} aria-label={horizontalLabel} aria-expanded={!collapsed} aria-controls={contentId+" "+compactId} onClick={onToggle}>{collapsed ? <PanelLeftOpen size={18} aria-hidden="true"/> : <PanelLeftClose size={18} aria-hidden="true"/>}</button>
    </div>
    {actions && <div hidden={collapsed} className="border-t border-slate-200 px-3 py-3 dark:border-slate-700">{actions}</div>}
    <div id={compactId} hidden={!collapsed} className="studio-scene-compact min-w-0 border-t border-slate-200 p-1.5 dark:border-slate-700">{compactContent}</div>
    <div id={contentId} hidden={collapsed || !verticalOpen} className="min-w-0 border-t border-slate-200 p-4 dark:border-slate-700">{children}</div>
  </section>;
}
