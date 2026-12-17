import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { ProductIcon } from "./ProductPicker";
import { ProductImage } from "./ProductImage";
import { Button, Field } from "./ui";
import { money } from "../pages/shared";
import { salePageSize, salePriceSummary } from "../../functions/src/domain/paymentPrices.js";

export function SaleProductCatalog({ products, settings, tenantId, selectedId, focusRequest, items, priceMethod, onSelect, onAdjust }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const size = salePageSize(settings.salePageSize);
  const sorted = useMemo(() => [...products].sort((a,b) => a.name.localeCompare(b.name, settings.locale || "pt-BR")), [products, settings.locale]);
  const [page, setPage] = useState(() => Math.floor(Math.max(0, sorted.findIndex(p => p.id === focusRequest?.id)) / size));
  const categories = [...new Set(sorted.map(p => p.category).filter(Boolean))].sort();
  const filtered = sorted.filter(p => (!category || p.category === category) &&
    [p.name,p.variant,p.sku,p.barcode,p.category,p.productFamily,p.invoiceName].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages - 1);
  return <section className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Pesquisar produtos" type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
      <Field label="Categoria"><select value={category} onChange={e => { setCategory(e.target.value); setPage(0); }}>
        <option value="">Todas</option>{categories.map(c => <option key={c}>{c}</option>)}
      </select></Field>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>{filtered.length} produtos · Página {current + 1} de {pages}</span>
      <div className="flex gap-2">
        <Button type="button" secondary disabled={current === 0} onClick={() => setPage(current - 1)}>Anterior</Button>
        <Button type="button" secondary disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Próxima</Button>
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.slice(current * size, (current + 1) * size).map(product => {
        const count = items.filter(i => i.productId === product.id).reduce((n,i) => n + i.units,0);
        const price = salePriceSummary(product, priceMethod);
        const selected = selectedId === product.id;
        return <article key={product.id} className={"min-w-0 space-y-3 rounded-xl border-2 p-3 " + (selected ? "border-emerald-500 bg-emerald-500/10" : "border-slate-300 dark:border-slate-700")}>
          <button type="button" aria-pressed={selected} className="flex w-full items-center gap-3 text-left" onClick={() => onSelect(product.id)}>
            {product.imageId ? <ProductImage tenantId={tenantId} product={product} fallback={<ProductIcon product={product} settings={settings} />} /> : <ProductIcon product={product} settings={settings} />}
            <span className="min-w-0"><b className="block break-words">{product.namingMode === "invoice" && product.invoiceName ? product.invoiceName : product.name}</b>
              <span className="text-xs">{product.category || "Sem categoria"} · Estoque {product.stock} {product.unit}</span></span>
          </button>
          <div className="text-sm">{price.discounted && <span className="mr-2 text-slate-500 line-through">Original {money(price.original, settings.currency)}</span>}
            <strong>{price.discounted ? "Com desconto " : ""}{money(price.applied, settings.currency)}</strong></div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">Quantidade <b>{count}</b></span>
            <div className="flex items-center gap-2">
              <Button type="button" secondary disabled={!count} aria-label={"Subtrair " + product.name} onClick={() => onAdjust(product.id, -1)}><Minus size={16} /></Button>
              <Button type="button" aria-label={"Adicionar " + product.name} onClick={() => onAdjust(product.id, 1)}><Plus size={16} /></Button>
            </div>
          </div>
          {product.packSize > 1 && <Button type="button" secondary onClick={() => onAdjust(product.id, product.packSize)}>+ Embalagem ({product.packSize})</Button>}
        </article>;
      })}
    </div>
    {!filtered.length && <p className="text-sm">Nenhum produto encontrado.</p>}
  </section>;
}
