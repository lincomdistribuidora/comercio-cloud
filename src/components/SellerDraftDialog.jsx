import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";

/** Seleção e descarte de rascunhos locais com confirmação explícita. */
export function SellerDraftDialog({ sales, active, activity, onSelect, onRemove, onRename, onClose }) {
  const dialog = useRef(null);
  const [removing, setRemoving] = useState("");
  const [editing, setEditing] = useState("");
  const [name, setName] = useState("");
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const target = sales.find(s => s.id === removing);
  function rename(event) {
    event.preventDefault();
    const label = name.trim().slice(0, 40);
    if (label) onRename(editing, label);
    setEditing("");
  }
  return <dialog ref={dialog} aria-labelledby="seller-drafts-title" onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    className="m-auto w-[min(92vw,34rem)] max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-400/40 bg-surface p-5 text-inherit shadow-xl backdrop:bg-black/50">
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="seller-drafts-title" className="text-lg font-semibold">{target ? "Descartar rascunho" : "Vendas em aberto"}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-lg border border-slate-400/30 p-2"><X size={18}/></button>
      </div>
      {target ? <>
        <p>Deseja realmente descartar <b>{target.name}</b>?</p>
        <p className="text-sm text-slate-500 dark:text-slate-300">Os itens e pagamentos deste rascunho serão excluídos.</p>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => setRemoving("")} className="rounded-lg border border-slate-400/40 px-3 py-2">Cancelar</button>
          <button type="button" onClick={() => { onRemove(target.id); setRemoving(""); }} className="rounded-lg bg-rose-700 px-3 py-2 font-semibold text-white">Descartar</button>
        </div>
      </> : <div className="grid gap-2 sm:grid-cols-2">
        {sales.map(sale => <article key={sale.id} className={"space-y-2 rounded-xl border p-3 " +
          (sale.id === active ? "border-emerald-500 bg-emerald-500/10" : "border-amber-500/50 bg-amber-500/5")}>
          {editing === sale.id ? <form onSubmit={rename} className="flex items-center gap-2">
            <input aria-label="Nome da venda" value={name} maxLength={40} autoFocus onChange={e => setName(e.target.value)} className="min-w-0 flex-1"/>
            <button type="submit" aria-label="Salvar nome"><Check size={17}/></button>
            <button type="button" aria-label="Cancelar nome" onClick={() => setEditing("")}><X size={17}/></button>
          </form> : <button type="button" className="w-full text-left" onClick={() => onSelect(sale.id)} aria-pressed={sale.id === active}>
            <b className="block">{sale.name}</b>
            <span className="text-xs">{sale.id === active ? "Em aberto · atual" : "Pendente"} · {activity[sale.id]?.items || 0} itens · {activity[sale.id]?.payments || 0} pagamentos</span>
          </button>}
          <div className="flex justify-end gap-2">
            <button type="button" aria-label={"Renomear " + sale.name} onClick={() => { setEditing(sale.id); setName(sale.name); }} className="rounded-lg border border-slate-400/30 p-2"><Pencil size={16}/></button>
            <button type="button" aria-label={"Descartar " + sale.name} onClick={() => setRemoving(sale.id)} className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-2 text-rose-700 dark:text-rose-300"><Trash2 size={16}/></button>
          </div>
        </article>)}
      </div>}
    </div>
  </dialog>;
}
