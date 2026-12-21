import { useCallback, useEffect, useState } from "react";
import { Plus, PanelsTopLeft } from "lucide-react";
import { addSale, closeSale, emptySaleId, hasSaleActivity, readSaleWorkspace, saleDraftKey, saleWorkspaceActivity } from "../domain/saleWorkspace.js";
import { NewSale } from "../pages/NewSale";
import { SellerDraftDialog } from "./SellerDraftDialog";

/** Cada venda conserva seu próprio rascunho na sessão desta aba. */
export function SellerSaleWorkspace(props) {
  const base = `orbita-sale-draft:${props.tenantId}:${props.user?.uid || props.member.uid}`;
  const storage = globalThis.sessionStorage;
  const [workspace, setWorkspace] = useState(() => readSaleWorkspace(storage, base));
  const [activity, setActivity] = useState(() => saleWorkspaceActivity(storage, base, workspace));
  const [dialog, setDialog] = useState(false);
  const [saved, setSaved] = useState(false);
  const reportActivity = useCallback(value => {
    setActivity(current => {
      const previous = current[workspace.active];
      return previous?.items === value.items && previous?.payments === value.payments
        ? current : { ...current, [workspace.active]:value };
    });
  }, [workspace.active]);
  const visibleSales = workspace.sales.filter(sale => hasSaleActivity(activity[sale.id]));
  const currentHasActivity = hasSaleActivity(activity[workspace.active]);
  const activeName = currentHasActivity ? workspace.sales.find(s => s.id === workspace.active)?.name || "" : "";
  const onActiveSaleNameChange = props.onActiveSaleNameChange;
  useEffect(() => {
    onActiveSaleNameChange?.(activeName);
    return () => onActiveSaleNameChange?.("");
  }, [activeName, onActiveSaleNameChange]);
  useEffect(() => {
    storage?.setItem(base + ":workspace", JSON.stringify(workspace));
  }, [base, storage, workspace]);
  function select(id) {
    setDialog(false);
    props.setSellerVoiceOpen?.(false);
    setWorkspace(current => ({ ...current, active:id }));
  }
  function create() {
    setDialog(false);
    props.setSellerVoiceOpen?.(false);
    const empty = emptySaleId(storage, base, workspace);
    if (empty) {
      if (empty !== workspace.active) select(empty);
      document.getElementById("sale-product-catalog")?.scrollIntoView({ block:"nearest", behavior:"smooth" });
      return;
    }
    setWorkspace(current => addSale(current, crypto.randomUUID()));
  }
  function remove(id) {
    storage?.removeItem(saleDraftKey(base, id));
    setActivity(current => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    if (id === workspace.active) props.setSellerVoiceOpen?.(false);
    setWorkspace(current => {
      const next = closeSale(current, id);
      return next.active ? next : addSale(next, crypto.randomUUID());
    });
    if (visibleSales.length <= 1) setDialog(false);
  }
  function rename(id, name) {
    setWorkspace(current => ({ ...current, sales:current.sales.map(s => s.id === id ? { ...s, name } : s) }));
  }
  function finish() {
    remove(workspace.active);
    setDialog(false);
  }
  const toolbar = <div className="seller-pos-toolbar">
    <div className="min-w-0">
      <p className={"font-semibold " + (activeName ? "text-cyan-700 dark:text-cyan-300" : "")}>
        {activeName ? <>Editando <b>{activeName}</b></> : "Nova venda"}
      </p>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        {visibleSales.length ? "Abra os rascunhos para alternar vendas." : "Selecione produtos para iniciar."}
        {currentHasActivity && " Use Nova venda para iniciar outra."}
      </p>
    </div>
    {visibleSales.length > 0 && <div className="flex shrink-0 flex-wrap gap-2">
      <button type="button" onClick={() => setDialog(true)} className="flex items-center gap-2 rounded-xl border border-slate-400/40 px-3 py-2 text-sm font-semibold">
        <PanelsTopLeft size={17}/> Vendas abertas ({visibleSales.length})
      </button>
      {currentHasActivity && <button type="button" onClick={create}
        className="flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
        <Plus size={17}/> Nova venda
      </button>}
    </div>}
  </div>;
  return <div className="seller-pos-workspace">
    {dialog && <SellerDraftDialog sales={visibleSales} active={workspace.active} activity={activity}
      onSelect={select} onRemove={remove} onRename={rename} onClose={() => setDialog(false)} />}
    {saved && <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="seller-saved-title" className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-6 shadow-xl">
        <h2 id="seller-saved-title" className="text-xl font-semibold">Venda salva com sucesso</h2>
        <button autoFocus type="button" className="rounded-xl bg-emerald-700 px-4 py-2 text-white" onClick={() => setSaved(false)}>Continuar</button>
      </section>
    </div>}
    <NewSale key={workspace.active} {...props} sellerToolbar={toolbar} draftKey={saleDraftKey(base, workspace.active)} onDraftActivity={reportActivity}
      onBack={finish} onSaved={() => { finish(); setSaved(true); window.scrollTo({ top:0 }); }} />
  </div>;
}
