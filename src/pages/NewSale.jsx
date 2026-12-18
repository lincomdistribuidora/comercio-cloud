import { anonymousCardAllowed, paymentChoices, productUnitPrice } from "../../functions/src/domain/paymentPrices.js";
import { formatDateTime } from "../domain/dateTime";
import { readSaleDraft } from "../domain/saleDraft";
import { Autocomplete } from "../components/Autocomplete";
import { ProductIcon } from "../components/ProductPicker";
import { SaleProductCatalog } from "../components/SaleProductCatalog";
import { salePriceSummary } from "../../functions/src/domain/paymentPrices.js";
import { Minus, Plus, Trash2 } from "lucide-react";
import { ProductImage } from "../components/ProductImage";
import { VoiceDictation } from "../components/VoiceDictation";
import { matchProductVoice } from "../domain/productVoice";
import { OrbitAIStatus } from "../components/OrbitAIStatus";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { cents, can } from "../domain/policy";
import { customerSummary } from "../domain/customerAccount";
import { money } from "./shared";
function CompactVoiceSection({ children }) {
  return <details className="rounded-xl border border-slate-400/30 p-3">
    <summary className="cursor-pointer text-sm font-semibold">Órbit por voz</summary>
    <div className="mt-3">{children}</div>
  </details>;
}
function PlainSaleSection({ children }) {
  return <section className="space-y-4">{children}</section>;
}
/** Rascunho por usuário/loja. Nenhuma etapa grava estoque ou caixa antes da confirmação. */
export function NewSale({
  data: d,
  member,
  run,
  busy,
  saleContext,
  sellerMode = false,
  onSaleStepChange,
  sellerVoiceOpen = false,
  setSellerVoiceOpen,

  draftKey,
  tenantId,
  onBack,
  onSaved,
  onOpenServices,
  onOpenSettings,
  onOpenProducts,
}) {
  const products = Array.isArray(d?.products) ? d.products : [];
  const customers = Array.isArray(d?.customers) ? d.customers : [];
  const settings = d?.settings || {};
  const modules = new Set(Array.isArray(settings.enabledModules) ? settings.enabledModules : []);
  const availableProducts = modules.has("products") ? products.filter((item) => !item.archived) : [];
  const servicesEnabled = modules.has("services");
  const services = servicesEnabled && Array.isArray(settings.barbershop?.services)
    ? settings.barbershop.services.filter((item) => item.active !== false)
    : [];
  const priceChoices = paymentChoices(availableProducts, settings);
  const methodLabel = id => priceChoices.find(row => row.id === id)?.label || id;
  const defaultMethod = priceChoices.find(row => row.id === "pix")?.id || priceChoices[0]?.id || "";
  const pricedServices = services.filter((item) => Number.isSafeInteger(item.priceCents) && item.priceCents > 0);
  const isBarbershop = Array.isArray(settings.sectors) && settings.sectors.includes("barbershop");
  const { t } = useTranslation(),
    u = (k) => t("salesUX." + k),
    f = (k) => t("saleFlow." + k),
    m = (n) => money(n, settings.currency || "BRL");
  const [draft, setDraft] = useState(() => {
    try {
      return (
        readSaleDraft(globalThis.sessionStorage, draftKey) || {
          items: [],
          priceMethod: sellerMode ? "" : defaultMethod,
          payments: [],
          customerId: saleContext?.customerId || "",
          requestId: crypto.randomUUID(),
        }
      );
    } catch {
      return {
        items: [],
        priceMethod: sellerMode ? "" : defaultMethod,
        payments: [],
        customerId: saleContext?.customerId || "",
        requestId: crypto.randomUUID(),
      };
    }
  });
  const [customerPending, setCustomerPending] = useState(false);
  const [step, setStep] = useState(0),
    [productId, setProduct] = useState(""),
    [serviceId, setService] = useState(""),
    [itemType, setItemType] = useState(() => availableProducts.length ? "product" : "service"),
    [quantity, setQuantity] = useState(1),
    [focusRequest, setFocusRequest] = useState(null),
    [method, setMethod] = useState(draft.priceMethod || defaultMethod),
    [amount, setAmount] = useState(""),
    [error, setError] = useState(""),
    [accepted, setAccepted] = useState(false),
    [discard, setDiscard] = useState(false),
    [voiceText, setVoiceText] = useState("");
  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(""), 3000);
    return () => clearTimeout(timer);
  }, [error]);
  useEffect(() => { if (sellerMode) onSaleStepChange?.(step); }, [sellerMode, step, onSaleStepChange]);
  const completed = useRef(false),
    submitting = useRef(false);
  useEffect(() => {
    if (!completed.current) {
      if (draft.items.length || draft.payments.length || draft.customerId)
        globalThis.sessionStorage?.setItem(
          draftKey,
          JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
        );
      else globalThis.sessionStorage?.removeItem(draftKey);
    }
  }, [draft, draftKey]);
  const items = draft.items.map((i) => {
    const product = i.productId ? products.find((item) => item.id === i.productId) : null;
    const service = i.serviceId ? services.find((item) => item.id === i.serviceId) : null;
    const units = service ? i.quantity : i.quantity * (i.pack === "package" ? product?.packSize || 0 : 1);
    const unitPrice = service ? Number(service.priceCents) || 0 : productUnitPrice(product, draft.priceMethod || "");
    return {
      ...i,
      product: service?.name || [product?.name, product?.variant].filter(Boolean).join(" • ") || u("missingProduct"),
      units, unitPrice,
      originalUnitPrice: Number(product?.price) || unitPrice,
      discounted: product ? salePriceSummary(product, draft.priceMethod || "").discounted : false,
      total: units * unitPrice,
    };
  });
  const total = items.reduce((n, i) => n + i.total, 0),
    paid = draft.payments.reduce((n, p) => n + p.amount, 0),
    account = customerSummary({ ...d, sales: Array.isArray(d?.sales) ? d.sales : [], customerLedger: Array.isArray(d?.customerLedger) ? d.customerLedger : [] }, draft.customerId),
    projected = account.balance + paid - total;
  const service = pricedServices.find((item) => item.id === serviceId),
    customer = customers.find((c) => c.id === draft.customerId),
    allowNegativeStock = settings.allowNegativeStock === true,
    stockImpact = [...new Set(items.filter((item) => item.productId).map((item) => item.productId))]
      .map((id) => {
        const product = products.find((item) => item.id === id);
        const sold = items
          .filter((item) => item.productId === id)
          .reduce((sum, item) => sum + item.units, 0);
        return product ? { ...product, remaining: product.stock - sold } : null;
      })
      .filter((product) => product && product.remaining < 0);
  function go(n) {
    setError("");
    setAccepted(false);
    if (sellerMode && n === 1 && !draft.payments.length) {
      setDraft(current => ({ ...current, priceMethod:method }));
    }
    setStep(n);
    window.scrollTo({ top: 0 });
  }
  const timestamp = () => new Date().toISOString();
  function addService(e) {
    e.preventDefault();
    const q = Number(quantity);
    if (!service || !Number.isSafeInteger(q) || q < 1) { setError("Confira o serviço e a quantidade."); return; }
    setDraft({ ...draft, items:[...draft.items, { key:crypto.randomUUID(), serviceId, quantity:q, pack:"unit", addedAt:timestamp(), editedAt:timestamp() }] });
    setService(""); setQuantity(1); setError("");
  }
  function adjustProduct(id, delta) {
    const product = availableProducts.find(p => p.id === id);
    if (!product) return;
    const lines = items.filter(i => i.productId === id);
    const count = lines.reduce((n,i) => n + i.units,0) + delta;
    if (count < 0 || !Number.isSafeInteger(count) || count > 1000000 || (delta > 0 && !allowNegativeStock && count > product.stock)) {
      setError(u("stockError")); return;
    }
    const remaining = draft.items.filter(i => i.productId !== id);
    if (count) remaining.push({ key:lines[0]?.key || crypto.randomUUID(), productId:id, quantity:count, pack:"unit", addedAt:lines[0]?.addedAt || timestamp(), editedAt:timestamp() });
    setDraft({ ...draft, items:remaining }); setProduct(id); setError("");
  }
  function adjustLine(key, delta) {
    const line = draft.items.find(i => i.key === key);
    if (!line) return;
    if (line.productId) {
      const product = availableProducts.find(p => p.id === line.productId);
      const units = line.quantity * (line.pack === "package" ? product?.packSize || 1 : 1);
      adjustProduct(line.productId, delta < 0 ? -units / line.quantity : units / line.quantity);
      return;
    }
    const quantity = line.quantity + delta;
    setDraft({ ...draft, items:quantity <= 0 ? draft.items.filter(i => i.key !== key) : draft.items.map(i => i.key === key ? { ...i, quantity, editedAt:timestamp() } : i) });
  }
  function focusProduct(id) {
    if (!id) return;
    setItemType("product"); setProduct(id); setFocusRequest({ id, token:crypto.randomUUID() });
    document.getElementById("sale-product-catalog")?.scrollIntoView({ block:"nearest", behavior:"smooth" });
  }
  function applyVoiceCommand() {
    const phrase = voiceText.trim();
    if (!phrase) return;
    const product = matchProductVoice(phrase, availableProducts);
    const quantityMatch = phrase.match(/\b(?:vender|adicionar|quero|quantidade)\s+(\d+)\b|^\s*(\d+)\s+(?:unidades?|garrafas?|latas?)\b/i);
    const count = quantityMatch ? Math.max(1, Number(quantityMatch[1] || quantityMatch[2])) : 1;
    const customer = customers.find((item) => {
      const label = String(item.name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const normalizedPhrase = phrase.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      return label.length > 2 && normalizedPhrase.includes(label);
    });
    const paymentMatch = phrase.match(/(?:r\$\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*reais?)/i);
    const hasPayment = /\b(paguei|recebi|pagamento|pix|dinheiro|cart[aã]o)\b/i.test(phrase) && paymentMatch;
    if (!product && !customer && !hasPayment) {
      setError("Não identifiquei produto, cliente ou pagamento. Revise a fala e selecione os dados manualmente.");
      return;
    }
    const next = { ...draft };
    if (customer) next.customerId = customer.id;
    if (product) next.items = [...draft.items, { key: crypto.randomUUID(), productId: product.id, quantity: count, pack: "unit", addedAt:timestamp(), editedAt:timestamp() }];
    if (hasPayment) {
      const methodName = /pix/i.test(phrase) ? "pix" : /cr[eé]dito/i.test(phrase) ? "credit_card" : /d[eé]bito/i.test(phrase) ? "debit_card" : /dinheiro/i.test(phrase) ? "cash" : method;
      next.payments = [...draft.payments, { key: crypto.randomUUID(), method: methodName, amount: cents(paymentMatch[1] || paymentMatch[2]) }];
    }
    setDraft(next);
    setVoiceText("");
    setError("Comando incluído no rascunho. Confira produto, cliente, quantidade e pagamento antes de confirmar a venda.");
  }
  function addPayment(e) {
    e.preventDefault();
    const n = cents(amount);
    if (n <= 0) return;
    setDraft({
      ...draft,
      payments: [
        ...draft.payments,
        { key: crypto.randomUUID(), method, amount: n },
      ],
    });
    setAmount("");
    setError("");
  }
  function review() {
    if (amount) {
      setError(u("unaddedPayment"));
      return;
    }
    if (!anonymousCardAllowed(settings, draft.customerId, draft.payments)) {
      setError("Selecione um cliente para receber em débito ou crédito, ou solicite a liberação ao administrador.");
      return;
    }
    if (customerPending) { setError("Conclua a seleção do cliente."); return; }
    if (!draft.customerId && paid !== total) {
      setError(u("walkInExact"));
      return;
    }
    if (draft.customerId && !customer) {
      setError(u("missingCustomer"));
      return;
    }
    go(2);
  }
  async function confirm(e) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    try {
      if (
        await run("sale", {
          ...draft,
          payments: draft.payments.map(payment => {
            const choice = priceChoices.find(row => row.id === payment.method);
            return { ...payment, ...(choice?.id.startsWith("custom-") ? { label:choice.label } : {}) };
          }),
          items: draft.items.map(({ productId, serviceId, quantity, pack, addedAt, editedAt }) => ({
            addedAt, editedAt,
            ...(productId ? { productId } : {}),
            ...(serviceId ? { serviceId } : {}),
            quantity,
            pack: pack || "unit",
          })),
        })
      ) {
        completed.current = true;
        globalThis.sessionStorage?.removeItem(draftKey);
        onSaved();
      }
    } finally {
      submitting.current = false;
    }
  }
  usePanelBack(
    () => {
      if (discard) setDiscard(false);
      else if (step > 0) go(step - 1);
      else onBack();
    },
    !sellerMode || step > 0 || discard,
    20,
  );
  if (!can(member, "sales.create")) return <Card>{t("denied")}</Card>;
  if (discard)
    return (
      <Card title={u("discardTitle")}>
        <p className="mb-5 text-sm">{u("discardHint")}</p>
        <div className="flex flex-wrap gap-3">
          <Button secondary onClick={() => setDiscard(false)}>
            {u("keepEditing")}
          </Button>
          <Button
            onClick={() => {
              completed.current = true;
              globalThis.sessionStorage?.removeItem(draftKey);
              onBack();
            }}
          >
            {u("discard")}
          </Button>
        </div>
      </Card>
    );
  const SaleContainer = sellerMode && step === 0 ? PlainSaleSection : Card;
  const ManualContainer = sellerMode ? PlainSaleSection : Card;
  const VoiceContainer = sellerMode ? CompactVoiceSection : Card;
  const totals = <div className="grid gap-2 sm:grid-cols-3" aria-live="polite">
        {[["Total",total,"border-cyan-500 bg-cyan-500/10"],["Total pago",paid,"border-emerald-500 bg-emerald-500/10"],
          ["Restante",Math.max(0,total-paid),total > paid ? "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300" : "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"]].map(([label,value,style]) =>
          <div key={label} className={"rounded-xl border-2 p-3 " + style}><p className="text-xs font-semibold uppercase">{label}</p><p className="text-xl font-bold">{m(value)}</p></div>)}
      </div>;
  return (
    <div className="space-y-5">
      {sellerMode && sellerVoiceOpen && <section role="dialog" aria-label="Órbit por voz" className="fixed right-3 top-20 z-40 max-h-[75vh] w-[min(32rem,calc(100vw-1.5rem))] space-y-3 overflow-y-auto rounded-2xl border border-cyan-500/40 bg-surface p-4 shadow-xl">
        <div className="flex items-center justify-between"><b>Órbit por voz</b><Button type="button" secondary onClick={() => setSellerVoiceOpen(false)}>Fechar</Button></div>
        <VoiceDictation contextLabel="vendas" member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true} label="Ativar Órbit" activeLabel="Parar Órbit" onTranscript={setVoiceText} />
        {voiceText && <div className="space-y-2"><Field label="Comando reconhecido" value={voiceText} onChange={e => setVoiceText(e.target.value)} /><Button type="button" onClick={applyVoiceCommand}>Aplicar ao rascunho</Button></div>}
      </section>}
      {!sellerMode && <OrbitAIStatus />}
      {!sellerMode && <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{u("new")}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
            {u("draftSafe")}
          </p>
        </div>
        <Button secondary disabled={busy} onClick={onBack}>
          {u("saveExit")}
        </Button>
      </div>
      <ol aria-label={u("steps")} className="flex flex-wrap gap-3 text-sm">
        {["products", "payment", "review"].map((k, i) => (
          <li
            key={k}
            aria-current={step === i ? "step" : undefined}
            className={`rounded-full px-4 py-2 ${step === i ? "bg-[#147d64] text-white" : "bg-surface text-slate-500 dark:text-slate-300"}`}
          >
            {i + 1}. {u(k)}
          </li>
        ))}
      </ol>
      </>}
      {!sellerMode && totals}
      {error && <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
        <div role="alert" className="pointer-events-auto flex max-w-lg items-start gap-4 rounded-xl border border-red-500 bg-red-950 p-4 text-sm text-red-100 shadow-xl">
          <span>{error}</span>
          <button type="button" aria-label="Fechar aviso" className="shrink-0 rounded px-2 font-bold hover:bg-red-800" onClick={() => setError("")}>×</button>
        </div>
      </div>}
      {!sellerMode && step === 0 && availableProducts.length > 0 && <Field label="Tabela de preço da venda">
        <select value={draft.priceMethod || ""} disabled={draft.payments.length > 0}
          onChange={e => { setDraft({ ...draft, priceMethod:e.target.value }); if (e.target.value) setMethod(e.target.value); }}>
          <option value="">Preço padrão</option>
          {priceChoices.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
        {!sellerMode && <span className="text-xs">Escolha antes de adicionar itens. A primeira forma de pagamento também pode atualizar a tabela. Formas sem preço específico usam o preço padrão.</span>}
      </Field>}
      <SaleContainer title={u(["products", "payment", "review"][step])}>
        {step === 0 && (
          <>
            {!sellerMode && <Field label={t("customer")}>
              <Autocomplete
                value={draft.customerId}
                onPendingChange={setCustomerPending}
                onChange={(id) => setDraft({ ...draft, customerId: id })}
                options={[
                  { value: "", label: t("sales.walkIn") },
                  ...customers
                    .filter((c) => !c.archived)
                    .map((c) => ({
                      value: c.id,
                      label: c.name,
                      searchText: [c.email, c.phone].join(" "),
                    })),
                ]}
              />
            </Field>}
            {availableProducts.length > 0 && pricedServices.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                <Button type="button" secondary={itemType !== "product"} onClick={() => setItemType("product")}>Produto</Button>
                <Button type="button" secondary={itemType !== "service"} onClick={() => setItemType("service")}>Serviço</Button>
              </div>
            )}
            {(availableProducts.length > 0 || pricedServices.length > 0) && (
              <>
              {!sellerMode && <VoiceContainer title="Fale com o Órbit" collapsible description="Dite os itens e confira as informações antes de confirmar a venda.">
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  <VoiceDictation floating contextLabel="vendas" member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true} label="Ativar Órbit" activeLabel="Parar Orbit" onTranscript={setVoiceText} />
                  {!sellerMode && <p className="mt-2 text-xs text-slate-500">Fale o produto, a quantidade, o cliente e/ou o pagamento. O Orbit só preenche este rascunho; confira e confirme a venda manualmente.</p>}
                  {voiceText && <div className="mt-3 flex flex-wrap items-end gap-3"><Field label="Comando reconhecido" value={voiceText} onChange={(e) => setVoiceText(e.target.value)} /><Button type="button" secondary onClick={applyVoiceCommand}>Aplicar ao rascunho</Button></div>}
                </div>
              </VoiceContainer>}
              <ManualContainer title="Lançamento manual" collapsible defaultOpen description="Selecione produtos e ajuste as quantidades diretamente nos cards.">
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-7" id="sale-product-catalog">
                    {itemType === "product" && <SaleProductCatalog key={focusRequest?.token || "catalog"} products={availableProducts} settings={settings} tenantId={tenantId}
                      selectedId={productId} focusRequest={focusRequest} items={items} priceMethod={draft.priceMethod}
                      onSelect={setProduct} onAdjust={adjustProduct} />}
                    {itemType === "service" && pricedServices.length > 0 && <form onSubmit={addService} className="space-y-3">
                      <Field label="Serviço"><select required value={serviceId} onChange={e => setService(e.target.value)}>
                        <option value="">Selecione um serviço</option>{pricedServices.map(item => <option key={item.id} value={item.id}>{item.name} · {m(item.priceCents)}</option>)}
                      </select></Field>
                      <Field label={t("quantity")} type="number" min="1" step="1" required value={quantity} onChange={e => setQuantity(e.target.value)} />
                      <Button>{f("addItem")}</Button>
                    </form>}
                  </div>
                  <aside className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 lg:col-span-5 lg:sticky lg:top-4 lg:self-start">
                    <h3 className="font-semibold">Itens da venda ({items.length})</h3>
                    {items.map(item => {
                      const product = products.find(p => p.id === item.productId);
                      const selected = product && product.id === productId;
                      return <article key={item.key} className={"space-y-2 rounded-xl border-2 p-3 " + (selected ? "border-emerald-500" : "border-slate-300 dark:border-slate-700")}>
                        <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => focusProduct(item.productId)} disabled={!product}>
                          {product && (product.imageId ? <ProductImage tenantId={tenantId} product={product} fallback={<ProductIcon product={product} settings={settings} />} /> : <ProductIcon product={product} settings={settings} />)}
                          <b>{item.product}</b>
                        </button>
                        <p className="text-xs text-slate-500 dark:text-slate-300">Adicionado {item.addedAt ? formatDateTime(item.addedAt) : "—"} · Editado {item.editedAt ? formatDateTime(item.editedAt) : "—"}</p>
                        <p className="text-sm">Quantidade <b>{item.quantity}</b> · Subtotal <b>{m(item.total)}</b></p>
                        {item.discounted && <p className="text-xs"><span className="line-through">Original {m(item.originalUnitPrice * item.units)}</span> · Desconto {m(item.originalUnitPrice * item.units - item.total)}</p>}
                        <div className="flex gap-2">
                          <Button type="button" secondary aria-label="Subtrair quantidade" onClick={() => adjustLine(item.key, -1)}><Minus size={16} /></Button>
                          <Button type="button" secondary aria-label="Adicionar quantidade" onClick={() => adjustLine(item.key, 1)}><Plus size={16} /></Button>
                          <Button type="button" secondary aria-label="Remover item" onClick={() => setDraft({ ...draft, items:draft.items.filter(i => i.key !== item.key) })}><Trash2 size={16} /></Button>
                        </div>
                      </article>;
                    })}
                    {!items.length && <p className="rounded-lg border border-dashed p-4 text-sm">Use + no produto para adicioná-lo.</p>}
                    <p className="border-t pt-3 text-lg font-semibold">{u("saleTotal")}: {m(total)}</p>
                  </aside>
                </div>
              </ManualContainer>
              </>
            )}
          </>
        )}
        {isBarbershop && servicesEnabled && pricedServices.length === 0 && member?.role === "owner" && (
          <div className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            <p className="font-semibold">Cadastre e salve os serviços e valores antes de lançar a venda.</p>
            <Button type="button" secondary className="mt-3" onClick={onOpenServices}>Configurar serviços</Button>
          </div>
        )}
        {isBarbershop && !servicesEnabled && availableProducts.length === 0 && member?.role === "owner" && (
          <div className="my-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
            <p>Ative o módulo de serviços ou produtos para lançar uma venda.</p>
            <Button type="button" secondary className="mt-3" onClick={onOpenSettings}>Abrir configurações</Button>
          </div>
        )}
        {itemType === "product" && !availableProducts.length && pricedServices.length > 0 && (
          <div className="my-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
            <p>Nenhum produto cadastrado. Você pode lançar a venda de um serviço.</p>
            <Button type="button" secondary className="mt-3" onClick={() => setItemType("service")}>Adicionar serviço</Button>
          </div>
        )}
        {sellerMode && step === 0 && !availableProducts.length && !pricedServices.length && (
          <p className="text-sm text-slate-500 dark:text-slate-300">Nenhum item disponível para venda. Veja as orientações no botão de informação.</p>
        )}
        {!sellerMode && !isBarbershop && !availableProducts.length && !pricedServices.length && (
          <div className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
            <p className="font-semibold">{sellerMode ? "Nenhum produto disponível para venda." : "Cadastre ao menos um produto antes de lançar uma venda."}</p>
            <p className="mt-1">{sellerMode ? "Consulte o administrador da empresa." : "Depois de salvar o produto, volte para Vendas e inicie a operação."}</p>
            {member.role !== "seller" && can(member, "products.write") && <Button type="button" secondary className="mt-3" onClick={onOpenProducts}>Cadastrar produto</Button>}
          </div>
        )}
        {step === 1 && (
          <>
            {sellerMode && <>
              <Field label="Tabela de preço da venda">
                <select value={draft.priceMethod || ""} disabled={draft.payments.length > 0}
                  onChange={e => { setDraft({ ...draft, priceMethod:e.target.value }); setMethod(e.target.value || defaultMethod); }}>
                  <option value="">Preço padrão</option>
                  {priceChoices.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
                </select>
              </Field>
              <Field label={t("customer")}>
                <Autocomplete value={draft.customerId} onPendingChange={setCustomerPending}
                  onChange={id => setDraft({ ...draft, customerId:id })}
                  options={[{ value:"", label:t("sales.walkIn") }, ...customers.filter(c => !c.archived).map(c => ({ value:c.id, label:c.name, searchText:[c.email,c.phone].join(" ") }))]} />
              </Field>
            </>}
            <p className="mb-5 text-sm">
              {customer?.name || t("sales.walkIn")} • {u("saleTotal")}:{" "}
              <b>{m(total)}</b>
            </p>
            <form onSubmit={addPayment} className="grid gap-4 sm:grid-cols-3">
              <Field label={t("sales.payment")}>
                <select
                  value={method}
                  onChange={(e) => {
                    const next = e.target.value;
                    setMethod(next);
                    if (!draft.payments.length) {
                      setDraft({ ...draft, priceMethod:next });
                      setAmount("");
                    }
                  }}
                >
                  {priceChoices.map(({ id:m }) => (
                    <option key={m} value={m}>
                      {methodLabel(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={f("paymentAmount")}
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Button>{f("addPayment")}</Button>
            </form>
            {paid < total && (
              <button
                type="button"
                className="my-3 text-sm font-medium text-brand underline"
                onClick={() => setAmount(((total - paid) / 100).toFixed(2))}
              >
                {u("fillRemaining")} {m(total - paid)}
              </button>
            )}
            <ul className="my-5 divide-y divide-slate-200 dark:divide-slate-700">
              {draft.payments.map((p) => (
                <li
                  key={p.key}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span>
                    {methodLabel(p.method)} • <b>{m(p.amount)}</b>
                  </span>
                  <Button
                    secondary
                    onClick={() =>
                      setDraft({
                        ...draft,
                        payments: draft.payments.filter((x) => x.key !== p.key),
                      })
                    }
                  >
                    {f("remove")}
                  </Button>
                </li>
              ))}
            </ul>
            <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
              <p>
                {u("received")}: <b>{m(paid)}</b>
              </p>
              <p>
                {u("remaining")}: <b>{m(Math.max(0, total - paid))}</b>
              </p>
              {customer ? (
                <p>{u("payLaterHint")}</p>
              ) : (
                <p>{u("walkInExact")}</p>
              )}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <p className="mb-5 text-lg font-semibold">
              {customer?.name || t("sales.walkIn")}
            </p>
            <Table
              headers={[t("product"), f("units"), t("total")]}
              empty={!items.length}
            >
              {items.map((i) => (
                <tr key={i.key}>
                  <Cell>{i.product}</Cell>
                  <Cell>{i.units}<p className="text-xs">Adicionado {i.addedAt ? formatDateTime(i.addedAt) : "—"} · Editado {i.editedAt ? formatDateTime(i.editedAt) : "—"}</p></Cell>
                  <Cell>{m(i.total)}</Cell>
                </tr>
              ))}
            </Table>
            <div className="my-5 space-y-2">
              <p className="text-xl">
                {u("saleTotal")}: <b>{m(total)}</b>
              </p>
              <p>
                {u("received")}: <b>{m(paid)}</b>
              </p>
              {draft.payments.map((p) => (
                <p key={p.key} className="text-sm">
                  {methodLabel(p.method)} • {m(p.amount)}
                </p>
              ))}
            </div>
            {customer && (
              <div className="my-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                <p>
                  {f("currentBalance")}: <b>{m(account.balance)}</b>
                </p>
                <p className="mt-2">
                  {projected < 0 ? u("customerWillOwe") : u("customerCredit")}:{" "}
                  <b>{m(Math.abs(projected))}</b>
                </p>
              </div>
            )}
            {allowNegativeStock && stockImpact.length > 0 && (
              <div role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                <p className="font-semibold">Atenção: esta venda deixará o estoque negativo.</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {stockImpact.map((product) => (
                    <li key={product.id}>
                      {product.name}: saldo atual {product.stock}; após a venda {product.remaining}.
                    </li>
                  ))}
                </ul>
                <p className="mt-2">Confirme se a divergência de estoque é conhecida e se a operação deve continuar. A movimentação será registrada para conferência.</p>
              </div>
            )}
            <p className="mb-4 text-sm">
              {t("sales.policy." + settings.salePolicy)}
            </p>
            <form id="confirm-sale" onSubmit={confirm}>
              <label className="flex items-start gap-3 text-sm">
                <input
                  className="mt-0.5 h-4 w-4 shrink-0 rounded p-0"
                  type="checkbox"
                  required
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                />
                {u("confirmReview")}
              </label>
            </form>
          </>
        )}
        {sellerMode && step === 0 && totals}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
          {!(sellerMode && step === 0) && <p className="font-semibold">
            {u("saleTotal")}: {m(total)}
          </p>}
          <div className="flex gap-3">
            {step > 0 && (
              <Button secondary disabled={busy} onClick={() => go(step - 1)}>
                {u("previous")}
              </Button>
            )}
            {step === 0 && (
              <Button
                disabled={!items.length || customerPending}
                onClick={() => {
                  if (serviceId) {
                    setError("Adicione o item selecionado antes de continuar.");
                    return;
                  }
                  go(1);
                }}
              >
                {u("nextPayment")}
              </Button>
            )}
            {step === 1 && <Button onClick={review}>{u("nextReview")}</Button>}
            {step === 2 && (
              <Button form="confirm-sale" disabled={busy || !accepted}>
                {u("finish")}
              </Button>
            )}
          </div>
        </div>
      </SaleContainer>
      <button
        type="button"
        disabled={busy}
        className="text-sm text-slate-500 underline dark:text-slate-300"
        onClick={() => setDiscard(true)}
      >
        {u("discard")}
      </button>
    </div>
  );
}
