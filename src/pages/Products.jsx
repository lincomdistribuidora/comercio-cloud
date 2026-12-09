import { Autocomplete } from "../components/Autocomplete";
import { sortTableRows } from "../domain/tableTools";
import { productImages } from "../application/productImages";
import { ProductImage } from "../components/ProductImage";
import { BarcodeCamera } from "../components/BarcodeCamera";
import { searchProducts } from "../domain/productDiscovery";
import { ManageItem } from "../components/ManageItem";
import { stockStatus } from "../domain/inventoryReports";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useRef } from "react";
import { Package, Wine, Coffee, Milk, Tag, Box, ShoppingCart } from "lucide-react";
import { VoiceDictation } from "../components/VoiceDictation";
import { parseProductVoice } from "../domain/productVoice";
import { OrbitAIStatus } from "../components/OrbitAIStatus";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import {
  can,
  cents,
} from "../domain/policy";
import { money, form } from "./shared";
/** Cadastro de produto; embalagem tem fator fixo e preço é sempre por unidade-base. */
export function Products({ data: d, member, run, busy, tenantId }) {
  const { t } = useTranslation();
  const [showArchived, setShowArchived] = useState(false);
  const [variantFilter, setVariantFilter] = useState("");
  const [viewMode, setViewMode] = useState("cards");
  const formRef = useRef(null);
  const [edit, setEdit] = useState(null),
    [creating, setCreating] = useState(false),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [lowOnly, setLowOnly] = useState(false),
    [sort, setSort] = useState({ key: "name", direction: "asc" }),
    [page, setPage] = useState(1),
    [barcode, setBarcode] = useState(""),
    [imageError, setImageError] = useState(""),
    [uploading, setUploading] = useState(false),
    [voiceResult, setVoiceResult] = useState(null),
    [voiceListening, setVoiceListening] = useState(false),
    [voiceSuggestion, setVoiceSuggestion] = useState(null);
  const u = (key) => t("upgrade." + key);
  const categories = [
    ...new Set([
      "Bebidas",
      "Comidas",
      "Cigarros",
      ...d.products.map((p) => p.category).filter(Boolean),
    ]),
  ].sort();
  const filtered = searchProducts(
    d.products.map((p) => (showArchived ? { ...p, archived: false } : p)),
    search,
    category,
  ).filter((p) => (!variantFilter || p.variant === variantFilter) && (!lowOnly || stockStatus(p) !== "normal"));
  const variants = [...new Set(d.products.map((p) => p.variant).filter(Boolean))].sort();
  const pages = Math.max(1, Math.ceil(filtered.length / 20)),
    currentPage = Math.min(page, pages),
    rows = sortTableRows(
      filtered,
      sort.key,
      sort.direction,
      d.settings.locale,
    ).slice((currentPage - 1) * 20, currentPage * 20);
  async function upload(file) {
    if (!file || !edit) return;
    setUploading(true);
    setImageError("");
    let media;
    try {
      media = await productImages.upload(tenantId, file);
      if (await run("productImage", { id: edit.id, imageId: media.id }))
        setEdit({ ...edit, imageId: media.id });
      else await productImages.remove(tenantId, media.id);
    } catch (e) {
      setImageError(e.message);
    } finally {
      setUploading(false);
    }
  }
  const allowed = can(member, "products.write");
  const voiceFieldLabels = {
    name: "Nome do produto",
    sku: "Código / SKU",
    category: "Categoria",
    variant: "Tamanho / apresentação",
    productFamily: "Família do produto",
    productColor: "Cor de identificação",
    description: "Descrição do produto",
    invoiceName: "Nome do produto na nota",
    barcode: "Código de barras",
    unit: "Unidade-base",
    packName: "Embalagem",
    packSize: "Unidades por embalagem",
    price: "Preço de venda",
    cost: "Custo de compra",
    minStock: "Estoque mínimo",
  };
  function focusedVoiceField() {
    const field = document.activeElement;
    if (!formRef.current?.contains(field) || !field?.name) return null;
    if (field.tagName === "TEXTAREA") return field;
    if (field.tagName !== "INPUT") return null;
    return ["text", "search", "number", "tel", "url", "email"].includes(field.type)
      ? field
      : null;
  }
  function suggestedFieldText(name, value) {
    const clean = value.trim().replace(/\s+/g, " ");
    const sentence = clean.charAt(0).toLocaleUpperCase("pt-BR") + clean.slice(1);
    if (name === "description") return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
    if (["name", "invoiceName", "category", "variant", "productFamily"].includes(name)) return sentence;
    return clean;
  }
  function setVoiceFieldValue(field, value) {
    if (field.name === "barcode") setBarcode(value);
    else field.value = value;
  }
  function acceptProductFieldSuggestion(name, value, callback) {
    const field = formRef.current?.elements.namedItem(name);
    if (!field) return;
    setVoiceFieldValue(field, String(value));
    callback?.();
  }
  function applySpokenTextToFocusedField(utterance) {
    const field = focusedVoiceField();
    if (!field) return;
    const text = utterance.trim();
    const parsed = parseProductVoice(text);
    const parsedFields = Object.entries(parsed.fields).filter(([, value]) => value !== undefined);
    let proposals = parsedFields.map(([name, value]) => ({ name, value: String(value) }));
    const ignoredInstruction = /\b(?:ainda\s+falta|falta\s+informar|não entendi|nao entendi)\b/i.test(text);
    if (!proposals.some((proposal) => proposal.name === field.name) && !parsedFields.length && !ignoredInstruction && !["packName", "packSize", "price", "cost", "minStock"].includes(field.name) && field.type !== "number") {
      proposals = [{ name: field.name, value: text }];
    }
    if (field.type === "number" && !proposals.some((proposal) => proposal.name === field.name)) {
      const number = text.match(/-?\d+(?:[.,]\d+)?/);
      if (number && (!parsedFields.length || field.name === "packSize")) proposals = [{ name: field.name, value: number[0].replace(",", ".") }];
    }
    if (!proposals.length) {
      setVoiceResult(null);
      setVoiceSuggestion({
        heard: text,
        focusedLabel: voiceFieldLabels[field.name] || "Campo selecionado",
        focusedName: field.name,
        message: "Não entendi o que devo sugerir para este campo. Diga o valor diretamente, por exemplo: “a embalagem é caixa” ou “12 unidades por embalagem”.",
        proposals: [],
        accepted: [],
      });
      return;
    }
    setVoiceResult(null);
    setVoiceSuggestion({
      heard: text,
      focusedLabel: voiceFieldLabels[field.name] || "Campo selecionado",
      focusedName: field.name,
      differentField: !proposals.some((proposal) => proposal.name === field.name),
      message: !proposals.some((proposal) => proposal.name === field.name)
        ? "A fala parece corresponder a outro campo. Confira e aceite somente as sugestões desejadas."
        : "Confira a sugestão. O formulário só será alterado se você aceitar.",
      proposals,
      accepted: [],
    });
  }
  function acceptFocusedVoiceProposal(name) {
    const proposal = voiceSuggestion?.proposals?.find((item) => item.name === name);
    if (!proposal) return;
    acceptProductFieldSuggestion(name, proposal.value, () => {
      setVoiceSuggestion((current) => current ? ({
        ...current,
        accepted: [...new Set([...(current.accepted || []), name])],
      }) : current);
    });
  }
  function applyVoiceProduct(transcript) {
    if (focusedVoiceField()) return;
    if (!transcript.trim()) {
      setVoiceResult(null);
      setVoiceSuggestion(null);
      return;
    }
    const result = parseProductVoice(transcript);
    const summary = [
      result.fields.name,
      result.fields.variant,
      result.fields.category,
      result.fields.packSize && `${result.fields.packName || "Embalagem"} com ${result.fields.packSize} unidades`,
      result.fields.price !== undefined && `venda ${money(cents(result.fields.price), d.settings.currency)}`,
      result.fields.cost !== undefined && `custo ${money(cents(result.fields.cost), d.settings.currency)}`,
      result.fields.minStock !== undefined && `mínimo ${result.fields.minStock} unidades-base`,
    ].filter(Boolean).join(" • ");
    const proposals = Object.entries(result.fields).map(([name, value]) => ({ name, value: String(value) }));
    setVoiceSuggestion(null);
    setVoiceResult({ ...result, summary, proposals, accepted: [] });
  }
  async function submit(e) {
    e.preventDefault();
    const el = e.currentTarget,
      f = form(e);
    const ok = await run("product", {
      ...f,
      barcode,
      id: edit?.id || "",
      minStock: Number(f.minStock),
      packSize: Number(f.packSize),
      price: cents(f.price),
      cost: cents(f.cost),
    });
    if (ok) {
      el.reset();
      setEdit(null);
      setCreating(false);
      setVoiceResult(null);
      setVoiceListening(false);
      setVoiceSuggestion(null);
      setVoiceSuggestion(null);
    }
  }
  usePanelBack(
    () => {
      setEdit(null);
      setCreating(false);
      setVoiceResult(null);
      setVoiceListening(false);
      setVoiceSuggestion(null);
    },
    !!edit || creating,
    10,
  );
  return (
    <div className="space-y-6">
      <OrbitAIStatus />
      {allowed && !edit && !creating && (
        <Button
          onClick={() => {
            setCreating(true);
            setVoiceResult(null);
            setVoiceListening(false);
      setVoiceSuggestion(null);
            setBarcode("");
          }}
        >
          {t("products.new")}
        </Button>
      )}
      {allowed && (edit || creating) && (
        <Card title={t(edit ? "products.edit" : "products.new")} collapsible defaultOpen={!!edit} description="Abra para cadastrar ou editar um produto.">
          <form
            ref={formRef}
            key={edit?.id || "new"}
            onSubmit={submit}
            className="grid gap-4 sm:grid-cols-3"
          >
            <Field
              label={t("name")}
              name="name"
              defaultValue={edit?.name}
              required
              maxLength={120}
            />
            <Field
              label={t("products.sku")}
              name="sku"
              defaultValue={edit?.sku}
              maxLength={50}
            />
            <Field
              label={u("category")}
              name="category"
              list="product-categories"
              defaultValue={edit?.category || ""}
              maxLength={60}
            />
            <datalist id="product-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <Field label={u("productSize")} name="variant" defaultValue={edit?.variant || ""} placeholder="Ex.: 330 ml, 600 ml, 1 L" maxLength={60} />
            <Field label={u("productFamily")} name="productFamily" defaultValue={edit?.productFamily || ""} placeholder="Ex.: Cerveja Corona" maxLength={80} />
            <Field label={u("productIcon")}>
              <select name="productIcon" defaultValue={edit?.productIcon || "package"}>
                <option value="package">📦 {u("iconPackage")}</option><option value="wine">🍷 {u("iconWine")}</option>
                <option value="coffee">☕ {u("iconCoffee")}</option><option value="milk">🥛 {u("iconMilk")}</option>
                <option value="tag">🏷️ {u("iconTag")}</option><option value="box">🧰 {u("iconBox")}</option><option value="cart">🛒 {u("iconCart")}</option>
              </select>
            </Field>
            <Field label={u("productColor")} name="productColor" type="color" defaultValue={edit?.productColor || "#0f766e"} />
            <div className="sm:col-span-3 rounded-xl border border-cyan-300/50 bg-cyan-50 p-4 dark:border-cyan-800/60 dark:bg-cyan-950/20">
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-cyan-700 text-2xl text-white" aria-hidden="true">🤖</div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">Converse com o Orbit para cadastrar</h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Com o foco no botão do Orbit, dite o cadastro completo. Mantenha a escuta ativa e clique no campo desejado. O Orbit identifica o campo e propõe um valor; o formulário só muda depois que você aceitar.</p>
                  <div className="mt-3">
                    <VoiceDictation onTranscript={applyVoiceProduct} onUtterance={applySpokenTextToFocusedField} onListeningChange={setVoiceListening} label="Ativar Orbit" activeLabel="Parar Orbit" />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">Exemplo: “Cadastrar Coca-Cola lata 350 ml, categoria Bebidas, venda 6 reais, custo 5 reais, caixa com 12 unidades e estoque mínimo de 3 fardos.”</p>
              {voiceSuggestion && (
                <div className="mt-3 rounded-lg border border-violet-200 bg-white/80 p-3 text-sm dark:border-violet-800 dark:bg-slate-900/70" aria-live="polite">
                  <p className="font-semibold">Sugestão do Orbit para {voiceSuggestion.focusedLabel}</p>
                  <p className="mt-1">{voiceSuggestion.message}</p>
                  <p className="mt-1 break-words text-slate-500">Você falou: “{voiceSuggestion.heard}”</p>
                  {voiceSuggestion.proposals?.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {voiceSuggestion.proposals.map((proposal) => {
                        const label = voiceFieldLabels[proposal.name] || proposal.name;
                        const accepted = voiceSuggestion.accepted?.includes(proposal.name);
                        return (
                          <div key={proposal.name} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                            <p><b>{label}{proposal.name !== voiceSuggestion.focusedName ? " (outro campo)" : ""}:</b> {proposal.value}</p>
                            {accepted
                              ? <p className="mt-2 text-emerald-700 dark:text-emerald-300">Aceito e aplicado. Confira antes de salvar.</p>
                              : <Button type="button" secondary className="mt-2" onClick={() => acceptFocusedVoiceProposal(proposal.name)}>Aceitar sugestão para {label}</Button>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              {voiceResult && (
                <div className="mt-3 rounded-lg border border-cyan-200 bg-white/80 p-3 text-sm dark:border-cyan-800 dark:bg-slate-900/70" aria-live="polite">
                  <p className="font-semibold">Sugestões de cadastro do Orbit</p>
                  <p className="mt-1">{voiceResult.summary || "Ainda não reconheci campos. Continue falando ou confira os campos manualmente."}</p>
                  <p className="mt-1 text-xs text-slate-500">Nada foi alterado. Aceite cada campo que deseja aplicar.</p>
                  {voiceResult.proposals.map((proposal) => {
                    const accepted = voiceResult.accepted.includes(proposal.name);
                    return (
                      <div key={proposal.name} className="mt-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                        <p><b>{voiceFieldLabels[proposal.name] || proposal.name}:</b> {proposal.value}</p>
                        {accepted
                          ? <p className="mt-2 text-emerald-700 dark:text-emerald-300">Sugestão aceita.</p>
                          : <Button type="button" secondary className="mt-2" onClick={() => {
                              acceptProductFieldSuggestion(proposal.name, proposal.value);
                              setVoiceResult((current) => current ? ({ ...current, accepted: [...new Set([...current.accepted, proposal.name])] }) : current);
                            }}>Aceitar sugestão</Button>}
                      </div>
                    );
                  })}
                  {voiceResult.missing.length > 0
                    ? <p className="mt-2 text-amber-700 dark:text-amber-300">Ainda falta informar: {voiceResult.missing.join(", ")}. Para responder, diga, por exemplo, “tipo de embalagem caixa” ou “12 unidades por embalagem”.</p>
                    : <p className="mt-2 text-emerald-700 dark:text-emerald-300">Confira as sugestões aceitas e complete o cadastro.</p>}
                  {voiceResult.notes.map((note) => <p key={note} className="mt-2 text-cyan-800 dark:text-cyan-200">{note}</p>)}
                  {voiceResult.missing.length === 0 && voiceResult.accepted.length === voiceResult.proposals.length && voiceResult.proposals.length > 0 && (
                    <div className="mt-3">
                      <Button type="button" disabled={busy || voiceListening} onClick={() => formRef.current?.requestSubmit()}>
                        Confirmar cadastro entendido
                      </Button>
                      {voiceListening && <p className="mt-2 text-xs">Pare a escuta do Orbit para habilitar a confirmação.</p>}
                    </div>
                  )}
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{u("voiceProductHint")}</p>
            </div>
            <Field
              label={u("description")}
              name="description"
              defaultValue={edit?.description || ""}
              maxLength={1000}
            />
            <Field
              label={u("invoiceName")}
              name="invoiceName"
              defaultValue={edit?.invoiceName || ""}
              maxLength={200}
            />
            <Field label={u("namingMode")}>
              <select
                name="namingMode"
                defaultValue={edit?.namingMode || "friendly"}
              >
                <option value="friendly">{u("friendlyName")}</option>
                <option value="invoice">{u("invoiceLabel")}</option>
              </select>
            </Field>
            <Field
              label={u("barcode")}
              name="barcode"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              maxLength={60}
            />
            <BarcodeCamera onRead={setBarcode} />
            <Field
              label={t("products.unit")}
              name="unit"
              defaultValue={edit?.unit || "un"}
              required
            />
            <Field
              label={t("products.pack")}
              name="packName"
              defaultValue={edit?.packName || ""}
              required
            />
            <Field
              label={t("products.factor")}
              name="packSize"
              type="number"
              min="1"
              max="100000"
              step="1"
              defaultValue={edit?.packSize || ""}
              required
            />
            <Field
              label={t("products.price")}
              name="price"
              type="number"
              min="0"
              step="0.01"
              defaultValue={edit ? edit.price / 100 : ""}
              required
            />
            <Field
              label={t("products.cost")}
              name="cost"
              type="number"
              min="0"
              step="0.01"
              defaultValue={edit ? edit.cost / 100 : ""}
              required
            />
            <Field
              name="minStock"
              label={t("reports.minStock")}
              type="number"
              min="0"
              step="1"
              defaultValue={edit?.minStock ?? ""}
              required
            />
            <div className="flex items-end gap-3">
              <Button disabled={busy}>{t("save")}</Button>
              {(edit || creating) && (
                <Button
                  secondary
                  type="button"
                  onClick={() => {
                    setEdit(null);
                    setCreating(false);
                    setVoiceResult(null);
                    setVoiceListening(false);
      setVoiceSuggestion(null);
                  }}
                >
                  {t("cancel")}
                </Button>
              )}
            </div>
          </form>
          {edit && (
            <div className="mt-5 space-y-3 border-t pt-4">
              <ProductImage tenantId={tenantId} product={edit} />
              <Field
                label={u("productPhoto")}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploading}
                onChange={(e) => upload(e.target.files[0])}
              />
              {edit.imageId && (
                <Button
                  secondary
                  disabled={busy || uploading}
                  onClick={async () => {
                    if (await run("productImage", { id: edit.id, imageId: "" }))
                      setEdit({ ...edit, imageId: "" });
                  }}
                >
                  {u("removePhoto")}
                </Button>
              )}
              <Button
                secondary
                disabled
                title={u("aiHint")}
              >
                {u("aiPhoto")}
              </Button>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {u("aiHint")}
              </p>
              {imageError && (
                <p role="alert" className="text-red-600">
                  {imageError}
                </p>
              )}
            </div>
          )}
          {!edit && <p className="mt-3 text-sm">{u("savePhotoFirst")}</p>}
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
            {t("products.hint")}
          </p>
        </Card>
      )}
      {member.role === "owner" && (
        <label className="flex items-center gap-3 text-sm">
          <input
            className="h-4 w-4"
            name="showArchived"
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {t("management.showArchived")}
        </label>
      )}
      <Card title={t("nav.products")}>
        <div className="mb-4 grid gap-4 sm:grid-cols-4">
          <Field
            label={u("productSearch")}
            type="search"
            name="productSearch"
            autoComplete="off"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Field label={u("category")}>
            <Autocomplete
              value={category}
              onChange={(id) => {
                setCategory(id);
                setPage(1);
              }}
              placeholder={u("allCategories")}
              options={categories.map((c) => ({ value: c, label: c }))}
            />
          </Field>
          <Field label={u("allSizes")}>
            <select name="variantFilter" value={variantFilter} onChange={(e) => { setVariantFilter(e.target.value); setPage(1); }}>
              <option value="">{u("allSizes")}</option>
              {variants.map((variant) => <option key={variant} value={variant}>{variant}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              className="w-auto"
              name="lowOnly"
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => {
                setLowOnly(e.target.checked);
                setPage(1);
              }}
            />
            {u("onlyRestock")}
          </label>
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">{filtered.length} {u("productsFound")}</p>
          <div className="flex gap-2">
            <Button type="button" secondary onClick={() => setViewMode("cards")} aria-pressed={viewMode === "cards"}>{u("viewCards")}</Button>
            <Button type="button" secondary onClick={() => setViewMode("table")} aria-pressed={viewMode === "table"}>{u("viewTable")}</Button>
          </div>
        </div>
        {viewMode === "cards" ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((display) => {
              const p = d.products.find((item) => item.id === display.id);
              const color = /^#[0-9a-f]{6}$/i.test(p.productColor || "") ? p.productColor : "#0f766e";
              const glyphs = { package: Package, wine: Wine, coffee: Coffee, milk: Milk, tag: Tag, box: Box, cart: ShoppingCart };
              const Glyph = glyphs[p.productIcon] || Package;
              return <article key={p.id} className="rounded-xl border bg-surface p-4 shadow-sm" style={{ borderLeft: `5px solid ${color}` }}>
                <div className="flex items-start gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ color, backgroundColor: `${color}20` }} aria-hidden="true"><Glyph size={24} /></div>
                  {p.imageId && <ProductImage tenantId={tenantId} product={p} />}
                  <div className="min-w-0 flex-1">
                    <b className="block">{p.namingMode === "invoice" && p.invoiceName ? p.invoiceName : p.name}</b>
                    <p className="text-sm font-semibold" style={{ color }}>{p.variant || `${p.packName} × ${p.packSize}`}</p>
                    <p className="text-xs text-slate-500">{p.productFamily ? `${p.productFamily} • ` : ""}{p.category || u("uncategorized")} {p.sku ? `• ${p.sku}` : ""}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                  <span>{p.stock} {p.unit} • {money(p.price, d.settings.currency)}</span>
                  {allowed && !p.archived && <Button type="button" secondary onClick={() => { setEdit(p); setVoiceResult(null); setVoiceListening(false);
      setVoiceSuggestion(null); setCreating(false); setBarcode(p.barcode || ""); setImageError(""); window.scrollTo({ top: 0 }); }}>{t("edit")}</Button>}
                </div>
              </article>;
            })}
          </div>
        ) : (
          <Table
          headers={[
            { key: "name", label: t("product") },
            { key: "variant", label: u("productSize") },
            { key: "stock", label: t("nav.stock") },
            { key: "price", label: t("products.price") },
            t("actions"),
          ]}
          sort={sort}
          onSort={(key) => {
            setSort({
              key,
              direction:
                sort.key === key && sort.direction === "asc" ? "desc" : "asc",
            });
            setPage(1);
          }}
          empty={!rows.length}
        >
          {rows.map((display) => {
            const p = d.products.find((p) => p.id === display.id);
            return (
              <tr key={p.id}>
                <Cell>
                  <div className="flex items-center gap-3">
                    <ProductImage tenantId={tenantId} product={p} />
                    <div>
                      <b>
                        {p.namingMode === "invoice" && p.invoiceName
                          ? p.invoiceName
                          : p.name}
                      </b>
                      <p className="text-xs">
                        {p.category || u("uncategorized")}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-400">
                    {p.sku}
                  </p>
                </Cell>
                <Cell>
                  {p.variant || `${p.packName} × ${p.packSize}`}
                </Cell>
                <Cell>
                  {p.stock} {p.unit}
                  <p className="text-xs">
                    {t("reports.minStock")}: {p.minStock || 0} •{" "}
                    {t("reports." + stockStatus(p))}
                  </p>
                </Cell>
                <Cell>{money(p.price, d.settings.currency)}</Cell>
                <Cell>
                  <ManageItem
                    item={p}
                    collection="products"
                    member={member}
                    run={run}
                    busy={busy}
                  />
                  {allowed && !p.archived && (
                    <Button
                      secondary
                      onClick={() => {
                        setEdit(p);
                        setVoiceResult(null);
                        setVoiceListening(false);
      setVoiceSuggestion(null);
                        setCreating(false);
                        setBarcode(p.barcode || "");
                        setImageError("");
                        window.scrollTo({ top: 0 });
                      }}
                    >
                      {t("edit")}
                    </Button>
                  )}
                </Cell>
              </tr>
            );
          })}
        </Table>
        )}
        <div className="mt-4 flex items-center gap-3">
          <Button
            secondary
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            {u("previous")}
          </Button>
          <span>
            {currentPage} / {pages}
          </span>
          <Button
            secondary
            disabled={currentPage >= pages}
            onClick={() => setPage(currentPage + 1)}
          >
            {u("next")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
