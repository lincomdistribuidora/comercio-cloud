import { filterSaleCatalogByStock, saleStockTone } from "../domain/saleCatalogDisplay.js";
import { posCardColumns } from "../domain/posCardColumns.js";
import { catalogFocus } from "../domain/saleWorkspace.js";
import { DEFAULT_PRODUCT_CATEGORIES } from "../domain/productCategories";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, LayoutGrid, List, ChevronDown, X, Trash2 } from "lucide-react";
import { ProductIcon } from "./ProductPicker";
import { CatalogSearch, CatalogSort, CatalogFilterChip } from "./ProductCatalogControls";
import { catalogCategoryKey, catalogCategoryGroups, sortCatalogProducts } from "../domain/productCatalog";
import { searchProducts } from "../domain/productDiscovery";
import { ProductImage } from "./ProductImage";
import { Button } from "./ui";
import { money } from "../pages/shared";
import { salePageSize, salePriceSummary } from "../../functions/src/domain/paymentPrices.js";

function More({ onMore, hasMore, root }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!hasMore || !ref.current || !globalThis.IntersectionObserver) return undefined;
    const candidate = root?.current;
    const style = candidate && getComputedStyle(candidate);
    const scrollRoot = style && /auto|scroll/.test(style.overflowX + " " + style.overflowY) ? candidate : null;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) onMore();
    }, { root:scrollRoot, rootMargin:"120px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [hasMore, onMore, root]);
  return hasMore ? <div ref={ref} className="shrink-0"><button type="button" className="text-xs underline" onClick={onMore}>Carregar mais</button></div> : null;
}

const stockColors = {
  good:"text-emerald-700 dark:text-emerald-400",
  low:"text-amber-700 dark:text-amber-300",
  empty:"text-red-700 dark:text-red-400",
  unknown:"text-slate-500 dark:text-slate-300",
};
function StockNumber({ product }) {
  return <strong className={stockColors[saleStockTone(product)]} title={"Estoque mínimo: " + (product.minStock ?? 0)}>{product.stock}</strong>;
}
function CountBadge({ count }) {
  return <b className={"min-w-6 rounded-md px-1.5 py-1 text-center text-sm tabular-nums " + (count > 0 ? "bg-cyan-700 text-white dark:bg-cyan-300 dark:text-slate-950" : "")}>{count}</b>;
}
function ClearProduct({ product, count, onClear }) {
  return count > 0 && <button type="button" title={"Remover todo " + product.name + " do carrinho"} aria-label={"Remover todo " + product.name + " do carrinho"}
    onClick={() => onClear(product.id)} className="grid size-8 shrink-0 place-items-center rounded-lg border border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-300"><Trash2 size={16}/></button>;
}
function CompactProductRow({ product, tenantId, settings, selected, count, price, onSelect, onAdjust, onClear }) {
  return <tr id={"pos-product-" + product.id} className={"border-b border-slate-400/20 " + (selected ? "bg-cyan-500/10" : "")}>
    <td className="py-1 pr-2">
      <button type="button" aria-pressed={selected} onClick={() => onSelect(product.id)} className="flex w-full min-w-0 items-center gap-2 text-left text-sm font-semibold">
        {product.imageId ? <ProductImage tenantId={tenantId} product={product} className="size-7" fallback={<ProductIcon product={product} settings={settings} compact/>}/>
          : <ProductIcon product={product} settings={settings} compact/>}
        <span className="min-w-0 truncate" title={product.name}>{product.namingMode === "invoice" && product.invoiceName ? product.invoiceName : product.name}</span>
      </button>
    </td>
    <td className="whitespace-nowrap pr-2 text-xs tabular-nums"><span className="pos-mobile-stock-label">Estoque </span><StockNumber product={product}/> {product.unit}</td>
    <td className="whitespace-nowrap pr-2 text-right text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
      {price.discounted && <span className="mr-1 text-xs text-slate-500 line-through">{money(price.original, settings.currency)}</span>}
      {money(price.applied, settings.currency)}
    </td>
    <td className="whitespace-nowrap py-1">
      <div className="pos-row-quantity flex items-center justify-end gap-1">
        <button type="button" disabled={!count} aria-label={"Subtrair " + product.name} onClick={() => onAdjust(product.id,-1)} className="grid size-8 place-items-center rounded-lg border border-slate-400/30 disabled:opacity-40"><Minus size={15}/></button>
        <CountBadge count={count}/>
        <button type="button" aria-label={"Adicionar " + product.name} onClick={() => onAdjust(product.id,1)} className="grid size-8 place-items-center rounded-lg bg-emerald-700 text-white"><Plus size={15}/></button>
        <ClearProduct product={product} count={count} onClear={onClear}/>
        {product.packSize > 1 && <button type="button" onClick={() => onAdjust(product.id,product.packSize)} title={"Adicionar embalagem (" + product.packSize + ")"} aria-label={"Adicionar embalagem de " + product.name} className="rounded-lg border border-slate-400/30 px-2 py-1.5 text-xs">+ Emb.</button>}
      </div>
    </td>
  </tr>;
}

export function SaleProductCatalog({ products, sales = [], settings, tenantId, viewerId, configurable = false, simulation = false, selectedId, focusRequest, items, priceMethod, onSelect, onAdjust, onClear }) {
  const [onlyInStock, setOnlyInStock] = useState(false);
  const stockFilterActive = configurable && onlyInStock;
  const catalogProducts = useMemo(() => filterSaleCatalogByStock(products, stockFilterActive), [products, stockFilterActive]);
  const [query, setQuery] = useState(""), [filter, setFilter] = useState("");
  const [filterType, setFilterType] = useState("category"), [searchOpen, setSearchOpen] = useState(false);
  const size = filterType === "recent" ? 20 : salePageSize(settings.salePageSize), groupSize = salePageSize(settings.saleGroupPageSize);
  const [sort, setSort] = useState("");
  const [limit, setLimit] = useState(size), [groupLimit, setGroupLimit] = useState(groupSize);
  const columnsKey = "orbita:pos-card-columns:" + tenantId + ":" + (viewerId || "local");
  const [columns, setColumns] = useState(() => {
    if (simulation) return posCardColumns(null);
    try { return posCardColumns(localStorage.getItem(columnsKey)); } catch { return posCardColumns(null); }
  });
  useEffect(() => {
    if (simulation) return;
    try { localStorage.setItem(columnsKey, String(columns)); } catch { /* Preferência opcional. */ }
  }, [columnsKey, columns, simulation]);
  const viewKey = "orbita:pos-catalog-view:" + tenantId;
  const [view, setView] = useState(() => {
    if (simulation) return "cards";
    try { return localStorage.getItem(viewKey) === "list" ? "list" : "cards"; } catch { return "cards"; }
  });
  useEffect(() => {
    if (simulation) return;
    try { localStorage.setItem(viewKey, view); } catch { /* Preferência opcional. */ }
  }, [viewKey, view, simulation]);
  const handledFocus = useRef(null);
  const listRef = useRef(null), groupRef = useRef(null);
  const [listHeight, setListHeight] = useState(480);
  useLayoutEffect(() => {
    if (view !== "list" || !listRef.current) return undefined;
    const measure = () => {
      const top = Math.max(0, listRef.current?.getBoundingClientRect().top || 0);
      setListHeight(Math.max(180, Math.floor(window.innerHeight - top - 16)));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = globalThis.ResizeObserver ? new ResizeObserver(measure) : null;
    if (listRef.current?.parentElement) observer?.observe(listRef.current.parentElement);
    return () => { window.removeEventListener("resize", measure); observer?.disconnect(); };
  }, [view, searchOpen]);

  const normalize = catalogCategoryKey;
  const categoryRecords = new Map(DEFAULT_PRODUCT_CATEGORIES.map(c => [normalize(c.name), c]));
  for (const c of settings.productCategories || []) if (c?.name) categoryRecords.set(normalize(c.name), c);
  const iconKey = useCallback(product => JSON.stringify([product.productIcon || "cart",
    /^#[0-9a-f]{6}$/i.test(product.productColor || "") ? product.productColor.toLowerCase() : "#0f766e"]), []);
  const recentIds = useMemo(() => {
    const seen = new Set();
    const date = sale => {
      const value = sale.date || sale.createdAt;
      return typeof value?.toMillis === "function" ? value.toMillis() : Date.parse(value) || 0;
    };
    for (const sale of [...sales].filter(row => row.status === "completed")
      .sort((a,b) => date(b) - date(a) || String(b.id).localeCompare(String(a.id)))) {
      for (const line of sale.items || []) if (line.productId) seen.add(line.productId);
      if (sale.productId) seen.add(sale.productId);
    }
    return [...seen].filter(id => products.some(product => product.id === id));
  }, [sales, products]);
  const activeType = filterType === "recent" && !recentIds.length ? "category" : filterType;
  const effectiveSort = sort === "recent" && activeType !== "recent" ? "name:asc" : sort || (activeType === "recent" ? "recent" : "name:asc");
  const sorted = useMemo(() => {
    if (effectiveSort === "recent") {
      const byId = new Map(catalogProducts.map(p => [p.id, p]));
      return [...recentIds.map(id => byId.get(id)).filter(Boolean), ...catalogProducts.filter(p => !recentIds.includes(p.id))];
    }
    return sortCatalogProducts(catalogProducts, effectiveSort, settings.locale, p => salePriceSummary(p, priceMethod).applied);
  }, [catalogProducts, effectiveSort, recentIds, settings.locale, priceMethod]);
  const matching = searchProducts(sorted, query);
  const matchingIds = new Set(matching.map(p => p.id));
  let groupEntries = [];
  if (activeType === "category") {
    groupEntries = catalogCategoryGroups(catalogProducts, matching, categoryRecords, settings.locale);
  } else if (activeType === "icon") {
    const groups = new Map();
    const labels = {cart:"Carrinho", drink:"Bebidas", candy:"Balas", cigarette:"Cigarros",
      package:"Embalagem", wine:"Vinho", coffee:"Café", milk:"Leite", tag:"Etiqueta", box:"Caixa"};
    for (const p of catalogProducts) {
      const key = iconKey(p), id = p.productIcon || "cart";
      const custom = (settings.productIcons || []).find(icon => icon.id === id);
      if (!groups.has(key)) groups.set(key, {label:custom?.label || labels[id] || id, product:p, count:0});
      if (matchingIds.has(p.id)) groups.get(key).count++;
    }
    groupEntries = [...groups.entries()].sort((a,b) => a[1].label.localeCompare(b[1].label, settings.locale || "pt-BR"));
  }
  const filtered = matching.filter(p => (activeType === "recent" ? recentIds.includes(p.id) :
    !filter || (activeType === "category" ? normalize(p.category) : iconKey(p)) === filter));
  useEffect(() => {
    if (!focusRequest?.id || handledFocus.current === focusRequest.token) return;
    const product = sorted.find(p => p.id === focusRequest.id);
    if (!product) {
      // O filtro de estoque não é desativado ao clicar num item do carrinho.
      if (products.some(p => p.id === focusRequest.id)) handledFocus.current = focusRequest.token;
      return;
    }
    const frame = requestAnimationFrame(() => {
      handledFocus.current = focusRequest.token;
      const next = catalogFocus({ type:activeType, filter, product, recentIds, iconKey, normalize });
      setFilterType(next.type); setFilter(next.filter); setQuery("");
      const focusSort = next.type !== "recent" && effectiveSort === "recent"
        ? sortCatalogProducts(catalogProducts, "name:asc", settings.locale)
        : sorted;
      const rows = focusSort.filter(p => next.type === "recent" ? recentIds.includes(p.id)
        : !next.filter || (next.type === "icon" ? iconKey(p) : normalize(p.category)) === next.filter).map(p => p.id);
      const index = rows.indexOf(product.id);
      const pageSize = next.type === "recent" ? 20 : size;
      setLimit(Math.max(pageSize, Math.ceil((index + 1) / pageSize) * pageSize));
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, sorted, activeType, filter, recentIds, size, normalize, iconKey, products, catalogProducts, effectiveSort, settings.locale]);
  useEffect(() => {
    if (!focusRequest?.id) return;
    const frame = requestAnimationFrame(() => document.getElementById("pos-product-" + focusRequest.id)?.scrollIntoView({block:"nearest"}));
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, limit, filterType, filter]);
  function selectFilter(value) { setFilter(filter === value ? "" : value); setLimit(size); if (listRef.current) listRef.current.scrollTop = 0; }
  function changeFilterType(value) {
    setFilterType(value); if (value !== "recent" && sort === "recent") setSort(""); setFilter(""); setLimit(value === "recent" ? 20 : salePageSize(settings.salePageSize)); setGroupLimit(groupSize);
    if (groupRef.current) groupRef.current.scrollLeft = 0;
  }
  function changeStockFilter(checked) {
    setOnlyInStock(checked);
    setLimit(size);
    setGroupLimit(groupSize);
    if (listRef.current) listRef.current.scrollTop = 0;
    if (groupRef.current) groupRef.current.scrollLeft = 0;
  }
  const visibleLimit = view === "list" ? Math.max(limit, Math.ceil(listHeight / 36) + 8) : limit;
  const visibleCount = Math.min(visibleLimit, filtered.length);
  const loadMore = () => setLimit(Math.min(visibleLimit + size,filtered.length));
  return <section className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative shrink-0">
        <span className="sr-only">Tipo de filtro</span>
        <select value={activeType} onChange={e => changeFilterType(e.target.value)}
          className="w-auto appearance-none rounded-lg border border-slate-400/30 bg-transparent py-2 pl-2 pr-7 text-xs">
          <option value="category">Categoria</option>
          <option value="icon">Ícone e cor</option>
          {recentIds.length > 0 && <option value="recent">Últimas vendas</option>}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2 top-2.5" />
      </label>
      <CatalogSort value={effectiveSort} recent={activeType === "recent"} onChange={value => {
        setSort(value); setLimit(size); if (listRef.current) listRef.current.scrollTop = 0;
      }}/>
      {configurable && <label className={"flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold " +
        (stockFilterActive ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-slate-400/30")}>
        <input type="checkbox" checked={stockFilterActive} onChange={event => changeStockFilter(event.target.checked)}
          className="size-4 shrink-0 accent-emerald-600" />
        Somente em estoque
      </label>}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2" aria-label="Visualização dos produtos">
        {configurable && view === "cards" && <label className="flex items-center gap-1 text-xs">
          Colunas
          <select aria-label="Colunas de produtos" value={columns} onChange={event => setColumns(posCardColumns(event.target.value))}
            className="w-auto rounded-lg border border-slate-400/30 bg-surface px-2 py-1">
            {Array.from({length:8}, (_,i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>}
        {[["cards", LayoutGrid, "Cards"], ["list", List, "Lista"]].map(([value, Icon, label]) =>
          <button key={value} type="button" aria-pressed={view === value} title={label} aria-label={label}
            className={"rounded-lg border p-2 " + (view === value ? "border-cyan-500 bg-cyan-500/15" : "border-slate-400/30")}
            onClick={() => setView(value)}><Icon size={16}/></button>)}
      </div>
      <div className={searchOpen ? "w-full" : ""}><CatalogSearch open={searchOpen} value={query}
        onToggle={() => { setSearchOpen(!searchOpen); if (searchOpen) { setQuery(""); setLimit(size); } }}
        onChange={value => { setQuery(value); setLimit(size); if (listRef.current) listRef.current.scrollTop = 0; }}/></div>
    </div>
    {activeType === "recent" && <p className="text-xs text-slate-500">Produtos das vendas concluídas, na ordem selecionada.</p>}
    {activeType !== "recent" && <div ref={groupRef} className="flex items-center gap-2 overflow-x-auto pb-2" aria-label="Filtros de produtos">
      <CatalogFilterChip active={!filter} label="Todos" count={matching.length} onClick={() => selectFilter("")}/>
      {groupEntries.slice(0,groupLimit).map(([key, group]) => <CatalogFilterChip key={key} active={filter === key}
        {...group} settings={settings} onClick={() => selectFilter(key)}/>)}
      <More root={groupRef} hasMore={groupLimit < groupEntries.length} onMore={() => setGroupLimit(n => Math.min(n + groupSize,groupEntries.length))}/>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs" aria-live="polite">
      <span><strong>{visibleCount} de {filtered.length} produtos</strong>{filtered.length !== products.length && ` · ${products.length} no catálogo`}</span>
      <div className="flex flex-wrap items-center gap-2">
        {(filter || query || stockFilterActive || activeType === "recent") && <button type="button" className="rounded-lg border border-slate-400/30 px-2 py-1.5" onClick={() => { changeFilterType("category"); setQuery(""); setOnlyInStock(false); if (listRef.current) listRef.current.scrollTop = 0; }}><X size={14} className="mr-1 inline"/>Limpar filtros</button>}
        {visibleCount < filtered.length && <button type="button" className="rounded-lg border border-cyan-500 px-2 py-1.5 font-semibold text-cyan-700 dark:text-cyan-300" onClick={loadMore}>Carregar mais</button>}
      </div>
    </div>
    <div ref={listRef} className={view === "list" ? "pos-catalog-results overflow-auto pr-1" : "pos-catalog-results max-h-[65vh] space-y-2 overflow-y-auto pr-1"}
      style={view === "list" ? { maxHeight:listHeight } : undefined}>
    {view === "list" ? <table className="pos-catalog-table w-full border-collapse text-left">
      <thead className="sticky top-0 z-[1] bg-surface text-xs text-slate-500 dark:text-slate-300">
        <tr className="border-b border-slate-400/30"><th className="py-1.5">Produto</th><th>Estoque</th><th className="pr-2 text-right">Preço</th><th className="text-right">Quantidade</th></tr>
      </thead>
      <tbody>{filtered.slice(0,visibleLimit).map(product => <CompactProductRow key={product.id} product={product} tenantId={tenantId} settings={settings}
        selected={selectedId === product.id} count={items.filter(i => i.productId === product.id).reduce((n,i) => n + i.units,0)}
        price={salePriceSummary(product, priceMethod)} onSelect={onSelect} onAdjust={onAdjust} onClear={onClear}/>)}</tbody>
    </table> : <>
      <div className="pos-product-card-grid" style={{ "--pos-columns":columns }}>
      {filtered.slice(0,limit).map(product => {
        const count = items.filter(i => i.productId === product.id).reduce((n,i) => n + i.units,0);
        const price = salePriceSummary(product, priceMethod), selected = selectedId === product.id;
        const color = /^#[0-9a-f]{6}$/i.test(product.productColor || "") ? product.productColor : "#0f766e";
        return <article data-pos-card="productTile" id={"pos-product-" + product.id} key={product.id}
          style={view === "list" ? { borderLeftColor: color } : { borderTopColor: color }}
          className={`${view === "list" ? "grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] border-l-4" : "space-y-2 border-t-4"} min-w-0 rounded-xl border-2 p-3 ${selected ? "border-cyan-500 bg-cyan-500/10" : "border-slate-400/30"}`}>
          <button type="button" aria-pressed={selected} className="flex w-full items-start justify-between gap-2 text-left" onClick={() => onSelect(product.id)}>
            <span className="flex min-w-0 items-start gap-2">
              {product.imageId && <ProductImage tenantId={tenantId} product={product} fallback={<span className="h-16 w-16 shrink-0 rounded-lg bg-slate-200 dark:bg-slate-700" aria-hidden="true"/>}/>}
              <span className="min-w-0"><b className="block break-words">{product.namingMode === "invoice" && product.invoiceName ? product.invoiceName : product.name}</b>
                <span className="text-xs">Estoque <StockNumber product={product}/> {product.unit}</span></span>
            </span>
            <ProductIcon product={product} settings={settings}/>
          </button>
          <div className="text-sm">{price.discounted && <span className="mr-2 text-slate-500 line-through">{money(price.original, settings.currency)}</span>}<strong className="text-emerald-600 dark:text-emerald-400">{money(price.applied, settings.currency)}</strong></div>
          <div className="pos-card-quantity flex items-center justify-between gap-2"><span className="whitespace-nowrap text-sm">Qtd. <CountBadge count={count}/></span>
            <div className="flex flex-wrap items-center justify-end gap-1"><ClearProduct product={product} count={count} onClear={onClear}/><Button type="button" secondary disabled={!count} aria-label={"Subtrair " + product.name} onClick={() => onAdjust(product.id,-1)}><Minus size={16}/></Button>
            <Button type="button" aria-label={"Adicionar " + product.name} onClick={() => onAdjust(product.id,1)}><Plus size={16}/></Button></div></div>
          {product.packSize > 1 && <Button type="button" secondary onClick={() => onAdjust(product.id,product.packSize)}>+ Embalagem ({product.packSize})</Button>}
        </article>;
      })}
      </div>
    </>}
      {!filtered.length && <p className="p-3 text-sm">{stockFilterActive ? "Nenhum produto em estoque corresponde aos filtros." : "Nenhum produto encontrado."}</p>}
      <More root={listRef} hasMore={visibleLimit < filtered.length} onMore={loadMore}/>
    </div>
  </section>;
}

