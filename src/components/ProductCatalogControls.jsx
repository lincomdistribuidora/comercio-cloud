import { useEffect, useRef } from "react";
import { ArrowDownUp, Boxes, LayoutGrid, Search, X } from "lucide-react";
import { ProductIcon } from "./ProductPicker";
import { PRODUCT_SORT_OPTIONS } from "../domain/productCatalog";

export function CatalogSearch({ open, onToggle, value, onChange }) {
  const input = useRef(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  return <div className="flex min-w-0 items-center gap-2">
    <button type="button" aria-expanded={open} aria-label={open ? "Fechar pesquisa" : "Pesquisar produtos"}
      title={open ? "Fechar pesquisa" : "Pesquisar produtos"} className={"rounded-lg border p-2 " + (open ? "border-cyan-500 bg-cyan-500/10" : "border-slate-400/30")}
      onClick={onToggle}>{open ? <X size={16}/> : <Search size={16}/>}</button>
    {open && <input ref={input} type="search" aria-label="Pesquisar produtos" autoComplete="off" value={value}
      className="min-w-0 flex-1" placeholder="Nome, marca, código de barras..." onChange={event => onChange(event.target.value)}/>}
  </div>;
}

export function CatalogSort({ value, onChange, recent = false }) {
  return <label className="flex min-w-0 items-center gap-2 text-xs">
    <ArrowDownUp size={16} aria-hidden="true" className="shrink-0 text-cyan-700 dark:text-cyan-300"/>
    <span className="sr-only">Ordenar produtos</span>
    <select value={value} onChange={event => onChange(event.target.value)} className="w-auto max-w-full rounded-lg border border-slate-400/30 bg-surface px-2 py-2">
      {recent && <option value="recent">Últimas vendas primeiro</option>}
      {PRODUCT_SORT_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </label>;
}

export function CatalogFilterChip({ active, label, count, product, settings, onClick }) {
  return <button type="button" aria-pressed={active} onClick={onClick}
    className={"flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold " + (active ? "border-cyan-500 bg-cyan-500/15" : "border-slate-400/30")}>
    {product ? <ProductIcon product={product} settings={settings} compact/> : <LayoutGrid size={18} aria-hidden="true"/>}
    {label}
    <span className="flex items-center gap-1 rounded-full border border-slate-400/30 bg-surface px-1.5 py-0.5 text-xs" aria-label={count + " produtos"}>
      <Boxes size={12} aria-hidden="true"/>{count}
    </span>
    {active && product && <X size={14} aria-hidden="true"/>}
  </button>;
}
