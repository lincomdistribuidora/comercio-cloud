import { ArrowLeft, ArrowUp, Menu } from "lucide-react";
import { useTranslation } from "react-i18next";

/** Only this navigation row sticks on compact screens; the full tools scroll normally. */
export function MobileWorkspaceBar({ title, menuLabel, menuOpen, onMenu, onBack, backDisabled }) {
  const { t } = useTranslation();
  const buttonClass = "grid size-11 shrink-0 place-items-center rounded-xl border border-slate-400/30";
  return <div className="orbita-mobile-workspace-bar sticky top-0 z-30 flex min-w-0 items-center gap-2 border-b border-slate-400/30 bg-surface px-3 py-1 lg:hidden">
    {onBack && <button type="button" className={buttonClass} onClick={onBack} disabled={backDisabled} aria-label={t("header.backLabel")}><ArrowLeft size={19}/></button>}
    <button type="button" className={buttonClass} aria-label={menuLabel} aria-expanded={menuOpen} onClick={onMenu}><Menu size={20}/></button>
    <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={title}>{title}</span>
    <button type="button" className={buttonClass} aria-label={t("header.scrollTop")} title={t("header.scrollTop")}
      onClick={() => window.scrollTo({top:0, behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"})}><ArrowUp size={19}/></button>
  </div>;
}
