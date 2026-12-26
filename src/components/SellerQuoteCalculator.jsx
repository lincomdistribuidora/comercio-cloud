import { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Delete, Plus, Search, Trash2, X } from "lucide-react";
import { quoteInput, quoteKeypadInput, quoteLine, quotePriceText, quoteTotal } from "../domain/saleQuote.js";
import { searchProducts } from "../domain/productDiscovery.js";
import { money } from "../pages/shared";

const keys = ["7", "8", "9", "4", "5", "6", "1", "2", "3", ",", "0", "backspace"];

export function SellerQuoteCalculator({ active = true, onClose, onSwitch, products, settings }) {
  const dialog = useRef(null), nextId = useRef(0);
  const [lines, setLines] = useState([]);
  const [quantity, setQuantity] = useState("1"), [price, setPrice] = useState("");
  const [field, setField] = useState("price"), [replace, setReplace] = useState(false);
  const [product, setProduct] = useState(null), [searchOpen, setSearchOpen] = useState(false), [query, setQuery] = useState("");
  const [confirming, setConfirming] = useState(false), [error, setError] = useState("");
  const results = useMemo(() => searchOpen ? searchProducts(Array.isArray(products) ? products : [], query).slice(0,40) : [],
    [products, query, searchOpen]);
  const format = cents => money(cents, settings?.currency || "BRL", settings?.locale || "pt-BR");
  const pending = quoteLine(quantity, price, product?.name);
  const total = quoteTotal(lines);

  useEffect(() => {
    if (!active) return undefined;
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, [active]);

  function requestClose() {
    if (confirming) setConfirming(false);
    else if (lines.length || price || product || quantity !== "1") setConfirming(true);
    else onClose();
  }
  function chooseProduct(item) {
    setProduct({ id: item.id, name: item.name });
    setPrice(quotePriceText(item.price));
    setSearchOpen(false);
    setQuery("");
    setField("quantity");
    setReplace(true);
    setError("");
  }
  function clearProduct() {
    setProduct(null);
    setField("price");
    setReplace(true);
    setPrice("");
  }
  function input(next, target) {
    const value = quoteInput(next, target);
    if (value === null) return;
    (target === "quantity" ? setQuantity : setPrice)(value);
    setReplace(false);
    setError("");
  }
  function press(key) {
    const value = field === "quantity" ? quantity : price;
    (field === "quantity" ? setQuantity : setPrice)(quoteKeypadInput(value, key, field, replace));
    setReplace(false);
    setError("");
  }
  function addLine() {
    if (!pending) { setError("Informe uma quantidade inteira positiva e um valor unitário válido."); return; }
    if (quoteTotal([...lines,pending]) === null) { setError("O valor da simulação excede o limite permitido."); return; }
    const id = ++nextId.current;
    setLines(previous => [...previous,{ ...pending, id }]);
    setQuantity("1");
    setPrice("");
    setProduct(null);
    setField("price");
    setReplace(false);
    setError("");
  }
  function clearAll() {
    if (window.confirm("Limpar todos os itens e valores desta simulação?")) {
      setLines([]);
      setQuantity("1");
      setPrice("");
      setProduct(null);
      setField("price");
      setReplace(false);
      setSearchOpen(false);
      setQuery("");
      setError("");
    }
  }
  const fieldClass = name => "w-full min-h-12 rounded-xl border px-3 text-lg font-semibold tabular-nums " +
    (field === name ? "border-cyan-600 ring-2 ring-cyan-500/20" : "border-slate-400/40");
  return <dialog ref={dialog} aria-labelledby="seller-quote-title"
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => { if (event.target === event.currentTarget) requestClose(); }}
    className="m-auto max-h-[92dvh] w-[min(54rem,calc(100vw-1.25rem))] max-w-none overflow-y-auto rounded-2xl border border-slate-400/40 bg-surface p-0 text-slate-900 shadow-2xl backdrop:bg-black/55 dark:text-slate-100">
    <div className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="seller-quote-title" className="text-lg font-semibold">Simular venda</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Somente cálculo · não registra venda, estoque ou caixa.</p>
        </div>
        <div className="flex items-center gap-2">
          {onSwitch && <button type="button" onClick={onSwitch} className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-400/40 px-3 text-sm font-semibold"><Calculator size={17}/> Calculadora comum</button>}
          <button type="button" onClick={requestClose} aria-label="Fechar simulação" className="grid size-10 place-items-center rounded-lg border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300"><X size={19}/></button>
        </div>
      </div>
      {confirming ? <div role="alert" className="space-y-4">
        <p>Deseja fechar e descartar os valores desta simulação?</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button autoFocus type="button" onClick={() => setConfirming(false)} className="min-h-11 rounded-lg border border-slate-400/40 px-4">Continuar</button>
          <button type="button" onClick={onClose} className="min-h-11 rounded-lg bg-red-600 px-4 text-white">Descartar e fechar</button>
        </div>
      </div> : <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <div className="space-y-2">
            <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-400/40 px-3 text-left font-semibold"
              aria-expanded={searchOpen} onClick={() => setSearchOpen(open => !open)}>
              <Search size={17}/> {product?.name || "Consultar produto (opcional)"}
            </button>
            {product && <button type="button" onClick={clearProduct} className="text-xs underline">Usar valor avulso</button>}
            {searchOpen && <div className="space-y-2 rounded-xl border border-slate-400/30 p-2">
              <input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Nome, código ou categoria"
                aria-label="Pesquisar produto da simulação" className="min-h-11 w-full rounded-lg border border-slate-400/40 px-3"/>
              <div className="max-h-44 overflow-y-auto">
                {results.map(item => <button type="button" key={item.id} onClick={() => chooseProduct(item)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-slate-400/20 p-2 text-left text-sm">
                  <span className="min-w-0 break-words">{item.name}{item.variant ? " · " + item.variant : ""}</span><strong className="shrink-0">{format(item.price)}</strong>
                </button>)}
                {!results.length && <p className="p-2 text-sm text-slate-500">Nenhum produto encontrado. Você pode digitar o valor.</p>}
              </div>
            </div>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-sm font-semibold">Quantidade
              <input inputMode="numeric" value={quantity} onChange={event => input(event.target.value,"quantity")}
                onFocus={event => { setField("quantity"); setReplace(true); event.target.select(); }} className={fieldClass("quantity")}/>
            </label>
            <label className="space-y-1 text-sm font-semibold">Valor unitário
              <input inputMode="decimal" placeholder="0,00" value={price} onChange={event => input(event.target.value,"price")}
                onFocus={event => { setField("price"); setReplace(true); event.target.select(); }} className={fieldClass("price")}/>
            </label>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Teclado: {field === "quantity" ? "quantidade" : "valor unitário"}</p>
          <div className="grid grid-cols-3 gap-2">
            {keys.map(key => <button key={key} type="button" disabled={key === "," && field === "quantity"} onClick={() => press(key)}
              aria-label={key === "backspace" ? "Apagar último dígito" : key === "," ? "Vírgula decimal" : key}
              className="grid min-h-12 place-items-center rounded-xl border border-slate-400/30 bg-slate-500/10 text-xl font-semibold disabled:opacity-40">
              {key === "backspace" ? <Delete size={19}/> : key}
            </button>)}
            <button type="button" onClick={() => press("clear")} className="min-h-12 rounded-xl border border-slate-400/40 text-sm font-semibold">Limpar campo</button>
            <button type="button" onClick={addLine} className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 font-semibold text-white">
              <Plus size={19}/> Adicionar item
            </button>
          </div>
          {pending && <p className="rounded-lg bg-slate-500/10 p-2 text-right text-sm">Subtotal do item: <strong>{format(pending.totalCents)}</strong></p>}
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        </div>
        <div className="flex min-w-0 flex-col rounded-xl border border-slate-400/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">Comanda simulada ({lines.length})</h3>
            {lines.length > 0 && <button type="button" onClick={clearAll} aria-label="Limpar toda a comanda" className="grid size-10 place-items-center rounded-lg border border-red-500/30 text-red-600 dark:text-red-300"><Trash2 size={17}/></button>}
          </div>
          <div className="my-2 min-h-20 flex-1 divide-y divide-slate-400/25 overflow-y-auto md:max-h-[24rem]">
            {!lines.length && <p className="py-3 text-sm text-slate-500">Adicione produtos ou valores avulsos.</p>}
            {lines.map(line => <div key={line.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{line.name || "Item avulso"}</p>
                <p className="text-sm tabular-nums">{line.quantity} × {format(line.unitCents)} = <strong>{format(line.totalCents)}</strong></p>
              </div>
              <button type="button" aria-label={"Remover " + (line.name || "item avulso")} onClick={() => setLines(previous => previous.filter(item => item.id !== line.id))}
                className="grid size-10 shrink-0 place-items-center rounded-lg border border-red-500/30 text-red-600 dark:text-red-300"><X size={17}/></button>
            </div>)}
          </div>
          <div className="rounded-xl bg-teal-700 p-3 text-white">
            <p className="text-sm font-medium">Total simulado</p>
            <output aria-live="polite" className="block break-words text-right text-2xl font-bold tabular-nums">{format(total)}</output>
          </div>
        </div>
      </div>}
    </div>
  </dialog>;
}
