import { DEFAULT_PRODUCT_CATEGORIES } from "../domain/productCategories";
import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, LayoutGrid } from "lucide-react";
import { ProductIcon } from "./ProductPicker";
import { ProductImage } from "./ProductImage";
import { Button, Field } from "./ui";
import { money } from "../pages/shared";
import { salePageSize, salePriceSummary } from "../../functions/src/domain/paymentPrices.js";

function More({ onMore, hasMore, root }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!hasMore || !ref.current || !globalThis.IntersectionObserver) return undefined;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) onMore();
    }, { root:root?.current || null, rootMargin:"120px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [hasMore, onMore, root]);
  return hasMore ? <div ref={ref} className="shrink-0"><button type="button" className="text-xs underline" onClick={onMore}>Carregar mais</button></div> : null;
}

export function SaleProductCatalog({ products, settings, tenantId, selectedId, focusRequest, items, priceMethod, onSelect, onAdjust }) {
  const [query, setQuery] = useState(""), [category, setCategory] = useState("");
  const size = salePageSize(settings.salePageSize), groupSize = salePageSize(settings.saleGroupPageSize);
  const [limit, setLimit] = useState(size), [groupLimit, setGroupLimit] = useState(groupSize);
  const listRef = useRef(null), groupRef = useRef(null);
  const sorted = useMemo(() => [...products].sort((a,b) => a.name.localeCompare(b.name, settings.locale || "pt-BR")), [products, settings.locale]);
  const categoryRecords = new Map(DEFAULT_PRODUCT_CATEGORIES.map(c => [c.name.toLocaleLowerCase(), c]));
  for (const c of settings.productCategories || []) if (c?.name) categoryRecords.set(c.name.toLocaleLowerCase(), c);
  const categories = [...new Set([...sorted.map(p => p.category), ...[...categoryRecords.values()].map(c => c.name)].filter(Boolean))].sort();
  const filtered = sorted.filter(p => (!category || p.category === category) &&
    [p.name,p.variant,p.sku,p.barcode,p.category,p.productFamily,p.invoiceName].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const groupProduct = c => {
    const category = categoryRecords.get(c.toLocaleLowerCase());
    return { productIcon:category?.iconId || "cart" };
  };
  useEffect(() => {
    if (!focusRequest?.id) return;
    const frame = requestAnimationFrame(() => {
      setCategory(""); setQuery("");
      const index = sorted.findIndex(p => p.id === focusRequest.id);
      setLimit(Math.max(size, Math.ceil((index + 1) / size) * size));
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, sorted, size]);
  useEffect(() => {
    if (!focusRequest?.id) return;
    const frame = requestAnimationFrame(() => document.getElementById("pos-product-" + focusRequest.id)?.scrollIntoView({block:"nearest"}));
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, limit]);
  function selectCategory(c) { setCategory(c); setLimit(size); if (listRef.current) listRef.current.scrollTop = 0; }
  return <section className="min-w-0 space-y-3">
    <div ref={groupRef} className="flex items-center gap-2 overflow-x-auto pb-2" aria-label="Grupos de produtos">
      <button type="button" aria-pressed={!category} onClick={() => selectCategory("")} className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm ${!category ? "border-cyan-500 bg-cyan-500/10" : "border-slate-400/30"}`}><LayoutGrid size={18}/> Todos</button>
      {categories.slice(0,groupLimit).map(c => {
        const product = groupProduct(c);
        return <button key={c} type="button" aria-pressed={category === c} onClick={() => selectCategory(c)}
          className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${category === c ? "border-cyan-500 bg-cyan-500/10" : "border-slate-400/30"}`}>
          <ProductIcon product={product} settings={settings}/>{c}</button>;
      })}
      <More root={groupRef} hasMore={groupLimit < categories.length} onMore={() => setGroupLimit(n => Math.min(n + groupSize,categories.length))}/>
    </div>
    <Field label="Pesquisar produto ou código de barras" type="search" value={query} onChange={e => { setQuery(e.target.value); setLimit(size); }}/>
    <div ref={listRef} className="max-h-[65vh] space-y-2 overflow-y-auto pr-1">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.slice(0,limit).map(product => {
        const count = items.filter(i => i.productId === product.id).reduce((n,i) => n + i.units,0);
        const price = salePriceSummary(product, priceMethod), selected = selectedId === product.id;
        return <article id={"pos-product-" + product.id} key={product.id} className={`min-w-0 space-y-2 rounded-xl border-2 p-3 ${selected ? "border-cyan-500 bg-cyan-500/10" : "border-slate-400/30"}`}>
          <button type="button" aria-pressed={selected} className="flex w-full items-center gap-2 text-left" onClick={() => onSelect(product.id)}>
            {product.imageId ? <ProductImage tenantId={tenantId} product={product} fallback={<ProductIcon product={product} settings={settings}/>}/> : <ProductIcon product={product} settings={settings}/>}
            <span className="min-w-0"><b className="block break-words">{product.namingMode === "invoice" && product.invoiceName ? product.invoiceName : product.name}</b>
              <span className="text-xs">Estoque {product.stock} {product.unit}</span></span>
          </button>
          <div className="text-sm">{price.discounted && <span className="mr-2 text-slate-500 line-through">{money(price.original, settings.currency)}</span>}<strong className="text-emerald-600 dark:text-emerald-400">{money(price.applied, settings.currency)}</strong></div>
          <div className="flex items-center justify-between gap-2"><span className="text-sm">Qtd. <b>{count}</b></span>
            <div className="flex gap-1"><Button type="button" secondary disabled={!count} aria-label={"Subtrair " + product.name} onClick={() => onAdjust(product.id,-1)}><Minus size={16}/></Button>
            <Button type="button" aria-label={"Adicionar " + product.name} onClick={() => onAdjust(product.id,1)}><Plus size={16}/></Button></div></div>
          {product.packSize > 1 && <Button type="button" secondary onClick={() => onAdjust(product.id,product.packSize)}>+ Embalagem ({product.packSize})</Button>}
        </article>;
      })}
      </div>
      {!filtered.length && <p className="p-3 text-sm">Nenhum produto encontrado.</p>}
      <More root={listRef} hasMore={limit < filtered.length} onMore={() => setLimit(n => Math.min(n + size,filtered.length))}/>
    </div>
  </section>;
}
