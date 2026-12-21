import { useEffect, useState } from "react";
import { Pencil, Plus, Check, X } from "lucide-react";
import { addSale, closeSale, parkedSaleStatus, readSaleWorkspace, saleDraftKey } from "../domain/saleWorkspace.js";
import { NewSale } from "../pages/NewSale";

/** Cada venda conserva seu próprio rascunho na sessão desta aba. */
export function SellerSaleWorkspace(props) {
  const base = `orbita-sale-draft:${props.tenantId}:${props.user?.uid || props.member.uid}`;
  const storage = globalThis.sessionStorage;
  const [workspace, setWorkspace] = useState(() => readSaleWorkspace(storage, base));
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    storage?.setItem(base + ":workspace", JSON.stringify(workspace));
  }, [base, storage, workspace]);
  function select(id) {
    setEditing(false);
    props.setSellerVoiceOpen?.(false);
    setWorkspace(current => ({ ...current, active:id }));
  }
  function create() {
    setEditing(false);
    props.setSellerVoiceOpen?.(false);
    setWorkspace(current => addSale(current, crypto.randomUUID()));
  }
  function finish() {
    const active = workspace.active;
    storage?.removeItem(saleDraftKey(base, active));
    setWorkspace(current => {
      const next = closeSale(current, active);
      return next.active ? next : addSale(next, crypto.randomUUID());
    });
    props.setSellerVoiceOpen?.(false);
  }
  function rename(event) {
    event.preventDefault();
    const label = name.trim().slice(0, 40);
    if (label) setWorkspace(current => ({ ...current,
      sales:current.sales.map(s => s.id === current.active ? { ...s, name:label } : s) }));
    setEditing(false);
  }
  const active = workspace.sales.find(s => s.id === workspace.active);
  return <div className="space-y-4">
    <section className="space-y-3 rounded-2xl border border-slate-400/30 bg-surface p-3 sm:p-4" aria-label="Vendas simultâneas">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-semibold">Vendas simultâneas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-300">Alterne entre rascunhos nesta aba.</p></div>
        <button type="button" onClick={create} className="flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white"><Plus size={17}/> Nova venda</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {workspace.sales.map(s => {
          const status = parkedSaleStatus(storage, base, s.id, workspace.active);
          const selected = s.id === workspace.active;
          return <button type="button" key={s.id} aria-pressed={selected} onClick={() => select(s.id)}
            className={"rounded-xl border px-3 py-2 text-left text-sm " + (selected
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : status === "pending" ? "border-amber-500/70 bg-amber-500/10 text-amber-800 dark:text-amber-300"
              : "border-sky-500/60 bg-sky-500/10 text-sky-700 dark:text-sky-300")}>
            <b className="block">{s.name}</b><span className="text-xs">{selected ? "Em aberto · atual" : status === "pending" ? "Pendente" : "Em aberto"}</span>
          </button>;
        })}
      </div>
      {editing ? <form onSubmit={rename} className="flex flex-wrap items-center gap-2">
        <input aria-label="Nome da venda" maxLength={40} value={name} onChange={e => setName(e.target.value)} autoFocus />
        <button type="submit" aria-label="Salvar nome"><Check size={19}/></button>
        <button type="button" aria-label="Cancelar nome" onClick={() => setEditing(false)}><X size={19}/></button>
      </form> : <button type="button" className="flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
        onClick={() => { setName(active?.name || ""); setEditing(true); }}><Pencil size={14}/> Renomear venda atual</button>}
    </section>
    {saved && <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="seller-saved-title" className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-6 shadow-xl">
        <h2 id="seller-saved-title" className="text-xl font-semibold">Venda salva com sucesso</h2>
        <button autoFocus type="button" className="rounded-xl bg-emerald-700 px-4 py-2 text-white" onClick={() => setSaved(false)}>Continuar</button>
      </section>
    </div>}
    <NewSale key={workspace.active} {...props} draftKey={saleDraftKey(base, workspace.active)}
      onBack={finish} onSaved={() => { finish(); setSaved(true); window.scrollTo({ top:0 }); }} />
  </div>;
}
