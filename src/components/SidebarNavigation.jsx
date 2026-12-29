import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "./LanguageSelector";
import { AppVersion } from "./AppVersion";

/** Os mesmos separadores, navegação e rodapé funcionam com qualquer tema e perfil. */
export function SidebarSection({ title, compact = false, first = false, children, className = "" }) {
  return <section aria-label={title} className={`${first ? "" : "mt-3 border-t border-current/15 pt-3"} ${className}`}>
    {!compact && <h3 className="mb-1 px-3 text-xs font-semibold uppercase leading-tight tracking-wide opacity-70">{title}</h3>}
    <div className="space-y-1">{children}</div>
  </section>;
}

export function SidebarToggle({ collapsed, onToggle, onClose, mode = "both", controls }) {
  const { t } = useTranslation();
  const label = t(collapsed ? "sidebarExpand" : "sidebarCollapse");
  const shared = "size-9 shrink-0 place-items-center rounded-lg border border-current/20 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";
  return <>
    {mode !== "desktop" && <button type="button" className={shared + " grid lg:hidden"} onClick={onClose} aria-label={t("closeMenu")} title={t("closeMenu")}><X size={18} aria-hidden="true"/></button>}
    {mode !== "mobile" && <button type="button" className={shared + " hidden lg:grid"} onClick={onToggle} aria-label={label} title={label} aria-expanded={!collapsed} aria-controls={controls}>{collapsed ? <ChevronRight size={18} aria-hidden="true"/> : <ChevronLeft size={18} aria-hidden="true"/>}</button>}
  </>;
}

export function sidebarPanelClass(open, collapsed) {
  return `${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-50 w-[min(18rem,calc(100vw-2rem))] flex-col overflow-y-auto overscroll-contain border-r border-current/15 bg-surface text-ink p-3 lg:sticky lg:top-0 lg:z-20 lg:flex lg:h-[100dvh] lg:shrink-0 ${collapsed ? "lg:w-20 lg:p-2" : "lg:w-72 lg:p-4"}`;
}

export function SidebarBackdrop({ open, onClose }) {
  const { t } = useTranslation();
  return open && <button type="button" aria-label={t("closeMenu")} className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose}/>;
}

export function SidebarMeta({ compact = false }) {
  return <div className={`space-y-2 ${compact ? "flex flex-col items-center" : "px-2"}`}>
    <LanguageSelector compact iconOnly={compact}/>
    <p className={`text-xs text-slate-500 dark:text-slate-400 ${compact ? "text-center" : ""}`}><AppVersion compact={compact} short/></p>
  </div>;
}
