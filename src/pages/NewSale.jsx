import { cashBusinessDate, cashRequired } from "../../functions/src/domain/cashPolicy.js";
import { allocateTender } from "../../functions/src/domain/cashRegister.js";
import { anonymousCardAllowed, paymentChoices, productUnitPrice } from "../../functions/src/domain/paymentPrices.js";
import { formatDateTime } from "../domain/dateTime";
import { readSaleDraft } from "../domain/saleDraft";
import { activeSaleItemType } from "../domain/saleCatalogDisplay.js";
import { updateCartProduct } from "../domain/saleCart";
import { Autocomplete } from "../components/Autocomplete";
import { ProductIcon } from "../components/ProductPicker";
import { SellerPosPanel } from "../components/SellerPosPanel";
import "../components/SellerPosLayout.css";
import { SaleProductCatalog } from "../components/SaleProductCatalog";
import { salePriceSummary } from "../../functions/src/domain/paymentPrices.js";
import { Minus, Plus, Trash2, Package, ShoppingBag, Wallet } from "lucide-react";
import { ProductImage } from "../components/ProductImage";
import { VoicePanel, VoicePanelClose } from "../components/VoicePanel";
import { VoiceDictation } from "../components/VoiceDictation";
import { matchProductVoice } from "../domain/productVoice";
import { OrbitAIStatus } from "../components/OrbitAIStatus";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card } from "../components/ui";
import { cents, can } from "../domain/policy";
import { money } from "./shared";
function CompactVoiceSection({ children }) {
  return <details className="rounded-xl border border-slate-400/30 p-3">
    <summary className="cursor-pointer text-sm font-semibold">Órbit por voz</summary>
    <div className="mt-3">{children}</div>
  </details>;
}
function PlainSaleSection({ children }) {
  return <section className="seller-pos-sale">{children}</section>;
}
function CatalogPanel({ sellerMode, simulation, children }) {
  return sellerMode ? <SellerPosPanel title="Produtos para venda" panelId="catalog" simulation={simulation}>{children}</SellerPosPanel> : children;
}
function SaleSummaryPanel({ sellerMode, simulation, title, panelId, children }) {
  if (sellerMode) return <SellerPosPanel title={title} panelId={panelId} simulation={simulation}>{children}</SellerPosPanel>;
  return <section className="space-y-3"><h3 className="font-semibold">{title}</h3>{children}</section>;
}
function MobileSaleNavigation({ items, payments }) {
  const { t } = useTranslation();
  function goTo(panelId) {
    const panel = document.querySelector('.seller-pos-screen [data-pos-card="' + panelId + '"]');
    if (!panel) return;
    window.dispatchEvent(new CustomEvent("orbita:open-pos-panel", {detail:panelId}));
    requestAnimationFrame(() => {
      panel.scrollIntoView({block:"start", behavior:"instant"});
      panel.querySelector(".seller-pos-panel-heading")?.focus({preventScroll:true});
    });
  }
  return <nav aria-label={t("mobilePos.navigation")} className="seller-pos-mobile-nav">
    {[["catalog", Package, t("mobilePos.products")], ["items", ShoppingBag, t("mobilePos.items", {count:items})], ["payments", Wallet, t("mobilePos.payments", {count:payments})]].map(([id, Icon, label]) =>
      <button key={id} type="button" onClick={() => goTo(id)} className="min-w-0 rounded-lg border border-slate-400/40 px-1 py-2 text-xs font-semibold"><Icon size={18} className="mx-auto mb-1" aria-hidden="true"/>{label}</button>)}
  </nav>;
}
function ClearSaleEntries({ kind, target, setTarget, onConfirm }) {
  const label = kind === "items" ? "itens da venda" : "pagamentos";
  return <div className="space-y-2">
    {target === kind ? <div role="alert" className="rounded-lg border border-rose-400/50 p-3 text-sm">
      <p>Excluir todos os {label} desta venda?</p>
      {kind === "items" && <p className="text-xs">Os pagamentos lançados serão mantidos para revisão.</p>}
      <div className="mt-2 flex gap-3">
        <button type="button" className="font-semibold text-rose-600 dark:text-rose-300" onClick={onConfirm}>Confirmar exclusão</button>
        <button type="button" onClick={() => setTarget("")}>Cancelar</button>
      </div>
    </div> : <button type="button" onClick={() => setTarget(kind)}
      className="flex items-center gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
      <Trash2 size={15}/> Excluir todos os {label}
    </button>}
  </div>;
}

/** Rascunho por usuário/loja. Nenhuma etapa grava estoque ou caixa antes da confirmação. */
export function NewSale({
  data: d,
  member,
  run,
  busy,
  saleContext,
  sellerMode = false,
  simulation = false,
  sellerToolbar,
  onSaleStepChange,
  onDraftActivity,
  sellerVoiceOpen = false,
  setSellerVoiceOpen,

  draftKey,
  tenantId,
  onBack,
  onSaved,
  onOpenServices,
  onOpenSettings,
  onOpenProducts,
  onRestored,
  onOpenCash,
}) {
  const products = Array.isArray(d?.products) ? d.products : [];
  const customers = (Array.isArray(d?.customers) ? d.customers : [])
    .filter(customer => !customer.archived && (member.role !== "seller" || customer.allowSellerSelection === true));
  const settings = d?.settings || {};
  const [businessDay, setBusinessDay] = useState(() => cashBusinessDate());
  const cashStatus = settings.cashRegisterStatus;
  const cashBlocked = cashRequired(settings) &&
    (!cashStatus?.open || cashStatus.today !== businessDay);
  useEffect(() => {
    const updateDay = () => setBusinessDay(cashBusinessDate());
    const timer = window.setInterval(updateDay, 30000);
    window.addEventListener("focus", updateDay);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", updateDay); };
  }, []);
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
      const saved = simulation ? null : readSaleDraft(globalThis.sessionStorage, draftKey);
      return (
        saved ? {...saved, priceMethod:saved.priceMethod || defaultMethod} : {
          items: [],
          priceMethod: defaultMethod,
          payments: [],
          customerId: member.role !== "seller" || customers.some(c => c.id === saleContext?.customerId) ? saleContext?.customerId || "" : "",
          requestId: crypto.randomUUID(),
        }
      );
    } catch {
      return {
        items: [],
        priceMethod: defaultMethod,
        payments: [],
        customerId: member.role !== "seller" || customers.some(c => c.id === saleContext?.customerId) ? saleContext?.customerId || "" : "",
        requestId: crypto.randomUUID(),
      };
    }
  });
  const [customerPending, setCustomerPending] = useState(false);
  const [clearTarget, setClearTarget] = useState("");
  function clearAll() {
    if (clearTarget === "items") setDraft(current => ({ ...current, items:[] }));
    if (clearTarget === "payments") setDraft(current => ({ ...current, payments:[] }));
    setClearTarget("");
  }
  const
    [productId, setProduct] = useState(""),
    [serviceId, setService] = useState(""),
    [preferredItemType, setItemType] = useState(() => availableProducts.length ? "product" : "service"),
    [quantity, setQuantity] = useState(1),
    [focusRequest, setFocusRequest] = useState(null),
    [method, setMethod] = useState(draft.selectedMethod || draft.priceMethod || defaultMethod),

    [error, setError] = useState(""),
    [saleFailure, setSaleFailure] = useState(false),
    [confirmOpen, setConfirmOpen] = useState(false),
    [changeDelivered, setChangeDelivered] = useState(false),
    [discard, setDiscard] = useState(false),
    [voiceText, setVoiceText] = useState("");
  const itemType = activeSaleItemType(preferredItemType, availableProducts.length, pricedServices.length);
  const amount = draft.pendingAmount || "";
  function setAmount(value) { setDraft(current => ({ ...current, pendingAmount:value })); }
  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(""), 3000);
    return () => clearTimeout(timer);
  }, [error]);
  useEffect(() => { if (sellerMode) onSaleStepChange?.(0); }, [sellerMode, onSaleStepChange]);
  useEffect(() => {
    if (sellerMode) onDraftActivity?.({ items:draft.items.length, payments:draft.payments.length });
  }, [sellerMode, onDraftActivity, draft.items.length, draft.payments.length]);
  const completed = useRef(false),
    submitting = useRef(false);
  useEffect(() => {
    if (!simulation && !completed.current) {
      if (draft.items.length || draft.payments.length || draft.customerId || draft.pendingAmount)
        globalThis.sessionStorage?.setItem(
          draftKey,
          JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
        );
      else globalThis.sessionStorage?.removeItem(draftKey);
    }
  }, [draft, draftKey, simulation]);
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
  const total = items.reduce((n, i) => n + i.total, 0);
  const paid = draft.payments.reduce((n, p) => n + p.amount, 0);
  const remaining = total - paid;
  const change = draft.payments.reduce((n, p) => n + (p.change || 0), 0);
  const customer = customers.find(c => c.id === draft.customerId);
  useEffect(() => {
    if (member.role !== "seller" || !draft.customerId || customers.some(c => c.id === draft.customerId)) return undefined;
    const frame = requestAnimationFrame(() => {
      setDraft(current => ({...current, customerId:""}));
      setCustomerPending(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [member.role, draft.customerId, customers]);
  const allowNegativeStock = settings.allowNegativeStock === true;
  const service = pricedServices.find(item => item.id === serviceId);
  const stockImpact = [...new Set(items.filter(item => item.productId).map(item => item.productId))]
    .map(id => {
      const product = products.find(p => p.id === id);
      const quantity = items.filter(item => item.productId === id).reduce((n,item) => n + item.units, 0);
      return product ? {...product, remaining:product.stock - quantity} : null;
    }).filter(product => product && product.remaining < 0);
  function selectMethod(next) {
    setMethod(next); setAmount("");
    setDraft(current => ({ ...current, selectedMethod:next, ...(!current.payments.length ? { priceMethod:next } : {}) }));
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
    const editedAt = timestamp();
    setDraft(current => ({ ...current, items: updateCartProduct(current.items, id, count, editedAt, () => crypto.randomUUID()) })); setProduct(id); setError("");
  }
  function clearProduct(id) {
    setDraft(current => ({ ...current, items: updateCartProduct(current.items, id, 0, timestamp(), () => crypto.randomUUID()) }));
    setError("");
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
    if (!simulation) window.dispatchEvent(new CustomEvent("orbita:open-pos-panel", { detail:"catalog" }));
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
      if (!draft.payments.length) { next.priceMethod = methodName; setMethod(methodName); }
      next.payments = [...draft.payments, { key: crypto.randomUUID(), method: methodName, amount: cents(paymentMatch[1] || paymentMatch[2]), recordedAt:timestamp() }];
    }
    setDraft(next);
    setVoiceText("");
    setError("Comando incluído no rascunho. Confira produto, cliente, quantidade e pagamento antes de confirmar a venda.");
  }
  function addPayment(e) {
    e.preventDefault();
    const n = cents(amount);
    const allocation = method && allocateTender(method, n, remaining);
    if (!allocation) {
      setError("Informe um valor válido. Para cartão ou Pix, use até o saldo restante."); return;
    }
    setDraft(current => ({...current, payments:[...current.payments, {
      key:crypto.randomUUID(), method, amount:allocation.amount,
      ...(method === "cash" ? { tendered:n, change:allocation.change } : {}), recordedAt:timestamp()
    }]}));
    setAmount(""); setError("");
  }
  function review() {
    if (!items.length || remaining !== 0 || amount) {
      setError("Adicione os itens e quite o valor restante antes de finalizar."); return;
    }
    if (!anonymousCardAllowed(settings, draft.customerId, draft.payments)) {
      setError("Selecione um cliente para receber em débito ou crédito, ou solicite a liberação ao administrador."); return;
    }
    if (customerPending || (draft.customerId && !customer)) {
      setError("Conclua a seleção do cliente."); return;
    }
    if (stockImpact.length && !allowNegativeStock) {
      setError("A quantidade excede o estoque disponível."); return;
    }
    setError(""); setChangeDelivered(false); setConfirmOpen(true);
  }
  useEffect(() => {
    if (!confirmOpen) return undefined;
    const close = event => { if (event.key === "Escape" && !submitting.current) setConfirmOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [confirmOpen]);
  async function confirm(e) {
    e.preventDefault();
    if (submitting.current || (change > 0 && !changeDelivered) || !items.length || remaining !== 0 || customerPending ||
        !anonymousCardAllowed(settings, draft.customerId, draft.payments)) return;
    submitting.current = true;
    try {
      if (
        await run("sale", {
          ...draft,
          cashSessionId:cashStatus?.sessionId || "",
          cashPolicyVersion:cashStatus?.policyVersion ?? 0,
          payments: draft.payments.map(payment => {
            const choice = priceChoices.find(row => row.id === payment.method);
            return { ...payment, ...(payment.change > 0 ? { changeConfirmed:changeDelivered } : {}), ...(choice?.id.startsWith("custom-") ? { label:choice.label } : {}) };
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
        if (!simulation) globalThis.sessionStorage?.removeItem(draftKey);
        onSaved();
      } else {
        setConfirmOpen(false);
        setSaleFailure(true);
      }
    } finally {
      submitting.current = false;
    }
  }
  usePanelBack(
    () => {
      if (confirmOpen) setConfirmOpen(false);
      else if (discard) setDiscard(false);
      else onBack();
    },
    !sellerMode || discard || confirmOpen,
    20,
  );
  if (!can(member, "sales.create")) return <Card>{t("denied")}</Card>;
  if (cashBlocked) return <Card title="Caixa fechado">
    <div className="space-y-3">
      <p role="alert">O caixa está fechado para hoje. Entre em contato com o proprietário para abrir o caixa.</p>
      <div className="flex flex-wrap gap-2">
        {member.role === "owner" && onOpenCash && <Button type="button" onClick={onOpenCash}>Abrir página Caixa</Button>}
        <Button type="button" secondary onClick={() => onRestored?.()}>Atualizar situação do caixa</Button>
      </div>
    </div>
  </Card>;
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
              if (!simulation) globalThis.sessionStorage?.removeItem(draftKey);
              onBack();
            }}
          >
            {u("discard")}
          </Button>
        </div>
      </Card>
    );
  const SaleContainer = sellerMode ? PlainSaleSection : Card;
  const ManualContainer = sellerMode ? PlainSaleSection : Card;
  const VoiceContainer = sellerMode ? CompactVoiceSection : Card;
  const totals = <div className={sellerMode ? "seller-pos-totals grid grid-cols-3 gap-2" : "grid gap-2 sm:grid-cols-3"} aria-live="polite">
        {[["Total",total,"border-cyan-500 bg-cyan-500/10"],["Total pago",paid,"border-emerald-500 bg-emerald-500/10"],
          ["Restante",Math.max(0,total-paid),total > paid ? "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300" : "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"]].map(([label,value,style]) =>
          <div key={label} className={"rounded-xl border-2 p-3 " + style}><p className="text-xs font-semibold uppercase">{label}</p><p className="text-xl font-bold">{m(value)}</p></div>)}
      </div>;
  return (
    <div className={sellerMode ? "seller-pos-editor" + (simulation ? " seller-pos-embedded" : "") : "space-y-5"}>
      {saleFailure && <div role="alert" className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
        <p>A venda não foi confirmada. Confira a conexão e a situação atual do caixa antes de tentar novamente.</p>
        <Button type="button" secondary onClick={() => { setSaleFailure(false); onRestored?.(); }}>Atualizar situação do caixa</Button>
      </div>}
      {sellerMode && !simulation && sellerVoiceOpen && <VoicePanel>
        <div className="flex items-center justify-between"><b>Órbit por voz</b><VoicePanelClose onClose={() => setSellerVoiceOpen(false)} /></div>
        <VoiceDictation contextLabel="vendas" member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true} label="Ativar Órbit" activeLabel="Parar Órbit" onTranscript={setVoiceText} />
        {voiceText && <div className="space-y-2"><Field label="Comando reconhecido" value={voiceText} onChange={e => setVoiceText(e.target.value)} /><Button type="button" onClick={applyVoiceCommand}>Aplicar ao rascunho</Button></div>}
      </VoicePanel>}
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
      </>}
      {!sellerMode && totals}
      {error && <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
        <div role="alert" className="pointer-events-auto flex max-w-lg items-start gap-4 rounded-xl border border-red-500 bg-red-950 p-4 text-sm text-red-100 shadow-xl">
          <span>{error}</span>
          <button type="button" aria-label="Fechar aviso" className="shrink-0 rounded px-2 font-bold hover:bg-red-800" onClick={() => setError("")}>×</button>
        </div>
      </div>}
      <SaleContainer title={u("products")}>
        {(
          <>
            {availableProducts.length > 0 && pricedServices.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                <Button type="button" secondary={itemType !== "product"} onClick={() => setItemType("product")}>Produto</Button>
                <Button type="button" secondary={itemType !== "service"} onClick={() => setItemType("service")}>Serviço</Button>
              </div>
            )}
            {(availableProducts.length > 0 || pricedServices.length > 0) && (
              <>
              {!simulation && !sellerMode && <VoiceContainer title="Fale com o Órbit" collapsible description="Dite os itens e confira as informações antes de confirmar a venda.">
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  <VoiceDictation floating contextLabel="vendas" member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true} label="Ativar Órbit" activeLabel="Parar Orbit" onTranscript={setVoiceText} />
                  {!sellerMode && <p className="mt-2 text-xs text-slate-500">Fale o produto, a quantidade, o cliente e/ou o pagamento. O Orbit só preenche este rascunho; confira e confirme a venda manualmente.</p>}
                  {voiceText && <div className="mt-3 flex flex-wrap items-end gap-3"><Field label="Comando reconhecido" value={voiceText} onChange={(e) => setVoiceText(e.target.value)} /><Button type="button" secondary onClick={applyVoiceCommand}>Aplicar ao rascunho</Button></div>}
                </div>
              </VoiceContainer>}
              <ManualContainer title="Lançamento manual" collapsible defaultOpen description="Selecione produtos e ajuste as quantidades diretamente nos cards.">
                {sellerMode && !simulation && <MobileSaleNavigation items={items.length} payments={draft.payments.length}/>}
                <div className={sellerMode ? "seller-pos-columns" : "grid gap-4 lg:grid-cols-12"}>
                  <div className={sellerMode ? "seller-pos-catalog" : "space-y-4 lg:col-span-7"} id="sale-product-catalog">
                    <CatalogPanel sellerMode={sellerMode} simulation={simulation}>
                      <div className="seller-pos-catalog-content">
                        {itemType === "product" && <SaleProductCatalog products={availableProducts} sales={Array.isArray(d?.sales) ? d.sales : []} settings={settings} tenantId={tenantId} viewerId={member?.uid} configurable={sellerMode} simulation={simulation}
                      selectedId={productId} focusRequest={focusRequest} items={items} priceMethod={draft.priceMethod}
                      onSelect={setProduct} onAdjust={adjustProduct} onClear={clearProduct} />}
                    {itemType === "service" && pricedServices.length > 0 && <form onSubmit={addService} className="space-y-3">
                      <Field label="Serviço"><select required value={serviceId} onChange={e => setService(e.target.value)}>
                        <option value="">Selecione um serviço</option>{pricedServices.map(item => <option key={item.id} value={item.id}>{item.name} · {m(item.priceCents)}</option>)}
                      </select></Field>
                      <Field label={t("quantity")} type="number" min="1" step="1" required value={quantity} onChange={e => setQuantity(e.target.value)} />
                      <Button>{f("addItem")}</Button>
                    </form>}
                      </div>
                    </CatalogPanel>
                  </div>
                  <aside className={sellerMode ? "seller-pos-summary" : "space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 lg:col-span-5 lg:sticky lg:top-4 lg:self-start"}>
                    {sellerMode && sellerToolbar}
                    <SaleSummaryPanel sellerMode={sellerMode} simulation={simulation} panelId="items" title={`Itens da venda (${items.length})`}>
                    {sellerMode && items.length > 0 && <ClearSaleEntries kind="items" target={clearTarget} setTarget={setClearTarget} onConfirm={clearAll} />}
                    <div className={sellerMode ? "divide-y divide-slate-400/25" : "space-y-2"}>
                    {items.map(item => {
                      const product = products.find(p => p.id === item.productId);
                      const selected = product && product.id === productId;
                      if (sellerMode) return <div key={item.key} className={"grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 py-3 " + (selected ? "text-emerald-700 dark:text-emerald-300" : "")}>
                        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full [&_img]:size-full [&_img]:rounded-full [&>span]:rounded-full">
                          {product ? (product.imageId
                            ? <ProductImage tenantId={tenantId} product={product} fallback={<ProductIcon product={product} settings={settings} />} />
                            : <ProductIcon product={product} settings={settings} />) : <span aria-hidden="true">•</span>}
                        </span>
                        <div className="min-w-0 space-y-1">
                          {product ? <button type="button" className="text-left text-sm font-semibold hover:underline" onClick={() => focusProduct(item.productId)}>{item.product}</button> : <b className="text-sm">{item.product}</b>}
                          <p className="text-xs text-slate-500 dark:text-slate-300">Adicionado {item.addedAt ? formatDateTime(item.addedAt) : "—"} · Editado {item.editedAt ? formatDateTime(item.editedAt) : "—"}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm">Qtd. <b>{item.quantity}</b> · Subtotal <b>{m(item.total)}</b></p>
                            <div className="flex gap-1">
                              <button type="button" aria-label={"Subtrair quantidade de " + item.product} onClick={() => adjustLine(item.key, -1)} className="grid size-8 place-items-center rounded-lg border border-slate-400/35"><Minus size={15}/></button>
                              <button type="button" aria-label={"Adicionar quantidade de " + item.product} onClick={() => adjustLine(item.key, 1)} className="grid size-8 place-items-center rounded-lg border border-slate-400/35"><Plus size={15}/></button>
                              <button type="button" aria-label={"Remover " + item.product} onClick={() => setDraft(current => ({ ...current, items:current.items.filter(i => i.key !== item.key) }))} className="grid size-8 place-items-center rounded-lg border border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"><Trash2 size={15}/></button>
                            </div>
                          </div>
                          {item.discounted && <p className="text-xs"><span className="line-through">Original {m(item.originalUnitPrice * item.units)}</span> · Desconto {m(item.originalUnitPrice * item.units - item.total)}</p>}
                        </div>
                      </div>;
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
                    </div>
                    {!items.length && <p className="rounded-lg border border-dashed p-4 text-sm">Use + no produto para adicioná-lo.</p>}
                    </SaleSummaryPanel>
                    {!sellerMode && <p className="border-t pt-3 text-lg font-semibold">{u("saleTotal")}: {m(total)}</p>}
                    <SaleSummaryPanel sellerMode={sellerMode} simulation={simulation} panelId="payments" title={sellerMode ? `Pagamentos (${draft.payments.length})` : "Pagamentos"}>
                      {customers.length ? <Autocomplete value={draft.customerId} onPendingChange={setCustomerPending}
                        onChange={id => setDraft(current => ({...current, customerId:id}))}
                        options={[{value:"", label:t("sales.walkIn")}, ...customers.map(c => ({value:c.id,label:c.name,searchText:[c.email,c.phone].join(" ")}))]} />
                        : <p className="text-sm">{t("sales.walkIn")}</p>}
                      <form onSubmit={addPayment} className="grid gap-2 sm:grid-cols-2">
                        <Field label={t("sales.payment")}>
                          <select value={method} onChange={e => selectMethod(e.target.value)}>
                            {priceChoices.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
                          </select>
                        </Field>
                        <Field label={method === "cash" ? "Valor recebido em dinheiro" : f("paymentAmount")} type="number" min="0.01" step="0.01" required
                          value={amount} onChange={e => setAmount(e.target.value)} />
                        {method === "cash" && Number(amount) > 0 && Number(amount) <= 1e9 && cents(amount) > remaining && remaining > 0 &&
                          <p role="status" className="rounded-lg bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-600 dark:text-emerald-300">
                            Troco a devolver: {m(cents(amount) - remaining)}
                          </p>}
                        <Button disabled={!items.length || remaining <= 0 || !method}>{f("addPayment")}</Button>
                        <Button type="button" secondary disabled={remaining <= 0} onClick={() => setAmount((remaining / 100).toFixed(2))}>
                          {u("fillRemaining")}
                        </Button>
                      </form>
                      {sellerMode && draft.payments.length > 0 && <ClearSaleEntries kind="payments" target={clearTarget} setTarget={setClearTarget} onConfirm={clearAll} />}
                      <ul className="space-y-1.5" aria-label="Pagamentos lançados">
                        {draft.payments.map(payment => <li key={payment.key}
                          className="grid grid-cols-[minmax(0,1fr)_minmax(5.5rem,auto)_auto] items-center gap-2 rounded-lg border border-slate-400/25 px-2 py-2">
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">{methodLabel(payment.method)}</span>
                            <span className="block text-xs text-slate-500 dark:text-slate-300">{formatDateTime(payment.recordedAt || "")}</span>
                            {payment.change > 0 && <span className="block text-xs">Recebido {m(payment.tendered)} · Troco {m(payment.change)}</span>}
                          </span>
                          <b className="whitespace-nowrap text-right text-sm tabular-nums">{m(payment.amount)}</b>
                          <button type="button" aria-label={"Remover pagamento " + methodLabel(payment.method)} className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 dark:text-rose-300"
                            onClick={() => setDraft(current => ({...current, payments:current.payments.filter(p => p.key !== payment.key)}))}>
                            {sellerMode ? <Trash2 size={16}/> : f("remove")}
                          </button>
                        </li>)}
                      </ul>
                      {!sellerMode && <p className="text-sm">{u("received")}: <b>{m(paid)}</b></p>}
                      {!sellerMode && <p className={remaining === 0 ? "font-semibold text-emerald-500" : "font-semibold text-red-500"}>
                        {u("remaining")}: {m(Math.abs(remaining))}
                      </p>}
                      {!sellerMode && <Button type="button" disabled={busy || !items.length || remaining !== 0 || !!amount || customerPending}
                        onClick={review}>{u("finish")}</Button>}
                    </SaleSummaryPanel>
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
            {!simulation && <Button type="button" secondary className="mt-3" onClick={onOpenServices}>Configurar serviços</Button>}
          </div>
        )}
        {isBarbershop && !servicesEnabled && availableProducts.length === 0 && member?.role === "owner" && (
          <div className="my-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
            <p>Ative o módulo de serviços ou produtos para lançar uma venda.</p>
            {!simulation && <Button type="button" secondary className="mt-3" onClick={onOpenSettings}>Abrir configurações</Button>}
          </div>
        )}
        {itemType === "product" && !availableProducts.length && pricedServices.length > 0 && (
          <div className="my-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
            <p>Nenhum produto cadastrado. Você pode lançar a venda de um serviço.</p>
            <Button type="button" secondary className="mt-3" onClick={() => setItemType("service")}>Adicionar serviço</Button>
          </div>
        )}
        {sellerMode && !availableProducts.length && !pricedServices.length && sellerToolbar}
        {sellerMode && !availableProducts.length && !pricedServices.length && (
          <p className="text-sm text-slate-500 dark:text-slate-300">Nenhum item disponível para venda. Veja as orientações no botão de informação.</p>
        )}
        {!sellerMode && !isBarbershop && !availableProducts.length && !pricedServices.length && (
          <div className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
            <p className="font-semibold">{sellerMode ? "Nenhum produto disponível para venda." : "Cadastre ao menos um produto antes de lançar uma venda."}</p>
            <p className="mt-1">{sellerMode ? "Consulte o administrador da empresa." : "Depois de salvar o produto, volte para Vendas e inicie a operação."}</p>
            {!simulation && member.role !== "seller" && can(member, "products.write") && <Button type="button" secondary className="mt-3" onClick={onOpenProducts}>Cadastrar produto</Button>}
          </div>
        )}
        {sellerMode && <div className="seller-pos-footer space-y-2">
          {totals}
          <Button type="button" className={"min-h-[60px] w-full text-base font-semibold " +
            (items.length || draft.payments.length ? "bg-emerald-700 disabled:bg-emerald-700 disabled:opacity-75" : "")}
            disabled={busy || !items.length || remaining !== 0 || !!amount || customerPending}
            title={remaining > 0 ? "Complete os pagamentos para confirmar" : undefined}
            onClick={review}>{u("finish")}</Button>
        </div>}
        {confirmOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
          onClick={e => { if (e.target === e.currentTarget && !busy) setConfirmOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="confirm-sale-title"
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-slate-400/30 bg-surface p-5 shadow-xl">
            <h2 id="confirm-sale-title" className="text-lg font-semibold">Confirmar venda</h2>
            <p>{customer?.name || t("sales.walkIn")}</p>
            <p>Total <b>{m(total)}</b> · Pago <b>{m(paid)}</b></p>
            {draft.payments.map(p => <p key={p.key} className="text-sm">{methodLabel(p.method)} · {m(p.amount)}</p>)}
            {change > 0 && <label className="flex items-start gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm">
              <input type="checkbox" checked={changeDelivered} onChange={e => setChangeDelivered(e.target.checked)} />
              <span>Confirme a entrega do troco de <b>{m(change)}</b> ao cliente.</span>
            </label>}
            {stockImpact.length > 0 && <p className="text-amber-500">Esta venda deixará estoque negativo.</p>}
            <form onSubmit={confirm} className="flex flex-wrap justify-end gap-2">
              <Button type="button" secondary disabled={busy} onClick={() => setConfirmOpen(false)}>Voltar</Button>
              <Button autoFocus disabled={busy || remaining !== 0 || (change > 0 && !changeDelivered)}>{u("finish")}</Button>
            </form>
          </section>
        </div>}
      </SaleContainer>
      {!sellerMode && <button
        type="button"
        disabled={busy}
        className="text-sm text-slate-500 underline dark:text-slate-300"
        onClick={() => setDiscard(true)}
      >
        {u("discard")}
      </button>}
    </div>
  );
}

