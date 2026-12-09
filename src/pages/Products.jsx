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
    [voiceSessionKey, setVoiceSessionKey] = useState(0),
    [stagedImageId, setStagedImageId] = useState(""),
    [descriptionForImageSearch, setDescriptionForImageSearch] = useState(""),
    [voiceSearchProposal, setVoiceSearchProposal] = useState("");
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
    if (!file) return;
    setUploading(true);
    setImageError("");
    let media;
    try {
      media = await productImages.upload(tenantId, file);
      if (stagedImageId) await productImages.remove(tenantId, stagedImageId);
      setStagedImageId(media.id);
    } catch (e) {
      setImageError(e.message);
    } finally {
      setUploading(false);
    }
  }
  async function discardStagedImage() {
    if (stagedImageId) {
      try { await productImages.remove(tenantId, stagedImageId); } catch { /* limpeza pode ser repetida */ }
      setStagedImageId("");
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
  const voiceMissingTips = {
    "nome do produto": "Diga, por exemplo, “nome do produto Coca-Cola lata 350 ml”.",
    "preço de venda": "Diga “preço de venda 6 reais”.",
    "custo de compra": "Diga “custo de compra 5 reais”.",
    "tipo de embalagem": "Diga o tipo, por exemplo, “tipo de embalagem caixa”, “caixa” ou “fardo”.",
    "quantidade por embalagem": "Diga quantas unidades vêm em cada uma, por exemplo, “12 unidades por embalagem”.",
    "estoque mínimo": "Diga a quantidade e a unidade, por exemplo, “estoque mínimo 3 fardos”.",
    "Descrição do produto": "Diga “descrição do produto: Refrigerante Coca-Cola Lata 350 ml Original”.",
    "Nome do produto na nota": "Diga “nome do produto na nota Coca-Cola lata 350 ml”.",
    "Código de barras": "Diga “código de barras” e depois os números.",
    "Categoria": "Diga “categoria bebidas”.",
    "Tamanho / apresentação": "Diga, por exemplo, “lata 350 ml”.",
    "Código / SKU": "Diga “código SKU” e o código.",
    "Unidades por embalagem": "Diga quantas unidades vêm em cada embalagem.",
    "Embalagem": "Diga “tipo de embalagem caixa” ou “fardo”.",
    "Família do produto": "Diga “família do produto Coca-Cola”.",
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
  const trackedVoiceFields = [
    ["name", "Nome do produto"], ["sku", "Código / SKU"], ["category", "Categoria"],
    ["variant", "Tamanho / apresentação"], ["productFamily", "Família do produto"],
    ["description", "Descrição do produto"], ["invoiceName", "Nome do produto na nota"],
    ["barcode", "Código de barras"], ["unit", "Unidade-base"], ["packName", "Tipo de embalagem"],
    ["packSize", "Unidades por embalagem"], ["price", "Preço de venda"], ["cost", "Custo de compra"],
    ["minStock", "Estoque mínimo"],
  ];
  function missingVoiceFields(proposals = []) {
    const suggested = new Set(proposals.map((proposal) => proposal.name));
    return trackedVoiceFields
      .filter(([name]) => {
        if (suggested.has(name)) return false;
        const field = formRef.current?.elements.namedItem(name);
        return !String(field?.value || "").trim();
      })
      .map(([, label]) => label);
  }
  const voiceFieldOrder = ["name", "category", "variant", "invoiceName", "description", "barcode", "unit", "packName", "packSize", "price", "cost", "minStock", "sku", "productFamily"];
  function setVoiceFieldValue(field, value) {
    if (field.name === "barcode") setBarcode(value);
    else field.value = value;
  }
  function mergeVoiceSuggestions(newProposals, details = {}) {
    setVoiceResult((current) => {
      const accepted = current?.accepted || [];
      const dismissed = current?.dismissed || [];
      const proposalMap = new Map((current?.proposals || []).map((proposal) => [proposal.name, proposal]));
      for (const proposal of newProposals) {
        if (dismissed.includes(proposal.name) || accepted.includes(proposal.name)) continue;
        proposalMap.set(proposal.name, {
          ...proposal,
          value: String(proposal.value),
        });
      }
      const proposals = [...proposalMap.values()].sort(
        (left, right) => voiceFieldOrder.indexOf(left.name) - voiceFieldOrder.indexOf(right.name),
      );
      const missing = missingVoiceFields([...proposalMap.values()]);
      return {
        ...(current || {}),
        heard: details.heard ?? details.transcript ?? current?.heard ?? "",
        transcript: details.transcript ?? current?.transcript ?? "",
        focusedName: details.focusedName ?? current?.focusedName ?? "",
        message: details.message ?? current?.message ?? "",
        notes: details.notes ?? current?.notes ?? [],
        proposals,
        accepted,
        dismissed,
        missing,
      };
    });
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
    const recognizedInOtherField = !proposals.some((proposal) => proposal.name === field.name);
    const message = proposals.length
      ? recognizedInOtherField
        ? "A fala parece corresponder a outro campo. Confira a identificação antes de aceitar."
        : "Confira a sugestão. O formulário só muda quando você aceitar."
      : field.name === "packName"
        ? "Não reconheci o tipo da embalagem. Diga, por exemplo, “caixa”, “fardo” ou “pacote”. Nada foi alterado."
        : field.name === "packSize"
          ? "Não reconheci a quantidade por embalagem. Diga, por exemplo, “12 unidades por embalagem”. Nada foi alterado."
          : field.name === "minStock"
            ? "Não reconheci o estoque mínimo. Diga uma quantidade e sua unidade, como “3 fardos”. Nada foi alterado."
            : "Não entendi o valor para este campo. Nada foi alterado. Consulte os campos destacados e fale somente um deles.";
    mergeVoiceSuggestions(proposals, {
      heard: text,
      focusedName: field.name,
      message,
      notes: parsed.notes,
    });
  }
  function acceptVoiceProposal(name) {
    const proposal = voiceResult?.proposals?.find((item) => item.name === name);
    if (!proposal) return;
    const field = formRef.current?.elements.namedItem(name);
    if (!field) return;
    setVoiceFieldValue(field, proposal.value);
    setVoiceResult((current) => {
      if (!current) return current;
      const accepted = [...new Set([...current.accepted, name])];
      const missing = missingVoiceFields(current.proposals);
      return { ...current, accepted, missing };
    });
  }
  function rejectVoiceProposal(name) {
    setVoiceResult((current) => {
      if (!current) return current;
      const dismissed = [...new Set([...current.dismissed, name])];
      const proposals = current.proposals.filter((proposal) => proposal.name !== name);
      const missing = missingVoiceFields(proposals);
      return { ...current, proposals, dismissed, missing };
    });
  }
  function startNewVoiceAttempt() {
    setVoiceListening(false);
    setVoiceSessionKey((key) => key + 1);
    setVoiceResult((current) => current ? ({ ...current, dismissed: [], transcript: "", heard: "", message: "Sugestões preservadas. Ative o Orbit novamente e fale os valores destacados." }) : current);
  }
  function clearVoiceSuggestions() {
    setVoiceResult((current) => {
      if (!current) return current;
      const missing = missingVoiceFields([]);
      return {
        ...current,
        proposals: [],
        accepted: [],
        dismissed: [...new Set([...current.dismissed, ...current.proposals.map((proposal) => proposal.name)])],
        missing,
        message: "Sugestões apagadas. Os campos que faltam continuam destacados.",
      };
    });
  }
  function applyVoiceProduct(transcript) {
    if (focusedVoiceField() || !transcript.trim()) return;
    const result = parseProductVoice(transcript);
    const proposals = Object.entries(result.fields)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => ({ name, value }));
    const message = proposals.length
      ? "Revise as sugestões e aceite somente os campos que deseja aplicar."
      : "Ainda não entendi novos campos. Fale um dos valores destacados abaixo. Suas sugestões anteriores foram mantidas.";
    mergeVoiceSuggestions(proposals, {
      transcript,
      heard: transcript,
      message,
      notes: result.notes,
    });
  }
  async function submit(e) {
    e.preventDefault();
    const el = e.currentTarget,
      f = form(e);
    const previousImageId = edit?.imageId || "";
    const nextImageId = stagedImageId || previousImageId;
    const ok = await run("product", {
      ...f,
      barcode,
      id: edit?.id || "",
      imageId: nextImageId,
      minStock: Number(f.minStock),
      packSize: Number(f.packSize),
      price: cents(f.price),
      cost: cents(f.cost),
    });
    if (ok) {
      if (stagedImageId && previousImageId && previousImageId !== stagedImageId)
        await productImages.remove(tenantId, previousImageId).catch(() => {});
      setStagedImageId("");
      setDescriptionForImageSearch("");
      el.reset();
      setEdit(null);
      setCreating(false);
      setVoiceResult(null);
      setVoiceListening(false);
    }
  }
  usePanelBack(
    () => {
      setEdit(null);
      setCreating(false);
      setVoiceResult(null);
      setVoiceListening(false);
      setDescriptionForImageSearch("");
      discardStagedImage();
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
            setBarcode("");
            setDescriptionForImageSearch("");
            setImageError("");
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
            <div className="sm:col-span-3 rounded-xl border border-cyan-300/50 bg-cyan-50 p-4 dark:border-cyan-800/60 dark:bg-cyan-950/20">
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-cyan-700 text-2xl text-white" aria-hidden="true">🤖</div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">Converse com o Orbit para cadastrar</h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Ative a escuta para ditar o cadastro ou os valores que faltam. Para direcionar uma fala, clique primeiro no campo desejado. O Orbit cria uma sugestão e só altera o formulário após seu aceite. Pausar e reativar mantém as sugestões; recuse as indesejadas ou use “Nova tentativa de fala”.</p>
                  <div className="mt-3">
                    <VoiceDictation key={voiceSessionKey} onTranscript={applyVoiceProduct} onUtterance={applySpokenTextToFocusedField} onListeningChange={setVoiceListening} label="Ativar Orbit" activeLabel="Parar Orbit" />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">Exemplo: “Cadastrar Coca-Cola lata 350 ml, categoria Bebidas, venda 6 reais, custo 5 reais, caixa com 12 unidades e estoque mínimo de 3 fardos.”</p>
              {voiceResult && (
                <div className="mt-3 rounded-lg border border-cyan-200 bg-white/80 p-3 text-sm dark:border-cyan-800 dark:bg-slate-900/70" aria-live="polite">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">Sugestões do Orbit</p>
                      <p className="mt-1 text-xs text-slate-500">{voiceResult.proposals.length} campo(s) com sugestão. Aceite, recuse ou peça uma nova fala.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" secondary onClick={clearVoiceSuggestions}>Apagar sugestões</Button>
                      <Button type="button" secondary onClick={startNewVoiceAttempt}>Nova tentativa de fala</Button>
                    </div>
                  </div>
                  {voiceResult.message && <p className="mt-2">{voiceResult.message}</p>}
                  <div className="mt-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 dark:border-amber-600 dark:bg-amber-950/30">
                    <p className="font-semibold text-amber-900 dark:text-amber-100">
                      {voiceResult.missing.length ? "Ainda falta informar" : "Campos reconhecidos"}
                    </p>
                    {voiceResult.missing.length ? (
                      <>
                        <p className="mt-1 text-sm text-amber-900 dark:text-amber-100">Fale somente um dos campos destacados. Campos opcionais também aparecem aqui para você decidir se quer preenchê-los:</p>
                        <ul className="mt-2 list-inside list-disc text-amber-900 dark:text-amber-100">
                          {voiceResult.missing.map((field) => <li key={field}><b>{field}:</b> {voiceMissingTips[field] || "Diga o valor deste campo."}</li>)}
                        </ul>
                      </>
                    ) : (
                      <p className="mt-1 text-emerald-700 dark:text-emerald-300">Não há outros campos vazios no formulário. Confira as sugestões aceitas e os dados antes de salvar.</p>
                    )}
                  </div>
                  {voiceResult.proposals.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {voiceResult.proposals.map((proposal) => {
                        const accepted = voiceResult.accepted.includes(proposal.name);
                        const fromOtherField = voiceResult.focusedName && proposal.name !== voiceResult.focusedName;
                        return (
                          <div key={proposal.name} className="rounded-lg border border-cyan-200 p-3 dark:border-cyan-800">
                            <p className="font-semibold">{voiceFieldLabels[proposal.name] || proposal.name}{fromOtherField ? " • a fala corresponde a outro campo" : ""}</p>
                            <p className="mt-1 break-words">{proposal.value}</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {accepted
                                ? <span className="text-emerald-700 dark:text-emerald-300">Aceito e aplicado. Confira antes de salvar.</span>
                                : <Button type="button" secondary onClick={() => acceptVoiceProposal(proposal.name)}>Aceitar sugestão</Button>}
                              {!accepted && <Button type="button" secondary onClick={() => rejectVoiceProposal(proposal.name)}>Recusar</Button>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {voiceResult.notes.map((note) => <p key={note} className="mt-2 text-cyan-800 dark:text-cyan-200">{note}</p>)}
                  {voiceResult.dismissed.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">Sugestão recusada removida. Use “Nova tentativa de fala” para gerar outra proposta; depois ative o Orbit novamente.</p>
                  )}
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
            <Field
              label={u("description")}
              name="description"
              defaultValue={edit?.description || ""}
              maxLength={1000}
              onChange={(e) => setDescriptionForImageSearch(e.target.value)}
            />
            <div className="sm:col-span-3 rounded-lg border p-3">
              <p className="font-medium">Imagem do produto</p>
              <p className="mt-1 text-xs text-slate-500">Você pode pesquisar uma imagem online e baixá-la, ou anexar JPG, PNG ou WebP. O arquivo será associado ao produto ao salvar.</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {(stagedImageId || edit?.imageId) && <ProductImage tenantId={tenantId} product={{ id: edit?.id || "", imageId: stagedImageId || edit?.imageId }} />}
                <Field
                  label="Anexar imagem"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading}
                  onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }}
                />
                {(descriptionForImageSearch.trim() || edit?.description?.trim()) && <Button type="button" secondary onClick={() => {
                  const query = (formRef.current?.elements.namedItem("description")?.value || edit?.description || "").trim();
                  if (!query) return;
                  const url = new URL("https://www.google.com/search");
                  url.searchParams.set("tbm", "isch");
                  url.searchParams.set("q", query);
                  window.open(url.toString(), "_blank", "noopener,noreferrer");
                }}>Pesquisar imagem online</Button>}
                {stagedImageId && <Button type="button" secondary disabled={uploading} onClick={discardStagedImage}>Remover imagem selecionada</Button>}
                {edit?.imageId && !stagedImageId && <Button type="button" secondary disabled={busy || uploading} onClick={async () => {
                  if (await run("productImage", { id: edit.id, imageId: "" })) {
                    await productImages.remove(tenantId, edit.imageId).catch(() => {});
                    setEdit({ ...edit, imageId: "" });
                  }
                }}>{u("removePhoto")}</Button>}
              </div>
              {imageError && <p role="alert" className="mt-2 text-sm text-red-600">{imageError}</p>}
            </div>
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
                    setDescriptionForImageSearch("");
                    discardStagedImage();
                  }}
                >
                  {t("cancel")}
                </Button>
              )}
            </div>
          </form>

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
        {d.products.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">
            Quando seus produtos forem carregados, eles serão exibidos aqui.
          </div>
        ) : (
          <>
        <div className="mb-4 rounded-lg border border-cyan-300/50 p-3">
          <p className="font-medium">Encontrar produto com o Orbit</p>
          <p className="mt-1 text-xs text-slate-500">Fale o nome ou apresentação. O Orbit sugere uma busca; ela só é aplicada após sua confirmação.</p>
          <div className="mt-2"><VoiceDictation key="product-search-orbit" onUtterance={(text) => setVoiceSearchProposal(text.trim())} label="Falar busca" activeLabel="Parar busca" /></div>
          {voiceSearchProposal && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span>Buscar: <b>{voiceSearchProposal}</b></span>
            <Button type="button" secondary onClick={() => { setSearch(voiceSearchProposal); setVoiceSearchProposal(""); setPage(1); }}>Usar na busca</Button>
            <Button type="button" secondary onClick={() => setVoiceSearchProposal("")}>Recusar</Button>
          </div>}
        </div>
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
                  {allowed && !p.archived && <Button type="button" secondary onClick={() => { setEdit(p); setDescriptionForImageSearch(p.description || ""); setVoiceResult(null); setVoiceListening(false);
      setCreating(false); setBarcode(p.barcode || ""); setImageError(""); window.scrollTo({ top: 0 }); }}>{t("edit")}</Button>}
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
                        setDescriptionForImageSearch(p.description || "");
                        setVoiceResult(null);
                        setVoiceListening(false);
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
        {filtered.length > 0 && (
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
        )}
          </>
        )}
      </Card>
    </div>
  );
}
