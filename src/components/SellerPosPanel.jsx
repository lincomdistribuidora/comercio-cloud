import { useEffect, useId, useState } from "react";
import { ChevronDown, Package, ShoppingBag, Wallet } from "lucide-react";

/** Preferências de visualização locais ao navegador do vendedor. */
export function SellerPosPanel({ title, panelId, children, simulation = false }) {
  const bodyId = useId();
  const storageKey = "orbita:pos-panel:" + panelId;
  const [open, setOpen] = useState(() => {
    if (simulation) return true;
    try { return localStorage.getItem(storageKey) !== "closed"; }
    catch { return true; }
  });
  useEffect(() => {
    if (simulation) return undefined;
    const reveal = event => { if (event.detail === panelId) setOpen(true); };
    window.addEventListener("orbita:open-pos-panel", reveal);
    return () => window.removeEventListener("orbita:open-pos-panel", reveal);
  }, [panelId, simulation]);
  useEffect(() => {
    if (simulation) return;
    try { localStorage.setItem(storageKey, open ? "open" : "closed"); } catch { /* armazenamento indisponível */ }
  }, [open, storageKey, simulation]);
  const Icon = panelId === "catalog" ? Package : panelId === "items" ? ShoppingBag : Wallet;
  return <section data-pos-card={panelId} className={"seller-pos-panel" + (open ? " is-open" : "")}>
    <button type="button" aria-expanded={open} aria-controls={bodyId} className="seller-pos-panel-heading" onClick={() => setOpen(value => !value)}>
      <span className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"><Icon size={18}/></span>
        <b>{title}</b>
      </span>
      <ChevronDown size={18} className={open ? "rotate-180" : ""} aria-hidden="true"/>
    </button>
    <div id={bodyId} className="seller-pos-panel-body" hidden={!open}>{children}</div>
  </section>;
}
