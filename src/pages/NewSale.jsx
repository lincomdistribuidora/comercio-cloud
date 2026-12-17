import { paymentChoices, productUnitPrice } from "../../functions/src/domain/paymentPrices.js";
import { readSaleDraft } from "../domain/saleDraft";
import { Autocomplete } from "../components/Autocomplete";
import { ProductPicker, ProductIcon } from "../components/ProductPicker";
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
import { money, Packaging } from "./shared";
/** Rascunho por usuário/loja. Nenhuma etapa grava estoque ou caixa antes da confirmação. */
export function NewSale({
  data: d,
  member,
  run,
  busy,
  saleContext,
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
          priceMethod: defaultMethod,
          payments: [],
          customerId: saleContext?.customerId || "",
          requestId: crypto.randomUUID(),
        }
      );
    } catch {
      return {
        items: [],
        priceMethod: defaultMethod,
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
    [pack, setPack] = useState("unit"),
    [method, setMethod] = useState(draft.priceMethod || defaultMethod),
    [amount, setAmount] = useState(""),
    [error, setError] = useState(""),
    [accepted, setAccepted] = useState(false),
    [discard, setDiscard] = useState(false),
    [voiceText, setVoiceText] = useState("");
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
      units,
      total: units * unitPrice,
    };
  });
  const total = items.reduce((n, i) => n + i.total, 0),
    paid = draft.payments.reduce((n, p) => n + p.amount, 0),
    account = customerSummary({ ...d, sales: Array.isArray(d?.sales) ? d.sales : [], customerLedger: Array.isArray(d?.customerLedger) ? d.customerLedger : [] }, draft.customerId),
    projected = account.balance + paid - total;
  const p = products.find((p) => p.id === productId),
    service = pricedServices.find((item) => item.id === serviceId),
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
    setStep(n);
    window.scrollTo({ top: 0 });
  }
  function add(e) {
    e.preventDefault();
    const q = Number(quantity);
    if (!Number.isSafeInteger(q) || q <= 0) {
      setError(u("stockError"));
      return;
    }
    if (itemType === "service") {
      if (!service || !Number.isSafeInteger(service.priceCents) || service.priceCents <= 0) {
        setError("Selecione um serviço ativo com valor configurado.");
        return;
      }
      setDraft({ ...draft, items: [...draft.items, { key: crypto.randomUUID(), serviceId, quantity: q, pack: "unit" }] });
      setService("");
    } else {
      const units = q * (pack === "package" ? p?.packSize || 0 : 1);
      const already = items.filter((i) => i.productId === productId).reduce((n, i) => n + i.units, 0);
      if (!p || units <= 0 || (!allowNegativeStock && units + already > p.stock)) {
        setError(u("stockError"));
        return;
      }
      setDraft({ ...draft, items: [...draft.items, { key: crypto.randomUUID(), productId, quantity: q, pack }] });
      setProduct("");
      setPack("unit");
    }
    setError("");
    setQuantity(1);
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
    if (product) next.items = [...draft.items, { key: crypto.randomUUID(), productId: product.id, quantity: count, pack: "unit" }];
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
          items: draft.items.map(({ productId, serviceId, quantity, pack }) => ({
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
    true,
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
  return (
    <div className="space-y-5">
      <OrbitAIStatus />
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
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}
      {step === 0 && availableProducts.length > 0 && <Field label="Tabela de preço da venda">
        <select value={draft.priceMethod || ""} disabled={draft.payments.length > 0}
          onChange={e => { setDraft({ ...draft, priceMethod:e.target.value }); if (e.target.value) setMethod(e.target.value); }}>
          <option value="">Preço padrão</option>
          {priceChoices.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
        <span className="text-xs">Escolha antes de adicionar itens. A primeira forma de pagamento também pode atualizar a tabela. Formas sem preço específico usam o preço padrão.</span>
      </Field>}
      <Card title={u(["products", "payment", "review"][step])}>
        {step === 0 && (
          <>
            <Field label={t("customer")}>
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
            </Field>
            {availableProducts.length > 0 && pricedServices.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                <Button type="button" secondary={itemType !== "product"} onClick={() => setItemType("product")}>Produto</Button>
                <Button type="button" secondary={itemType !== "service"} onClick={() => setItemType("service")}>Serviço</Button>
              </div>
            )}
            {(availableProducts.length > 0 || pricedServices.length > 0) && (
              <>
              <Card title="Fale com o Órbit" collapsible description="Dite os itens e confira as informações antes de confirmar a venda.">
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  <VoiceDictation floating contextLabel="vendas" member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true} label="Ativar Órbit" activeLabel="Parar Orbit" onTranscript={setVoiceText} />
                  <p className="mt-2 text-xs text-slate-500">Fale o produto, a quantidade, o cliente e/ou o pagamento. O Orbit só preenche este rascunho; confira e confirme a venda manualmente.</p>
                  {voiceText && <div className="mt-3 flex flex-wrap items-end gap-3"><Field label="Comando reconhecido" value={voiceText} onChange={(e) => setVoiceText(e.target.value)} /><Button type="button" secondary onClick={applyVoiceCommand}>Aplicar ao rascunho</Button></div>}
                </div>
              </Card>
              <Card title="Lançamento manual" collapsible description="Pesquise o produto ou serviço, informe a quantidade e revise os itens adicionados.">
                <form onSubmit={add} className="grid gap-4 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  {itemType === "product" && availableProducts.length > 0 && <ProductPicker
                    data={{ ...d, products: availableProducts, sales: Array.isArray(d?.sales) ? d.sales : [] }}
                    tenantId={tenantId}
                    customerId={draft.customerId}
                    value={productId}
                    onChange={(id) => {
                      setProduct(id);
                      setPack("unit");
                    }}
                  />}
                  {itemType === "service" && pricedServices.length > 0 && (
                    <Field label="Serviço">
                      <select required value={serviceId} onChange={(event) => setService(event.target.value)}>
                        <option value="">Selecione um serviço</option>
                        {pricedServices.map((item) => (
                          <option key={item.id} value={item.id}>{item.name} • {money(item.priceCents, settings.currency || "BRL")}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {itemType === "product" && availableProducts.length > 0 && <Packaging t={t} pack={pack} setPack={setPack} p={p} />}
                    <Field
                      label={t("quantity")}
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                    />
                    <div className="sm:col-span-2">
                      <Button className="w-full" disabled={itemType === "service" ? !service : !p}>{f("addItem")}</Button>
                    </div>
                  </div>
                </div>
                <aside className="rounded-xl border border-slate-200 p-4 dark:border-slate-700 lg:col-span-5 lg:sticky lg:top-4 lg:self-start">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="font-semibold">Itens da venda</h3>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs dark:bg-slate-800">{items.length}</span>
                  </div>
                  <div className="max-h-[32rem] space-y-2 overflow-y-auto">
                    {items.map((item) => {
                      const product = item.productId ? products.find((entry) => entry.id === item.productId) : null;
                      const productColor = /^#[0-9a-f]{6}$/i.test(product?.productColor || "") ? product.productColor : "#0f766e";
                      return (
                        <article key={item.key} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700" style={product ? { borderLeftWidth: "4px", borderLeftColor: productColor } : undefined}>
                          {product && <div className="flex items-center gap-2">{product.imageId && <ProductImage tenantId={tenantId} product={product} />}<ProductIcon product={product} settings={settings} /></div>}
                          <div className="min-w-0 flex-1">
                            <b className="block truncate text-sm">{item.product}</b>
                            <p className="text-xs text-slate-500 dark:text-slate-300">
                              {item.quantity} {item.serviceId ? "serviço(s)" : item.pack === "package" ? f("packages") : f("units")} • {m(item.total)}
                            </p>
                          </div>
                          <Button
                            type="button"
                            secondary
                            onClick={() => setDraft({ ...draft, items: draft.items.filter((entry) => entry.key !== item.key) })}
                          >
                            {f("remove")}
                          </Button>
                        </article>
                      );
                    })}
                    {!items.length && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">Nenhum item adicionado. Escolha um produto e use “Adicionar produto”.</p>}
                  </div>
                  <div className="mt-4 border-t pt-4 dark:border-slate-700">
                    <p className="flex items-center justify-between text-lg">
                      <span>{u("saleTotal")}</span><b>{m(total)}</b>
                    </p>
                  </div>
                </aside>
                </form>
              </Card>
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
        {!isBarbershop && !availableProducts.length && !pricedServices.length && (
          <div className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
            <p className="font-semibold">Cadastre ao menos um produto antes de lançar uma venda.</p>
            <p className="mt-1">Depois de salvar o produto, volte para Vendas e inicie a operação.</p>
            <Button type="button" secondary className="mt-3" onClick={onOpenProducts}>Cadastrar produto</Button>
          </div>
        )}
        {step === 1 && (
          <>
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
                  <Cell>{i.units}</Cell>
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
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
          <p className="font-semibold">
            {u("saleTotal")}: {m(total)}
          </p>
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
                  if (productId || serviceId) {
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
      </Card>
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
