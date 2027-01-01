import { isFirebase } from "../infrastructure/firebase";
import { productEditSnapshot } from "../../functions/src/domain/productEditConflict.js";
import { DEFAULT_PRODUCT_CATEGORIES } from "../domain/productCategories";
import { ProductPaymentPrices } from "../components/ProductPaymentPrices";
import { InventoryCountFields } from "../components/InventoryCountFields";
import { catalogCategoryKey, catalogCategoryGroups, sortCatalogProducts } from "../domain/productCatalog";
import { CatalogSearch, CatalogSort, CatalogFilterChip } from "../components/ProductCatalogControls";
import { productImages } from "../application/productImages";
import { revealProductField } from "../application/productFieldNavigation.js";
import { ProductImage } from "../components/ProductImage";
import { BarcodeCamera } from "../components/BarcodeCamera";
import { searchProducts } from "../domain/productDiscovery";
import { ManageItem } from "../components/ManageItem";
import { stockStatus } from "../domain/inventoryReports";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useRef, useEffect } from "react";
import { ProductVoicePreferences } from "../components/ProductVoicePreferences";
import { ProductVoiceCompact } from "../components/ProductVoiceCompact";
import { ProductVoiceFloating } from "../components/ProductVoiceFloating";
import { initialProductVoiceWindow } from "../domain/productVoiceWindow.js";
import { productSuggestionCase, productSuggestionWithCase, recaseProductSuggestions, pendingProductVoiceSuggestions, scopeProductVoiceProposals, restrictProductVoiceToMissing, productVoiceAcceptedAction, explicitProductVoiceEdit } from "../domain/productVoiceSuggestions";
import { VoicePanel, VoicePanelClose } from "../components/VoicePanel";
import { VoiceDictation } from "../components/VoiceDictation";
import { announceOrbitFeedback } from "../application/orbitFeedback";
import { Check, Eraser, X as XIcon, Bot, Mic, SlidersHorizontal, MessagesSquare, Lightbulb, ListChecks, CircleAlert, Package, Palette, Image as ImageIcon, FileText, Eye, ReceiptText, Coins, PencilLine, Sparkles, Settings2, Search, List as ListIcon, Archive, LayoutGrid, Table2, Minimize2 } from "lucide-react";
import { parseProductVoice } from "../domain/productVoice";
import { OrbitAIStatus } from "../components/OrbitAIStatus";
import { useTranslation } from "react-i18next";
import { Button, Table, Cell } from "../components/ui";
import { REQUIRED_PRODUCT_FIELDS, OPTIONAL_PRODUCT_FIELDS, inventoryStockTone } from "../domain/productCompletion.js";
import { ProductField as Field, ProductFieldLabel, productFieldSymbols, ProductCompletionContext } from "../components/ProductField";
import {
  can,
  cents,
} from "../domain/policy";
import { money, form } from "./shared";
const DEFAULT_PRODUCT_ICONS = [
  { id: "cart", label: "Carrinho / outros produtos", glyph: "cart" },
  { id: "drink", label: "Bebidas / drinks", glyph: "drink" },
  { id: "candy", label: "Balas e doces", glyph: "candy" },
  { id: "cigarette", label: "Cigarros", glyph: "cigarette" },
  { id: "package", label: "Embalagem", glyph: "package" },
  { id: "wine", label: "Vinho", glyph: "wine" },
];
const ICON_GLYPHS = { drink: "🥤", candy: "🍬", cigarette: "🚬", package: "📦", cart: "🛒", wine: "🍷", coffee: "☕", milk: "🥛", tag: "🏷️", box: "🧰" };
const normalizeCategoryKey = (value) => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLocaleLowerCase("pt-BR");
const normalizedVoice = (value) => String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();

const PRODUCT_ICON_SVG_NS = "http://www.w3.org/2000/svg";
const PRODUCT_ICON_SVG_TAGS = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const PRODUCT_ICON_SVG_METADATA_TAGS = new Set(["title", "desc", "metadata"]);
const PRODUCT_ICON_SVG_ATTRIBUTES = new Set([
  "viewBox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
  "fill-rule", "clip-rule", "fill-opacity", "stroke-opacity", "opacity", "stroke-dasharray", "stroke-dashoffset",
  "stroke-miterlimit", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points",
]);
function sanitizeProductIconSvg(source) {
  const raw = String(source || "").trim();
  if (!raw || raw.length > 12000 || typeof DOMParser === "undefined") {
    throw new Error("Cole um SVG válido de até 12 KB.");
  }
  const parsed = new DOMParser().parseFromString(raw, "image/svg+xml");
  const root = parsed.documentElement;
  if (parsed.querySelector("parsererror") || root?.localName !== "svg") {
    throw new Error("O arquivo ou código não contém um SVG válido.");
  }
  const cleanNumber = (value) => /^-?(?:\d+\.?\d*|\.\d+)(?:px|em|rem|%)?$/i.test(value);
  const cleanColor = (value) => /^(?:none|currentColor|#[0-9a-f]{3,8}|[a-z]{1,20})$/i.test(value);
  const copyNode = (node, isRoot = false) => {
    if (node.nodeType !== 1) {
      if (node.nodeType === 3 && node.textContent.trim()) throw new Error("O SVG não pode conter texto ou código ativo.");
      return null;
    }
    const tag = node.localName;
    if (PRODUCT_ICON_SVG_METADATA_TAGS.has(tag)) return null;
    if (!PRODUCT_ICON_SVG_TAGS.has(tag) || (!isRoot && tag === "svg")) {
      throw new Error("O SVG contém um elemento não permitido. Use apenas formas e caminhos vetoriais.");
    }
    const copy = document.createElementNS(PRODUCT_ICON_SVG_NS, tag);
    for (const attribute of [...node.attributes]) {
      const name = attribute.name;
      const value = attribute.value.trim();
      if (name === "xmlns" && isRoot && value === PRODUCT_ICON_SVG_NS) continue;
      if (/^on/i.test(name) || ["href", "xlink:href", "style"].includes(name.toLowerCase())) {
        throw new Error("O SVG contém referências ou código ativo que não são aceitos.");
      }
      if (!PRODUCT_ICON_SVG_ATTRIBUTES.has(name)) continue;
      let valid = false;
      if (name === "viewBox") valid = /^-?[\d.]+[ ,]+-?[\d.]+[ ,]+[\d.]+[ ,]+[\d.]+$/.test(value);
      else if (["fill", "stroke"].includes(name)) valid = cleanColor(value);
      else if (name === "stroke-linecap") valid = /^(butt|round|square)$/i.test(value);
      else if (name === "stroke-linejoin") valid = /^(miter|round|bevel)$/i.test(value);
      else if (["fill-rule", "clip-rule"].includes(name)) valid = /^(nonzero|evenodd)$/i.test(value);
      else if (name === "d") valid = /^[a-z0-9.,+\-\s]+$/i.test(value);
      else if (["points", "stroke-dasharray"].includes(name)) valid = /^-?[\d.,+\s]+$/.test(value);
      else if (["opacity", "fill-opacity", "stroke-opacity"].includes(name)) valid = /^(?:0|1|0?\.\d+)$/.test(value);
      else if (name === "stroke-miterlimit") valid = cleanNumber(value);
      else if (["width", "height", "stroke-width", "stroke-dashoffset", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2"].includes(name)) valid = cleanNumber(value);
      if (!valid) throw new Error("O atributo " + name + " tem um valor inválido no SVG.");
      copy.setAttribute(name, value);
    }
    if (isRoot) {
      if (!copy.getAttribute("viewBox")) throw new Error("O SVG precisa informar viewBox para manter o ícone proporcional.");
      copy.setAttribute("xmlns", PRODUCT_ICON_SVG_NS);
      copy.setAttribute("width", "24");
      copy.setAttribute("height", "24");
      if (!copy.hasAttribute("fill")) copy.setAttribute("fill", "currentColor");
    }
    for (const child of [...node.children]) copy.appendChild(copyNode(child));
    return copy;
  };
  const safe = copyNode(root, true);
  if (!safe.querySelector("path, circle, rect, line, polyline, polygon, ellipse")) {
    throw new Error("O SVG não possui formas ou caminhos para desenhar o ícone.");
  }
  return new XMLSerializer().serializeToString(safe);
}

/** Cadastro de produto; embalagem tem fator fixo e preço é sempre por unidade-base. */
function ProductVoiceModes({ mode, onChange, canEdit, disabled, compact = false }) {
  return <div className={compact ? "grid grid-cols-2 gap-1.5 [&_button]:min-w-0 [&_button]:px-2 [&_button]:text-xs" : "flex flex-wrap gap-2"} role="group" aria-label="Operação por voz">
    <Button type="button" secondary={mode !== "search"} aria-pressed={mode === "search"} disabled={disabled}
      onClick={() => onChange("search")}><Search size={16} className="mr-2 inline" /> Buscar produtos</Button>
    {canEdit && <Button type="button" secondary={mode !== "product"} aria-pressed={mode === "product"} disabled={disabled}
      onClick={() => onChange("product")}><PencilLine size={16} className="mr-2 inline" /> Cadastrar produto</Button>}
  </div>;
}

function ProductSectionIcon({ icon: Icon }) {
  return <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan-700/10 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-200" aria-hidden="true">
    <Icon size={19} />
  </span>;
}

function ProductDisclosureIcon({ open }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200" aria-hidden="true">
      <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}

export function Products({ data: d, member, run, busy, tenantId, simulation = false, productVoiceState = initialProductVoiceWindow, dispatchProductVoice }) {
  const { t } = useTranslation();
  const voiceView = productVoiceState.view;
  const voicePanelOpen = voiceView !== "closed";
  const [showArchived, setShowArchived] = useState(false);
  const [listCardOpen, setListCardOpen] = useState(false);
  const [newCardOpen, setNewCardOpen] = useState(() => !d.products?.length);
  const [variantFilter, setVariantFilter] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState("cards");
  const formRef = useRef(null);
  const voiceFocusedFieldRef = useRef(null);
  const voiceTargetFieldRef = useRef([]);
  const productVoiceControlRef = useRef(null);
  const searchVoiceControlRef = useRef(null);
  const suggestionVoiceControlRef = useRef(null);
  const uppercasePreferenceKey = `orbita:product-voice-uppercase:${tenantId}:${member?.uid || ""}`;
  const voiceScopePreferenceKey = `orbita:product-voice-only-missing:${tenantId}:${member?.uid || ""}`;
  const [productVoiceStatus, setProductVoiceStatus] = useState("");
  const [searchVoiceStatus, setSearchVoiceStatus] = useState("");
  const [suggestionVoiceStatus, setSuggestionVoiceStatus] = useState("");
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
    [generalVoiceListening, setVoiceListening] = useState(false),
    [suggestionVoiceListening, setSuggestionVoiceListening] = useState(false),
    [searchVoiceListening, setSearchVoiceListening] = useState(false),
    [voicePurpose, setVoicePurpose] = useState(() => can(member, "products.write") ? "product" : "search"),
    [voiceEditingField, setVoiceEditingField] = useState(""),
    [voiceAttentionExpanded, setVoiceAttentionExpanded] = useState(true),
    [voiceSelectedExampleExpanded, setVoiceSelectedExampleExpanded] = useState(true),
    [voiceSuggestionsExpanded, setVoiceSuggestionsExpanded] = useState(true),
    [voiceSuggestionAction, setVoiceSuggestionAction] = useState("accept"),
    [identityVisualExpanded, setIdentityVisualExpanded] = useState(false),
    [productIconExpanded, setProductIconExpanded] = useState(true),
    [productImageExpanded, setProductImageExpanded] = useState(true),
    [manualProductInfoExpanded, setManualProductInfoExpanded] = useState(false),
    [manualDescriptionExpanded, setManualDescriptionExpanded] = useState(false),
    [manualPreviewExpanded, setManualPreviewExpanded] = useState(false),
    [manualInvoiceExpanded, setManualInvoiceExpanded] = useState(false),
    [manualPricingExpanded, setManualPricingExpanded] = useState(false),
    [orbitAssistantExpanded, setOrbitAssistantExpanded] = useState(false),
    [orbitConversationExpanded, setOrbitConversationExpanded] = useState(false),
    [voiceMicrophoneExpanded, setVoiceMicrophoneExpanded] = useState(true),
    [voiceConfigurationExpanded, setVoiceConfigurationExpanded] = useState(false),
    [voiceExampleExpanded, setVoiceExampleExpanded] = useState(true),
    [voiceGuidanceExpanded, setVoiceGuidanceExpanded] = useState(false),
    [manualFieldsExpanded, setManualFieldsExpanded] = useState(false),
    [expandedVoiceProposals, setExpandedVoiceProposals] = useState([]),
    [selectedVoiceProposals, setSelectedVoiceProposals] = useState([]),
    suggestionMicReplaceRef = useRef(""),
    [selectedPendingField, setSelectedPendingField] = useState([]),
    [uppercaseSuggestions, setUppercaseSuggestions] = useState(() => { if(simulation)return false; try { return localStorage.getItem(uppercasePreferenceKey) === "true"; } catch { return false; } }),
    [onlyMissingSuggestions, setOnlyMissingSuggestions] = useState(() => { if(simulation)return false; try { return localStorage.getItem(voiceScopePreferenceKey) === "true"; } catch { return false; } }),
    [submitError, setSubmitError] = useState(""),
    [voiceSessionKey, setVoiceSessionKey] = useState(0),
    [voiceTranscriptResetSignal, setVoiceTranscriptResetSignal] = useState(0),
    [voiceAcceptedPreviousValues, setVoiceAcceptedPreviousValues] = useState({}),
    [suggestionVoiceTranscriptResetSignal, setSuggestionVoiceTranscriptResetSignal] = useState(0),
    [stagedImageId, setStagedImageId] = useState(""),
    [stagedImageSource, setStagedImageSource] = useState(""),
    [voiceSearchProposal, setVoiceSearchProposal] = useState(""),
    [imageSearch, setImageSearch] = useState({ query: "", page: 1, results: [], index: 0, total: 0 }),
    [imageSearchLoading, setImageSearchLoading] = useState(false),
    [imageSearchError, setImageSearchError] = useState(""),
    [imageQueryInput, setImageQueryInput] = useState(""),
    [productPreviewRevision, setProductPreviewRevision] = useState(0),
    [showIconManager, setShowIconManager] = useState(false),
    [customIconLabel, setCustomIconLabel] = useState(""),
    [customIconSvg, setCustomIconSvg] = useState(""),
    [iconLabelDrafts, setIconLabelDrafts] = useState({}),
    [iconManagerError, setIconManagerError] = useState(""),
    [iconManagerBusy, setIconManagerBusy] = useState(false),
    [showCategoryManager, setShowCategoryManager] = useState(false),
    [categoryDraftName, setCategoryDraftName] = useState(""),
    [categoryDraftDescription, setCategoryDraftDescription] = useState(""),
    [categoryDraftIcon, setCategoryDraftIcon] = useState("cart"),
    [categoryEditingName, setCategoryEditingName] = useState(""),
    [categoryManagerBusy, setCategoryManagerBusy] = useState(false),
    [categoryManagerError, setCategoryManagerError] = useState(""),
    [categoryManagerMessage, setCategoryManagerMessage] = useState(""),
    [categoryManagerReturnToProposal, setCategoryManagerReturnToProposal] = useState(false);
  const voiceListening = generalVoiceListening || suggestionVoiceListening;
  function setVoicePanelOpen(open) {
    if (open) dispatchProductVoice?.("open");
    else {
      if (voiceListening || searchVoiceListening) globalThis.dispatchEvent(new CustomEvent("orbita:stop-voice"));
      dispatchProductVoice?.("close");
      setVoicePurpose(can(member, "products.write") ? "product" : "search");
    }
  }
  function closeProductVoicePanel() { setVoicePanelOpen(false); }
  function toggleProductVoice() {
    if (suggestionVoiceListening || (!generalVoiceListening && voiceEditingField && suggestionVoiceControlRef.current)) suggestionVoiceControlRef.current?.toggle();
    else productVoiceControlRef.current?.toggle();
  }
  function applyVoiceSearch() {
    if (searchVoiceListening || !voiceSearchProposal) return;
    setSearch(voiceSearchProposal); setSearchOpen(true); setVoiceSearchProposal(""); setPage(1); setListCardOpen(true); dispatchProductVoice?.("minimize");
    requestAnimationFrame(() => document.getElementById("product-list-card")?.scrollIntoView({block:"start"}));
  }
  const [productFormValues, setProductFormValues] = useState({});
  const [openInventory, setOpenInventory] = useState(false);
  const [productVoiceSettingsTarget, setProductVoiceSettingsTarget] = useState(null);
  const u = (key) => t("upgrade." + key);
  function productFieldValue(name, fallback = "", product = edit, values = productFormValues) {
    if (Object.prototype.hasOwnProperty.call(values, name)) return String(values[name] ?? "");
    if (name === "barcode") return String(barcode || product?.barcode || fallback || "");
    if (name === "price" || name === "cost") return String(product ? Number(product[name] || 0) / 100 : fallback || "");
    if (name === "unit") return String(product?.unit || fallback || "un");
    if (name === "productIcon") return String(product?.productIcon || fallback || "cart");
    if (name === "productColor") return String(product?.productColor || fallback || "#0f766e");
    return String(product?.[name] ?? fallback ?? "");
  }
  function missingVoiceFields(product = edit, values = productFormValues) {
    return trackedVoiceFields
      .filter(([name]) => {
        const value = Object.prototype.hasOwnProperty.call(values, name)
          ? values[name]
          : productFieldValue(name, "", product, values);
        return !String(value ?? "").trim();
      })
      .map(([, label]) => label);
  }
  function voiceTipValue(name, label) {
    const value = (fieldName) => String(productFieldValue(fieldName, "", edit, productFormValues) ?? "").trim();
    const pending = voiceResult?.proposals?.find((proposal) =>
      proposal.name === name && !voiceResult?.accepted?.includes(name) && String(proposal.value ?? "").trim()
    );
    if (pending) return String(pending.value).trim();
    const current = value(name);
    if (current) return current;

    const latestProduct = Array.isArray(d.products) ? d.products[0] : null;
    const productName = value("name") || String(latestProduct?.name || latestProduct?.invoiceName || "").trim();
    const variant = value("variant") || String(latestProduct?.variant || "").trim();
    if (name === "productFamily") {
      const family = String(latestProduct?.productFamily || "").trim();
      if (family) return family;
      const inferredBrand = productName
        .replace(/^mostrar\s+/i, "")
        .replace(/\s+(?:lata|garrafa|long neck|caixa|fardo|pacote|\d+(?:[,.]\d+)?\s*(?:ml|l|g|kg))\b.*$/i, "")
        .trim();
      return inferredBrand || "Coca-Cola";
    }
    if (name === "invoiceName") return [productName, variant].filter(Boolean).join(" ") || "nome do produto na nota";
    if (name === "description") return [productName, variant].filter(Boolean).join(" ") || "descrição do produto";
    if (name === "variant") return variant || "350 ml";
    if (name === "category") return String(latestProduct?.category || "").trim() || "Bebidas";
    if (name === "sku") return "PRD-001";
    if (name === "barcode") return "7891234567890";
    if (name === "unit") return "unidade";
    if (name === "packName") return "caixa";
    if (name === "packSize") return "12 unidades";
    if (name === "price") return "6 reais";
    if (name === "cost") return "5 reais";
    if (name === "minStock") return "3 unidades";
    const fallback = String(voiceFieldExamples[name] || voiceFieldExamplePlaceholders?.[name] || label || "valor desejado");
    return fallback.replace(/^(?:marca|família|código do produto|código interno|nome do produto|categoria|descrição|unidade-base|tipo de embalagem|cor|ícone)\s+/i, "").trim();
  }
  function voiceMissingTip(name, label) {
    let tip = voiceMissingTips[label] || "Informe este campo.";
    if (name === "productFamily") {
      const brandExample = voiceTipValue("productFamily", label);
      tip = "Diga a marca ou linha que identifica o produto. Exemplo: “família do produto " + brandExample + "”."; 
    } else if (name === "description") {
      tip = "Complete a descrição com características que diferenciem o produto, como tipo, modelo ou conservação.";
    } else if (name === "invoiceName") {
      tip = "Diga o nome que deve aparecer na nota fiscal.";
    } else if (name === "sku") {
      tip = "Informe um código interno curto e único, por exemplo “PRD-001”.";
    } else if (name === "barcode") {
      tip = "Informe o código de barras, falando os números em sequência.";
    }

    const targets = selectedPendingField.filter((targetName) => trackedVoiceFieldNames.has(targetName));
    const selectedOnlyThisField = targets.length === 1 && targets[0] === name;
    const valueToSay = voiceTipValue(name, label);
    const command = selectedOnlyThisField
      ? valueToSay
      : "cadastrar " + (voiceFieldPhrases[name] || label.toLowerCase()) + " " + valueToSay;
    return `${tip} (diga: ${command})`;
  }
  function voiceValuesFromProduct(product) {
    if (!product) return {};
    const values = Object.fromEntries(trackedVoiceFields.map(([name]) => {
      const value = name === "price" || name === "cost"
        ? Number(product[name] || 0) / 100
        : name === "unit"
          ? product.unit || "un"
          : product[name] ?? "";
      return [name, String(value)];
    }));
    values.productIcon = String(product.productIcon || "cart");
    values.productColor = String(product.productColor || "#0f766e");
    return values;
  }
  function resetVoiceProductForm(product = null, openVoice = false) {
    voiceTargetFieldRef.current = [];
    voiceFocusedFieldRef.current = null;
    const values = voiceValuesFromProduct(product);
    setProductFormValues(values);
    setSelectedPendingField([]);
    setSubmitError("");
    setVoiceListening(false);
    setVoicePanelOpen(openVoice);
    setVoiceEditingField("");
    setExpandedVoiceProposals([]);
    setSelectedVoiceProposals([]);
    setOrbitAssistantExpanded(false);
    setOrbitConversationExpanded(false);
    setManualFieldsExpanded(Boolean(product));
    setIdentityVisualExpanded(false);
    setManualProductInfoExpanded(Boolean(product));
    setManualDescriptionExpanded(false);
    setManualPreviewExpanded(false);
    setManualInvoiceExpanded(false);
    setManualPricingExpanded(Boolean(product));
    setVoiceSuggestionAction("accept");
    setVoiceResult({
      proposals: [], accepted: [], dismissed: [], notes: [],
      missing: missingVoiceFields(product, values), transcript: "", heard: "", message: "",
    });
  }
  function openProductEditor(product) {
    setOpenInventory(false);
    setEdit(product);
    setCreating(false);
    setNewCardOpen(true);
    resetVoiceProductForm(product);
    clearProductImageSearch();
    setBarcode(product.barcode || "");
    setImageError("");
    requestAnimationFrame(() => {
      const heading = document.getElementById("product-edit-heading");
      heading?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });
    });
  }
  const storedProductCategories = Array.isArray(d.settings.productCategories) ? d.settings.productCategories : [];
  const categoryMap = new Map(DEFAULT_PRODUCT_CATEGORIES.map((item) => [normalizeCategoryKey(item.name), item]));
  for (const item of storedProductCategories) {
    if (!item?.name) continue;
    const key = normalizeCategoryKey(item.name);
    categoryMap.set(key, { ...(categoryMap.get(key) || {}), ...item, isDefault: categoryMap.get(key)?.isDefault === true });
  }
  const productCategoryRecords = [...categoryMap.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const catalogProducts = d.products.filter(p => showArchived || !p.archived);
  const matching = searchProducts(catalogProducts.map(p => showArchived ? { ...p, archived: false } : p), search)
    .filter(p => (!variantFilter || p.variant === variantFilter) && (!lowOnly || stockStatus(p) !== "normal"));
  const categoryGroups = catalogCategoryGroups(catalogProducts, matching,
    new Map(productCategoryRecords.map(record => [catalogCategoryKey(record.name), record])), d.settings.locale);
  const filtered = matching.filter(p => !category || catalogCategoryKey(p.category) === category);
  const variants = [...new Set(catalogProducts.map(p => p.variant).filter(Boolean))].sort();
  const pages = Math.max(1, Math.ceil(filtered.length / 20)),
    currentPage = Math.min(page, pages),
    rows = sortCatalogProducts(filtered, sort.key + ":" + sort.direction, d.settings.locale)
      .slice((currentPage - 1) * 20, currentPage * 20);
  const customProductIcons = Array.isArray(d.settings.productIcons) ? d.settings.productIcons : [];
  const defaultProductIconIds = new Set(DEFAULT_PRODUCT_ICONS.map((item) => item.id));
  const productIconOptions = [
    ...DEFAULT_PRODUCT_ICONS.map((item) => {
      const saved = customProductIcons.find((icon) => icon.id === item.id);
      return saved?.deleted ? null : { ...item, ...saved, deleted: false, label: saved?.label || item.label, glyph: saved?.glyph || item.glyph };
    }).filter(Boolean),
    ...customProductIcons.filter((item) => !defaultProductIconIds.has(item.id) && !item.deleted),
  ];
  function categoryRecord(value) {
    const key = normalizeCategoryKey(value);
    return key ? productCategoryRecords.find((item) => normalizeCategoryKey(item.name) === key) || null : null;
  }
  function categoryIconAssociation(value) {
    return categoryRecord(value);
  }
  function applyCategoryIconAssociation(value) {
    const association = categoryIconAssociation(value);
    if (!association?.iconId) return;
    const iconField = formRef.current?.elements.namedItem("productIcon");
    if (iconField && productIconOptions.some((item) => item.id === association.iconId)) {
      setVoiceFieldValue(iconField, association.iconId);
    }
  }
  function openCategoryManager({ name = "", editingName = "", forProposal = false } = {}) {
    const current = categoryRecord(editingName || name);
    setCategoryDraftName(name || current?.name || "");
    setCategoryDraftDescription(current?.description || "");
    setCategoryDraftIcon(current?.iconId || productIconOptions.find((item) => item.id === "cart")?.id || productIconOptions[0]?.id || "cart");
    setCategoryEditingName(editingName || "");
    setCategoryManagerReturnToProposal(forProposal);
    setManualFieldsExpanded(true);
    setManualProductInfoExpanded(true);
    setCategoryManagerError("");
    setCategoryManagerMessage("");
    setShowCategoryManager(true);
  }
  async function saveProductCategory() {
    const name = categoryDraftName.trim();
    const description = categoryDraftDescription.trim();
    if (!name) {
      setCategoryManagerError("Informe o nome da categoria.");
      return;
    }
    if (name.length > 60 || description.length > 140) {
      setCategoryManagerError("Use até 60 caracteres no nome e 140 na descrição.");
      return;
    }
    const targetKey = normalizeCategoryKey(categoryEditingName);
    const duplicate = productCategoryRecords.find((item) => normalizeCategoryKey(item.name) === normalizeCategoryKey(name));
    if (duplicate && (!categoryEditingName || normalizeCategoryKey(duplicate.name) !== targetKey)) {
      setCategoryManagerError("Essa categoria já está cadastrada. Selecione-a na lista para editar.");
      return;
    }
    if (categoryEditingName && duplicate?.isDefault && normalizeCategoryKey(name) !== targetKey) {
      setCategoryManagerError("As categorias padrão podem ser personalizadas, mas não renomeadas.");
      return;
    }
    const next = productCategoryRecords.map((item) =>
      normalizeCategoryKey(item.name) === targetKey && categoryEditingName
        ? { ...item, name: item.isDefault ? item.name : name, description, iconId: categoryDraftIcon }
        : item
    );
    if (!categoryEditingName) next.push({ name, description, iconId: categoryDraftIcon, isDefault: false });
    setCategoryManagerBusy(true);
    setCategoryManagerError("");
    setCategoryManagerMessage("");
    try {
      await run("productCategories", { categories: next.map(({ name: categoryName, description: categoryDescription, iconId, isDefault }) => ({ name: categoryName, description: categoryDescription || "", iconId: iconId || "", isDefault: isDefault === true })) });
      if (categoryManagerReturnToProposal) {
        updateVoiceProposal("category", name);
      } else {
        const field = formRef.current?.elements.namedItem("category");
        if (field) {
          setVoiceFieldValue(field, name);
          captureProductFormValues();
        }
      }
      setCategoryManagerMessage("Categoria salva com sucesso.");
      setShowCategoryManager(false);
      setCategoryEditingName("");
      setCategoryManagerReturnToProposal(false);
    } catch (error) {
      setCategoryManagerError(error?.message || "Não foi possível salvar a categoria.");
    } finally {
      setCategoryManagerBusy(false);
    }
  }
  async function removeProductCategory(name) {
    const target = categoryRecord(name);
    if (!target || target.isDefault) return;
    setCategoryManagerBusy(true);
    setCategoryManagerError("");
    try {
      const next = productCategoryRecords.filter((item) => normalizeCategoryKey(item.name) !== normalizeCategoryKey(name));
      await run("productCategories", { categories: next.map(({ name: categoryName, description, iconId, isDefault }) => ({ name: categoryName, description: description || "", iconId: iconId || "", isDefault: isDefault === true })) });
      setCategoryManagerMessage("Categoria removida da lista. Produtos já cadastrados mantêm o texto salvo.");
    } catch (error) {
      setCategoryManagerError(error?.message || "Não foi possível remover a categoria.");
    } finally {
      setCategoryManagerBusy(false);
    }
  }
  function clearProductImageSearch() {
    setImageSearch({ query: "", page: 1, results: [], index: 0, total: 0 });
    setImageQueryInput("");
    setImageSearchError("");
  }
  function productImageSearchQuery() {
    const description = formRef.current?.elements.namedItem("description")?.value?.trim();
    if (description) return description;
    const enteredQuery = imageQueryInput.trim();
    if (enteredQuery) return enteredQuery;
    return [
      formRef.current?.elements.namedItem("name")?.value?.trim(),
      formRef.current?.elements.namedItem("variant")?.value?.trim(),
      formRef.current?.elements.namedItem("productFamily")?.value?.trim(),
    ].filter(Boolean).join(" ");
  }
  async function loadProductImageResults(query, page = 1, index = 0) {
    if(simulation)return;
    setImageSearchLoading(true);
    setImageSearchError("");
    try {
      const result = await productImages.searchPublic(tenantId, query, page);
      setImageSearch({ query: result.searchTerms || query, originalQuery: query, page, results: result.results || [], index: Math.min(index, Math.max(0, (result.results || []).length - 1)), total: result.total || 0 });
      if (!result.results?.length) setImageSearchError("A busca pública não encontrou uma imagem correspondente no catálogo do Open Food Facts. Alguns produtos não têm foto cadastrada. Anexe uma foto ou tire uma foto pela câmera do dispositivo.");
    } catch (error) {
      setImageSearchError(error.message || "Não foi possível pesquisar imagens agora.");
    } finally {
      setImageSearchLoading(false);
    }
  }
  async function searchProductImage() {
    const query = productImageSearchQuery();
    if (query.length < 3) {
      setImageSearchError("Preencha nome e apresentação ou a descrição completa do produto para pesquisar.");
      return;
    }
    await loadProductImageResults(query, 1, 0);
  }
  async function moveImageResult(direction) {
    const nextIndex = imageSearch.index + direction;
    if (nextIndex >= 0 && nextIndex < imageSearch.results.length) {
      setImageSearch({ ...imageSearch, index: nextIndex });
      return;
    }
    const nextPage = imageSearch.page + direction;
    if (nextPage < 1 || (imageSearch.total && (nextPage - 1) * 8 >= imageSearch.total)) return;
    await loadProductImageResults(imageSearch.query, nextPage, direction > 0 ? 0 : 7);
  }
  function proposeFromPublicProduct(item) {
    const text = normalizedVoice([item.name, item.brand, item.quantity, ...(item.categories || [])].join(" "));
    const isDrink = /beverage|drink|soda|soft-drink|water|juice|beer|wine|bebida|refrigerante|cerveja|agua|suco/.test(text);
    const isCandy = /candy|sweet|chocolate|gum|balas|doces|chiclete/.test(text);
    const isCigarette = /cigarette|tobacco|cigarro|tabaco/.test(text);
    const fields = {};
    const putIfEmpty = (name, value, acceptDefault = false) => {
      if (value == null || value === "") return;
      const field = formRef.current?.elements.namedItem(name);
      const current = String(field?.value || "").trim();
      const untouchedDefault = acceptDefault && current === acceptDefault;
      if (!current || untouchedDefault) fields[name] = value;
    };
    const brandAlreadyInName = item.brand && normalizedVoice(item.name).includes(normalizedVoice(item.brand));
    const displayName = [brandAlreadyInName ? "" : item.brand, item.name, item.quantity].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    putIfEmpty("name", item.name);
    putIfEmpty("productFamily", item.brand);
    putIfEmpty("description", displayName);
    putIfEmpty("invoiceName", displayName);
    putIfEmpty("barcode", item.barcode);
    if (item.quantity) {
      const size = item.quantity.match(/\d+(?:[.,]\d+)?\\s*(?:ml|l|kg|g|un)/i)?.[0];
      if (size) putIfEmpty("variant", size);
    }
    const category = isDrink ? "Bebidas" : isCandy ? "Balas" : isCigarette ? "Cigarros" : "";
    if (category) putIfEmpty("category", category);
    const icon = isDrink ? "drink" : isCandy ? "candy" : isCigarette ? "cigarette" : "";
    if (icon) {
      putIfEmpty("productIcon", icon, "cart");
      putIfEmpty("productColor", isDrink ? "#0ea5e9" : isCandy ? "#f59e0b" : "#64748b", "#0f766e");
    }
    const proposals = Object.entries(fields).map(([name, value]) => ({ name, value: String(value) }));
    mergeVoiceSuggestions(proposals, {
      heard: `Imagem/cadastro encontrado: ${displayName || item.name}`,
      message: proposals.length
        ? "O Orbit preparou sugestões usando os dados públicos do produto. Confira e aceite cada campo; nada foi preenchido automaticamente."
        : "Os campos já têm valores. A imagem selecionada ficará como sugestão; confira antes de usar.",
      notes: ["A imagem e os dados vêm do Open Food Facts; confira a identificação e a licença antes de cadastrar."],
    });
  }
  async function importPublicProductImage(item) {
    if(simulation)return;
    setImageSearchLoading(true);
    setImageSearchError("");
    try {
      const media = await productImages.importPublicImage(tenantId, item.imageUrl);
      if (stagedImageId) await productImages.remove(tenantId, stagedImageId);
      setStagedImageId(media.id);
      setStagedImageSource(item.productUrl || "https://world.openfoodfacts.org");
      proposeFromPublicProduct(item);
    } catch (error) {
      setImageSearchError(error.message || "Não foi possível importar essa imagem.");
    } finally {
      setImageSearchLoading(false);
    }
  }
  function iconIdFor(label) {
    const suffix = normalizedVoice(label).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
    return suffix ? `custom-${suffix}` : "";
  }
  async function saveCustomProductIcons(icons) {
    setIconManagerBusy(true);
    setIconManagerError("");
    try {
      const result = await run("productIcons", { icons });
      return result !== false;
    } catch (error) {
      setIconManagerError(error.message || "Não foi possível salvar os ícones.");
      return false;
    } finally {
      setIconManagerBusy(false);
    }
  }
  async function createCustomProductIcon() {
    const label = customIconLabel.trim();
    const id = iconIdFor(label);
    if (!label || !id) {
      setIconManagerError("Informe um nome para o ícone.");
      return;
    }
    if (productIconOptions.some((item) => item.id === id)) {
      setIconManagerError("Já existe um ícone com esse nome.");
      return;
    }
    if (!customIconSvg.trim()) {
      setIconManagerError("Cole o SVG do ícone ou envie um arquivo SVG.");
      return;
    }
    let svg;
    try { svg = sanitizeProductIconSvg(customIconSvg); } catch (error) {
      setIconManagerError(error.message || "Não foi possível validar o SVG.");
      return;
    }
    const icon = { id, label: label.slice(0, 40), svg };
    const saved = await saveCustomProductIcons([...customProductIcons.filter((item) => item.id !== id), icon]);
    if (saved) {
      setCustomIconLabel("");
      setCustomIconSvg("");
      const fileInput = formRef.current?.elements.namedItem("customIconSvgFile");
      if (fileInput) fileInput.value = "";
      setIconManagerError("");
    }
  }
  async function updateProductIconLabel(id) {
    const item = productIconOptions.find((icon) => icon.id === id);
    const label = String(iconLabelDrafts[id] ?? item?.label ?? "").trim();
    if (!item || !label) {
      setIconManagerError("Informe um nome para o ícone.");
      return;
    }
    const updated = { ...item, label: label.slice(0, 40) };
    const saved = await saveCustomProductIcons([...customProductIcons.filter((icon) => icon.id !== id), updated]);
    if (saved) setIconLabelDrafts((current) => ({ ...current, [id]: updated.label }));
  }
  async function removeProductIcon(id) {
    if (productIconOptions.length <= 1) {
      setIconManagerError("Mantenha pelo menos um ícone ativo na lista.");
      return;
    }
    const builtIn = DEFAULT_PRODUCT_ICONS.find((item) => item.id === id);
    const next = customProductIcons.filter((item) => item.id !== id);
    if (builtIn) {
      const current = customProductIcons.find((item) => item.id === id) || builtIn;
      next.push({ ...current, deleted: true });
    }
    await saveCustomProductIcons(next);
  }
  async function readCustomIconFile(file) {
    if (!file) return;
    if (!/\.svg$/i.test(file.name) && file.type !== "image/svg+xml") {
      setIconManagerError("Selecione um arquivo SVG.");
      return;
    }
    try {
      const safeSvg = sanitizeProductIconSvg(await file.text());
      setCustomIconSvg(safeSvg);
      setIconManagerError("");
    } catch (error) {
      setIconManagerError(error.message || "Não foi possível ler esse SVG.");
    }
  }
  async function upload(file) {
    if (!file || simulation) return;
    setUploading(true);
    setImageError("");
    let media;
    try {
      media = await productImages.upload(tenantId, file);
      if (stagedImageId) await productImages.remove(tenantId, stagedImageId);
      setStagedImageId(media.id);
      setStagedImageSource("");
    } catch (e) {
      setImageError(e.message);
    } finally {
      setUploading(false);
    }
  }
  async function discardStagedImage() {
    if (stagedImageId) {
      try { if(!simulation)await productImages.remove(tenantId, stagedImageId); } catch { /* limpeza pode ser repetida */ }
      setOpenInventory(false);
      setStagedImageId("");
      setStagedImageSource("");
    }
  }
  const allowed = can(member, "products.write");
  // Returning to the page after navigation is a new window opening, not a
  // minimization. Read-only profiles never enter the product editor mode.
  useEffect(() => {
    if (voicePanelOpen && allowed) return undefined;
    const frame = requestAnimationFrame(() => setVoicePurpose(allowed ? "product" : "search"));
    return () => cancelAnimationFrame(frame);
  }, [voicePanelOpen, allowed]);

  const voiceFieldLabels = {
    name: "Nome do produto",
    sku: "Código do produto",
    category: "Categoria / grupo",
    variant: "Tamanho / apresentação",
    productFamily: "Família / marca do produto",
    productColor: "Cor de identificação",
    productIcon: "Ícone do cartão",
    description: "Descrição do produto",
    invoiceName: "Nome do produto na nota",
    barcode: "Código de barras",
    unit: "Unidade-base",
    packName: "Tipo de embalagem",
    packSize: "Unidades por embalagem",
    price: "Preço de venda",
    cost: "Custo de compra",
    minStock: "Estoque mínimo",
  };
  const voiceMissingTips = {
    "Nome do produto": "Diga “nome do produto” e informe como ele é conhecido pelos clientes.",
    "Código do produto": "Diga “código do produto” ou “código interno” e informe um identificador único, por exemplo “PRD-001”.",
    "Categoria / grupo": "Diga uma categoria ampla, por exemplo “categoria bebidas”, “categoria balas” ou “categoria cigarros”.",
    "Tamanho / apresentação": "Diga, por exemplo, “lata 350 ml”.",
    "Família / marca do produto": "Diga a marca ou linha do produto. A categoria é o grupo amplo; a família identifica a marca ou linha.",
    "Descrição do produto": "Diga “descrição do produto” e informe tipo, modelo ou característica que diferencie o item.",
    "Nome do produto na nota": "Diga “nome do produto na nota” e informe o texto que deve aparecer na nota.",
    "Código de barras": "Diga “código de barras” e depois os números.",
    "Unidade-base": "Diga a unidade usada no estoque e nas vendas, por exemplo “unidade”.",
    "Tipo de embalagem": "Diga “tipo de embalagem caixa”, “fardo” ou “pacote”.",
    "Unidades por embalagem": "Diga quantas unidades vêm em cada embalagem, por exemplo “12 unidades por embalagem”.",
    "Preço de venda": "Diga “preço de venda 6 reais”.",
    "Custo de compra": "Diga “custo de compra 5 reais”.",
    "Estoque mínimo": "Diga uma quantidade e a unidade, por exemplo “estoque mínimo 3 fardos”.",
  };
  function focusedVoiceField() {
    const selectedNames = Array.isArray(voiceTargetFieldRef.current) ? voiceTargetFieldRef.current : [];
    for (const name of selectedNames) {
      const targeted = formRef.current?.elements.namedItem(name);
      if (targeted?.name) return targeted;
    }
    const active = document.activeElement;
    const isVoiceInput = (field) => {
      if (!formRef.current?.contains(field) || !trackedVoiceFieldNames.has(field?.name)) return false;
      if (field.tagName === "TEXTAREA" || field.tagName === "SELECT") return true;
      return field.tagName === "INPUT" && ["text", "search", "number", "tel", "url", "email", "color"].includes(field.type);
    };
    if (isVoiceInput(active)) {
      voiceFocusedFieldRef.current = active;
      return active;
    }
    return isVoiceInput(voiceFocusedFieldRef.current) ? voiceFocusedFieldRef.current : null;
  }
  const trackedVoiceFields = [
    ["name", "Nome do produto"], ["sku", "Código do produto"], ["category", "Categoria / grupo"],
    ["variant", "Tamanho / apresentação"], ["productFamily", "Família / marca do produto"],
    ["description", "Descrição do produto"], ["invoiceName", "Nome do produto na nota"],
    ["barcode", "Código de barras"], ["unit", "Unidade-base"], ["packName", "Tipo de embalagem"],
    ["packSize", "Unidades por embalagem"], ["price", "Preço de venda"], ["cost", "Custo de compra"],
    ["minStock", "Estoque mínimo"],
  ];
  const trackedVoiceFieldNames = new Set([...trackedVoiceFields.map(([name]) => name), "productIcon", "productColor"]);
  const requiredVoiceFieldNames = new Set(REQUIRED_PRODUCT_FIELDS);
  function activeVoiceTargetNames() {
    const fromRef = Array.isArray(voiceTargetFieldRef.current) ? voiceTargetFieldRef.current : [];
    const fromState = Array.isArray(selectedPendingField) ? selectedPendingField : [];
    return [...new Set([...fromRef, ...fromState])]
      .filter((name) => trackedVoiceFieldNames.has(name));
  }
  function parseProductVoiceForForm(text) {
    const enteredPackSize = Number(formRef.current?.elements.namedItem("packSize")?.value || 0);
    const pendingPackSize = Number(voiceResult?.proposals?.find((proposal) => proposal.name === "packSize")?.value || 0);
    const packSize = enteredPackSize || pendingPackSize;
    return parseProductVoice(text, { packSize, packSizePending: !enteredPackSize && pendingPackSize > 0 });
  }
  const numericProductFieldConfig = {
    packSize: { cue: "unidades por embalagem", min: 1, max: 100000, integer: true },
    price: { cue: "preço de venda", min: 0, decimalPlaces: 2 },
    cost: { cue: "custo de compra", min: 0, decimalPlaces: 2 },
    minStock: { cue: "estoque mínimo", min: 0, integer: true },
  };
  function parseNumericVoiceValue(name, value) {
    const config = numericProductFieldConfig[name];
    const spoken = String(value ?? "").trim();
    if (!config || !spoken) return "";
    const parsed = parseProductVoiceForForm(`${config.cue} ${spoken}`).fields[name];
    if (parsed === undefined || parsed === null || String(parsed).trim() === "") return "";
    const numeric = Number(String(parsed).replace(",", "."));
    if (!Number.isFinite(numeric) || numeric < config.min
      || (config.max !== undefined && numeric > config.max)
      || (config.integer && !Number.isInteger(numeric))) return "";
    if (config.decimalPlaces !== undefined) {
      const rounded = Math.round(numeric * (10 ** config.decimalPlaces)) / (10 ** config.decimalPlaces);
      if (rounded !== numeric) return "";
    }
    return String(numeric);
  }
  function sanitizeNumericEditorValue(name, value) {
    const config = numericProductFieldConfig[name];
    if (!config) return String(value ?? "");
    let text = String(value ?? "").replace(/[^0-9.,]/g, "");
    if (config.integer) return text.replace(/[.,].*$/, "");
    text = text.replace(",", ".");
    const dot = text.indexOf(".");
    if (dot >= 0) text = text.slice(0, dot + 1) + text.slice(dot + 1).replace(/\./g, "").slice(0, config.decimalPlaces || 2);
    return text;
  }
  function normalizeVoiceProposalValue(name, value) {
    return numericProductFieldConfig[name] ? parseNumericVoiceValue(name, value) : String(value ?? "");
  }
  function voiceSuggestionInputProps(name) {
    const config = numericProductFieldConfig[name];
    if (!config) return { type: "text" };
    return {
      type: "number",
      inputMode: config.integer ? "numeric" : "decimal",
      min: String(config.min),
      step: config.integer ? "1" : "0.01",
      ...(config.max !== undefined ? { max: String(config.max) } : {}),
    };
  }
  function resetVoiceCaptureForSelection(message) {
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    setVoiceResult((current) => current ? {
      ...current,
      transcript: "",
      heard: "",
      message: voiceListening ? message + " O microfone continua ativo." : message,
    } : current);
  }
  function toggleVoiceTarget(name) {
    const current = Array.isArray(voiceTargetFieldRef.current) ? voiceTargetFieldRef.current : [];
    const next = current.includes(name) ? current.filter((fieldName) => fieldName !== name) : [...current, name];
    voiceTargetFieldRef.current = next;
    setSelectedPendingField(next);
    if (voiceFocusedFieldRef.current?.name === name && !next.includes(name)) voiceFocusedFieldRef.current = null;
    resetVoiceCaptureForSelection(next.length
      ? `A fala anterior foi limpa. Agora o Orbit vai sugerir somente: ${next.map((fieldName) => voiceFieldLabels[fieldName] || fieldName).join(", ")}.`
      : (onlyMissingSuggestions ? "A fala anterior foi limpa. Modo geral: apenas campos vazios." : "A fala anterior foi limpa. Modo geral: todos os campos."));
  }
  function selectOnlyVoiceField(name) {
    if (!trackedVoiceFieldNames.has(name)) return;
    voiceTargetFieldRef.current = [name];
    voiceFocusedFieldRef.current = null;
    setSelectedPendingField([name]);
    resetVoiceCaptureForSelection(`O Orbit está preparado para ouvir somente: ${voiceFieldLabels[name] || name}.`);
  }
  function selectAllVoiceFields() {
    voiceTargetFieldRef.current = [];
    setSelectedPendingField([]);
    voiceFocusedFieldRef.current = null;
    resetVoiceCaptureForSelection((onlyMissingSuggestions ? "Seleção individual removida. Modo geral: apenas campos vazios." : "Seleção individual removida. Modo geral: todos os campos, inclusive os preenchidos."));
  }
  const currentVoiceMissing = missingVoiceFields(edit, productFormValues);
  const completeVoiceProposalNames = [...new Set((voiceResult?.proposals || [])
    .filter((proposal) => String(proposal.value ?? "").trim())
    .map((proposal) => proposal.name))];
  const pendingVoiceProposalNames = new Set((voiceResult?.proposals || [])
    .filter((proposal) => !voiceResult?.accepted?.includes(proposal.name) && String(proposal.value ?? "").trim())
    .map((proposal) => proposal.name));
  const selectedCompleteVoiceProposalNames = selectedVoiceProposals.filter((name) => completeVoiceProposalNames.includes(name));
  const selectedPendingVoiceProposalNames = selectedCompleteVoiceProposalNames.filter((name) => pendingVoiceProposalNames.has(name));
  const selectedAcceptedVoiceProposalNames = selectedCompleteVoiceProposalNames.filter((name) => voiceResult?.accepted?.includes(name));
  const unidentifiedVoiceFields = currentVoiceMissing
    .map((label) => ({ label, name: trackedVoiceFields.find(([, fieldLabel]) => fieldLabel === label)?.[0] }))
    .filter(({ name }) => name && !pendingVoiceProposalNames.has(name));
  function pendingVoiceFieldNames(required) {
    return currentVoiceMissing
      .map((label) => trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0])
      .filter((name) => name && requiredVoiceFieldNames.has(name) === required);
  }
  function toggleVoiceFieldGroup(names) {
    const group = [...new Set(names.filter((name) => trackedVoiceFieldNames.has(name)))];
    if (!group.length) return;
    const current = Array.isArray(voiceTargetFieldRef.current) ? voiceTargetFieldRef.current : [];
    const removeGroup = group.every((name) => current.includes(name));
    const next = removeGroup
      ? current.filter((name) => !group.includes(name))
      : [...new Set([...current, ...group])];
    voiceTargetFieldRef.current = next;
    setSelectedPendingField(next);
    if (voiceFocusedFieldRef.current && !next.includes(voiceFocusedFieldRef.current.name)) voiceFocusedFieldRef.current = null;
    resetVoiceCaptureForSelection(next.length
      ? `A fala anterior foi limpa. ${group.length} campos do grupo foram ${removeGroup ? "desmarcados" : "selecionados"} para áudio.`
      : (onlyMissingSuggestions ? "Seleção individual removida. Modo geral: apenas campos vazios." : "Seleção individual removida. Modo geral: todos os campos, inclusive os preenchidos."));
  }
  const voiceFieldPhrases = {
    name: "nome do produto", sku: "código do produto", category: "categoria",
    variant: "tamanho ou apresentação", productFamily: "marca do produto",
    productColor: "cor de identificação", productIcon: "ícone do cartão",
    description: "descrição do produto", invoiceName: "nome do produto na nota",
    barcode: "código de barras", unit: "unidade-base", packName: "tipo de embalagem",
    packSize: "unidades por embalagem", price: "preço de venda", cost: "custo de compra",
    minStock: "estoque mínimo",
  };
  const voiceFieldCommandPatterns = {
    name: /^(?:(?:o\s+)?nome\s+do\s+produto|nome)\s*/i,
    sku: /^(?:(?:c[oó]digo\s*(?:\/\s*sku|sku)|sku|c[oó]digo\s+(?:do\s+produto|interno)))\s*/i,
    category: /^(?:categoria(?:\s*\/\s*grupo)?|grupo)\s*/i,
    variant: /^(?:tamanho(?:\s*\/\s*apresenta[cç][aã]o)?|apresenta[cç][aã]o)\s*/i,
    productFamily: /^(?:fam[ií]lia(?:\s+(?:do\s+produto|\/\s*marca))?|marca(?:\s+do\s+produto)?)\s*/i,
    productColor: /^(?:a\s+)?(?:(?:paleta\s+de\s+)?cor(?:\s+(?:de\s+identifica[cç][aã]o|do\s+cart[aã]o|do\s+produto))?|paleta\s+de\s+cores)\s*/i,
    productIcon: /^(?:(?:ícone|icone)(?:\s+do\s+cart[aã]o)?)\s*/i,
    description: /^(?:descri[cç][aã]o(?:\s+do\s+produto)?)\s*/i,
    invoiceName: /^(?:nome\s+(?:do\s+produto\s+)?na\s+nota|nome\s+do\s+produto\s+na\s+nota)\s*/i,
    barcode: /^(?:c[oó]digo\s+de\s+barras?|barcode|ean)\s*/i,
    unit: /^(?:unidade(?:\s*[- ]\s*base)?)\s*/i,
    packName: /^(?:(?:tipo|nome)\s+da?\s+embalagem|embalagem)\s*/i,
    packSize: /^(?:unidades?\s+por\s+embalagem|quantidade\s+por\s+embalagem)\s*/i,
    price: /^(?:pre[cç]o\s+de\s+venda|valor\s+de\s+venda)\s*/i,
    cost: /^(?:custo\s+de\s+compra|valor\s+de\s+custo)\s*/i,
    minStock: /^(?:estoque\s+m[ií]nimo|m[ií]nimo)\s*/i,
  };
  const voiceFieldExamples = {
    name: "Produto exemplo 350 ml", sku: "código do produto PRD-001", category: "Bebidas",
    variant: "350 ml", productFamily: "marca Exemplo", productColor: "Amarelo",
    productIcon: "bebidas", description: "Produto exemplo 350 ml com característica informada",
    invoiceName: "Produto exemplo 350 ml", barcode: "7891234567890",
    unit: "unidade", packName: "caixa", packSize: "12 unidades por embalagem",
    price: "6 reais", cost: "5 reais", minStock: "3 fardos",
  };
  const voiceFieldExamplePlaceholders = {
    name: "nome", sku: "código interno", category: "categoria ou grupo",
    variant: "tamanho ou apresentação", productFamily: "marca ou linha",
    description: "descrição", invoiceName: "nome para a nota",
    barcode: "números do código de barras", unit: "unidade-base",
    packName: "tipo de embalagem", packSize: "quantidade por embalagem",
    price: "valor de venda", cost: "valor de custo", minStock: "quantidade mínima",
  };
  function voiceExampleText() {
    // O exemplo usa somente os dados necessários para cadastrar um produto.
    const mostRecentProduct = Array.isArray(d.products) ? d.products[0] : null;
    const productName = String(mostRecentProduct?.name || "Coca-Cola").trim();
    const packageName = String(mostRecentProduct?.packName || "caixa").trim();
    const packageSize = Number(mostRecentProduct?.packSize) > 0 ? Number(mostRecentProduct.packSize) : 12;
    const toVoiceMoney = (value, fallback) => {
      const amount = Number(value || 0) / 100;
      return amount > 0
        ? new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(amount) + (amount === 1 ? " real" : " reais")
        : fallback;
    };
    const salePrice = toVoiceMoney(mostRecentProduct?.price, "6 reais");
    const purchaseCost = toVoiceMoney(mostRecentProduct?.cost, "5 reais");
    const minimumStock = Number(mostRecentProduct?.minStock) > 0 ? Number(mostRecentProduct.minStock) : 3;
    return `“Cadastrar ${productName}, embalagem ${packageName} com ${packageSize} unidades, preço de venda ${salePrice}, custo de compra ${purchaseCost} e estoque mínimo de ${minimumStock} unidades.”`;
  }
  function selectedVoiceExample() {
    const selectedNames = selectedPendingField.filter((name) => trackedVoiceFieldNames.has(name));
    if (!selectedNames.length) return null;
    const names = selectedNames.filter((name) => !productFieldValue(name).trim());
    if (!names.length) return { count: 0, context: [], onlyDescription: false, text: "" };
    const fieldPrompts = {
      name: "o nome pelo qual o produto é conhecido",
      sku: "um código interno curto e único",
      category: "uma categoria da lista",
      variant: "o tamanho ou a apresentação",
      productFamily: "a família ou marca do produto",
      description: "características novas do produto",
      invoiceName: "o nome que deve aparecer na nota fiscal",
      barcode: "os números do código de barras em sequência",
      unit: "a unidade-base",
      packName: "o tipo de embalagem",
      packSize: "quantas unidades vêm em cada embalagem",
      price: "o preço de venda",
      cost: "o custo de compra",
      minStock: "a quantidade mínima em estoque",
    };
    const fieldLabels = Object.fromEntries(trackedVoiceFields);
    const identificationFields = [
      ["name", "nome do produto"], ["sku", "código do produto"],
      ["category", "categoria"], ["variant", "apresentação"],
      ["productFamily", "família ou marca"],
    ];
    const identificationReady = identificationFields.every(([name]) => productFieldValue(name).trim());
    const onlyDescription = names.length === 1 && names[0] === "description" && identificationReady;
    const identity = identificationFields
      .map(([name, label]) => [label, productFieldValue(name).trim()])
      .filter(([, value]) => value);
    const lines = onlyDescription
      ? [
          `Cadastrar ${identity.map(([label, value]) => `${label} ${value}`).join(", ")}.`,
          "Diga somente características novas para a descrição, sem repetir a identificação acima.",
        ]
      : names.map((name) => `Cadastrar ${fieldLabels[name] || voiceFieldLabels[name] || name}: diga ${fieldPrompts[name] || "o valor que deseja cadastrar"}.`);
    const contextFields = [
      ["name", "Nome"], ["variant", "Apresentação"], ["category", "Categoria"],
      ["productFamily", "Família / marca"],
    ];
    const context = onlyDescription ? [] : contextFields
      .map(([name, label]) => [label, productFieldValue(name).trim()])
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}: ${value}`);
    return {
      context,
      onlyDescription,
      lines,
      count: names.length,
    };
  }
  function editProductFieldWithVoice(name) {
    if (searchVoiceListening) globalThis.dispatchEvent(new CustomEvent("orbita:stop-voice"));
    setVoicePurpose("product");
    dispatchProductVoice?.("restore");
    const currentValue = productFieldValue(name).trim();
    const phrase = voiceFieldPhrases[name] || voiceFieldLabels[name] || name;
    const exampleValue = voiceFieldExamples[name] || "o valor desejado";
    const command = edit
      ? "Alterar " + phrase + " para " + exampleValue
      : "Criar campo " + phrase + " " + exampleValue;
    voiceTargetFieldRef.current = [name];
    setSelectedPendingField([name]);
    voiceFocusedFieldRef.current = null;
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    setVoiceResult((current) => ({
      ...(current || { proposals: [], accepted: [], dismissed: [], notes: [] }),
      transcript: "",
      heard: "",
      focusedName: name,
      missing: missingVoiceFields(),
      message: (edit ? "Produto existente: fale para alterar este campo. " : "Produto novo: fale para criar/preencher este campo. ")
        + (currentValue ? "Valor atual: " + currentValue + ". " : "")
        + "Exemplo: “" + command + "”. A fala anterior foi limpa; o microfone permanece no estado atual.",
    }));
    setOrbitAssistantExpanded(true);
    setTimeout(() => document.getElementById("orbit-product-assistant")?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  }
  function voiceFieldAction(name) {
    if (simulation || !productFieldValue(name).trim()) return null;
    return (
      <button type="button" className="rounded-lg border border-cyan-700/40 bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-900 hover:bg-cyan-100 dark:bg-cyan-950/30 dark:text-cyan-100 dark:hover:bg-cyan-900/50" onClick={() => editProductFieldWithVoice(name)}>
        Editar com Órbita
      </button>
    );
  }
  function normalizeProductFieldCommandValue(name, value) {
    const spoken = String(value || "").trim();
    const normalized = normalizedVoice(spoken).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    if (name === "productColor") {
      if (/^#[0-9a-f]{6}$/i.test(spoken)) return spoken;
      const colorValues = {
        amarelo: "#facc15", "amarelo claro": "#fef08a", "amarelo escuro": "#ca8a04",
        azul: "#0ea5e9", "azul claro": "#7dd3fc", "azul escuro": "#1d4ed8",
        "azul marinho": "#1e3a8a", "azul ciano": "#00ffff", "azul siames": "#00ffff",
        "azul royal": "#4169e1", "azul bebe": "#89cff0", "azul petroleo": "#005f69", "azul celeste": "#87ceeb",
        ciano: "#00ffff", turquesa: "#14b8a6",
        verde: "#10b981", "verde claro": "#86efac", "verde escuro": "#166534",
        "verde limao": "#32cd32", "verde musgo": "#556b2f", "verde bandeira": "#009739",
        oliva: "#808000", vermelho: "#ef4444", "vermelho claro": "#fca5a5",
        "vermelho escuro": "#991b1b", rosa: "#ec4899", pink: "#ff69b4", "rosa claro": "#f9a8d4",
        salmao: "#fa8072", roxo: "#8b5cf6", violeta: "#8b5cf6", lilas: "#c084fc", laranja: "#f97316",
        coral: "#fb7185", magenta: "#d946ef", vinho: "#722f37", terracota: "#e2725b",
        marrom: "#92400e", castanho: "#92400e", chocolate: "#7b3f00", bege: "#d6c3a1", creme: "#fffdd0",
        dourado: "#d4af37", prata: "#c0c0c0", preto: "#111827", branco: "#ffffff",
        "branco gelo": "#f8fafc", cinza: "#64748b", "cinza claro": "#cbd5e1", "cinza escuro": "#334155",
      };
      return colorValues[normalized] || "";
    }
    if (name === "productIcon") {
      const aliases = {
        bebida: "drink", bebidas: "drink", drink: "drink", drinks: "drink",
        bala: "candy", balas: "candy", doce: "candy", doces: "candy",
        cigarro: "cigarette", cigarros: "cigarette", embalagem: "package",
        pacotes: "package", outros: "cart", outro: "cart", vinho: "wine",
      };
      const match = productIconOptions.find((item) =>
        normalizedVoice(item.id) === normalized
        || normalizedVoice(item.label) === normalized
      );
      const alias = aliases[normalized];
      return match?.id || (productIconOptions.some((item) => item.id === alias) ? alias : "");
    }
    return spoken;
  }
  function renderProductIcon(icon, fallbackId, sizeClass = "text-xl") {
    if (icon?.svg) {
      try {
        const safeSvg = sanitizeProductIconSvg(icon.svg);
        return <span className="inline-grid place-items-center [&_svg]:h-6 [&_svg]:w-6" dangerouslySetInnerHTML={{ __html: safeSvg }} />;
      } catch {
        // Um SVG inválido nunca interrompe a tela; usa o símbolo de reserva.
      }
    }
    const fallback = productIconOptions.find((item) => item.id === fallbackId);
    const glyph = ICON_GLYPHS[icon?.glyph] || ICON_GLYPHS[fallback?.glyph] || ICON_GLYPHS[fallbackId] || ICON_GLYPHS.cart;
    return <span className={sizeClass}>{glyph}</span>;
  }
  function productCardPreview() {
    const read = (name, fallback = "") => productFieldValue(name, fallback).trim();
    const name = read("name", edit?.name || "");
    const invoiceName = read("invoiceName", edit?.invoiceName || "");
    const namingMode = read("namingMode", edit?.namingMode || "friendly");
    const enteredColor = read("productColor", edit?.productColor || "#0f766e");
    const color = /^#[0-9a-f]{6}$/i.test(enteredColor) ? enteredColor : "#0f766e";
    const iconId = read("productIcon", edit?.productIcon || "cart");
    const iconDef = productIconOptions.find((item) => item.id === iconId);
    return {
      name: namingMode === "invoice" && invoiceName ? invoiceName : name,
      category: read("category", edit?.category || ""),
      variant: read("variant", edit?.variant || ""),
      family: read("productFamily", edit?.productFamily || ""),
      sku: read("sku", edit?.sku || ""),
      packName: read("packName", edit?.packName || ""),
      packSize: read("packSize", edit?.packSize ? String(edit.packSize) : ""),
      unit: read("unit", edit?.unit || "un"),
      stock: edit?.stock ?? 0,
      price: read("price", edit ? String(edit.price / 100) : ""),
      color,
      glyph: ICON_GLYPHS[iconDef?.glyph] || ICON_GLYPHS[iconId] || ICON_GLYPHS.cart,
      iconSvg: iconDef?.svg || "",
      imageId: stagedImageId || edit?.imageId || "",
    };
  }
  function focusVoiceField(name) {
    setTimeout(() => {
      const field = formRef.current?.elements.namedItem(name);
      if (!field) return;
      voiceFocusedFieldRef.current = field;
      field.scrollIntoView({ behavior: "smooth", block: "center" });
      field.focus({ preventScroll: true });
    }, 0);
  }
  function focusRequiredProductField(name) {
    const currentForm = formRef.current;
    setManualFieldsExpanded(true);
    if (name === "name") setManualProductInfoExpanded(true);
    else setManualPricingExpanded(true);
    // Aguarda a exibição dos campos que estavam ocultos pelo modo de voz.
    requestAnimationFrame(() => {
      if (formRef.current === currentForm) revealProductField(currentForm, name);
    });
  }
  function voiceFieldVisible(name) {
    return Boolean(manualFieldsExpanded || productFieldValue(name).trim() || selectedPendingField.includes(name));
  }
  function missingRequiredVoiceFieldNames(values = productFormValues) {
    return [...requiredVoiceFieldNames].filter((name) => {
      const value = Object.prototype.hasOwnProperty.call(values, name)
        ? values[name]
        : name === "unit" ? edit?.unit || "un" : edit?.[name];
      return !String(value ?? "").trim();
    });
  }
  function syncSubmitError(values = productFormValues) {
    if (!submitError) return;
    const missing = missingRequiredVoiceFieldNames(values).map((name) => voiceFieldLabels[name] || name);
    setSubmitError(missing.length ? `Não é possível salvar ainda. Preencha os campos obrigatórios: ${missing.join(", ")}.` : "");
  }
  function readProductFormValues() {
    const form = formRef.current;
    if (!form) return productFormValues;
    return Object.fromEntries(
      Array.from(form.elements)
        .filter((field) => field.name)
        .map((field) => [field.name, field.value]),
    );
  }
  function captureProductFormValues() {
    const values = readProductFormValues();
    setProductFormValues(values);
    refreshVoiceMissing(values);
  }
  function handleProductFormChange(event) {
    captureProductFormValues();
    if (event.target?.name === "category") applyCategoryIconAssociation(event.target.value);
  }
  function refreshVoiceMissing(values = productFormValues) {
    setProductPreviewRevision((revision) => revision + 1);
    syncSubmitError(values);
    setVoiceResult((current) => {
      if (!current) return current;
      const accepted = current.accepted.filter((name) => {
        const proposal = current.proposals.find((item) => item.name === name);
        const fieldValue = Object.prototype.hasOwnProperty.call(values, name) ? values[name] : productFieldValue(name, "", edit, values);
        return proposal && normalizedFieldValue(name, fieldValue) === normalizedFieldValue(name, proposal.value);
      });
      return { ...current, accepted, missing: missingVoiceFields(edit, values) };
    });
  }
  function normalizedFieldValue(name, value) {
    if (["price", "cost", "packSize", "minStock"].includes(name)) {
      const number = Number(String(value ?? "").replace(",", "."));
      return Number.isFinite(number) ? String(number) : String(value ?? "").trim();
    }
    return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  }
  function savedVoiceFieldValue(name) {
    if (!edit) return undefined;
    if (name === "price" || name === "cost") return Number(edit[name] || 0) / 100;
    if (name === "productIcon") return edit.productIcon || "cart";
    if (name === "productColor") return edit.productColor || "#0f766e";
    return edit[name];
  }
  function proposalState(proposal, accepted) {
    const current = productFieldValue(proposal.name).trim();
    const hasCurrent = current !== "";
    const matches = hasCurrent && normalizedFieldValue(proposal.name, current) === normalizedFieldValue(proposal.name, proposal.value);
    const saved = savedVoiceFieldValue(proposal.name);
    const hasSaved = !!edit && saved !== undefined && saved !== null && String(saved).trim() !== "";
    const unchangedSinceSaved = hasSaved && normalizedFieldValue(proposal.name, current) === normalizedFieldValue(proposal.name, saved);
    const changedDuringEdit = !!edit && hasSaved && !unchangedSinceSaved;
    const recordLabel = !edit || !hasSaved ? "" : unchangedSinceSaved ? "Valor salvo" : "Valor editado; ainda não salvo";
    const formLabel = hasCurrent ? "Já preenchido no formulário" : "";
    if (hasCurrent && !matches) return { label: accepted ? "Aplicado; confira a alteração" : "Diferente do formulário", className: "border-red-500 bg-red-50 dark:bg-red-950/30", recordLabel, formLabel };
    if (matches) return { label: accepted ? "Aceito e igual ao formulário" : "Igual ao valor já preenchido", className: "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30", recordLabel, formLabel };
    if (changedDuringEdit) return { label: "Alterado nesta edição; ainda não foi salvo", className: "border-sky-500 bg-sky-50 dark:bg-sky-950/30", recordLabel, formLabel };
    if (hasSaved && unchangedSinceSaved) return { label: "Valor salvo no produto", className: "border-violet-500 bg-violet-50 dark:bg-violet-950/30", recordLabel, formLabel };
    if (hasCurrent) return { label: "Campo já preenchido; compare antes de aceitar", className: "border-amber-500 bg-amber-50 dark:bg-amber-950/30", recordLabel, formLabel };
    return { label: "Nova sugestão; aguarda sua confirmação", className: "border-cyan-400 bg-white/80 dark:bg-slate-900/70", recordLabel, formLabel };
  }
  function suggestionValue(name, value) {
    return productSuggestionCase(name, value, uppercaseSuggestions);
  }
  function setUppercaseSuggestionMode(enabled) {
    const next = Boolean(enabled);
    setUppercaseSuggestions(next);
    try { if(!simulation)localStorage.setItem(uppercasePreferenceKey, String(next)); } catch { /* mantenha nesta sessão */ }
    setVoiceResult(current => current ? { ...current, proposals: recaseProductSuggestions(current.proposals, current.accepted, next) } : current);
  }
  function setOnlyMissingSuggestionMode(enabled) {
    const next = Boolean(enabled);
    setOnlyMissingSuggestions(next);
    try { if(!simulation)localStorage.setItem(voiceScopePreferenceKey, String(next)); } catch { /* mantenha nesta sessão */ }
    // Retomar o modo geral, sem misturar o filtro novo com uma fala anterior.
    voiceTargetFieldRef.current = [];
    voiceFocusedFieldRef.current = null;
    setSelectedPendingField([]);
    setSelectedVoiceProposals([]);
    setVoiceTranscriptResetSignal(signal => signal + 1);
    const values = readProductFormValues();
    setVoiceResult(current => {
      if (!current) return current;
      const result = next ? restrictProductVoiceToMissing(current, values, voiceEditingField) : current;
      return { ...result, transcript: "", heard: "", focusedName: "", message: next
        ? "Modo geral: somente campos vazios. Sugestões gerais para campos preenchidos foram removidas; valores aceitos e a edição individual foram mantidos."
        : "Modo geral: todos os campos, inclusive os preenchidos. Confira e aceite cada alteração." };
    });
  }
  const productVoicePreferences = {
    uppercase: uppercaseSuggestions, onUppercaseChange: setUppercaseSuggestionMode,
    onlyMissing: onlyMissingSuggestions, onOnlyMissingChange: setOnlyMissingSuggestionMode,
  };
  function updateVoiceProposal(name, value, { spoken = false } = {}) {
    const config = numericProductFieldConfig[name];
    const normalized = config
      ? (spoken ? parseNumericVoiceValue(name, value) : sanitizeNumericEditorValue(name, value))
      : value;
    const nextValue = suggestionValue(name, normalized);
    if (spoken && config && !String(nextValue).trim()) {
      const message = name === "minStock" && /\b(caixas?|fardos?|pacotes?)\b/i.test(String(value))
        ? "Para converter caixas, fardos ou pacotes em unidades, informe primeiro quantas unidades há em cada embalagem."
        : `Não identifiquei um número válido para ${voiceFieldLabels[name] || name}. Fale somente a quantidade ou o valor.`;
      setVoiceResult((current) => current ? { ...current, message } : current);
      return;
    }
    setVoiceResult((current) => {
      if (!current) return current;
      const field = formRef.current?.elements.namedItem(name);
      const nextAccepted = current.accepted.filter((item) => item !== name
        || normalizedFieldValue(name, field?.value) === normalizedFieldValue(name, nextValue));
      return {
        ...current,
        accepted: nextAccepted,
        proposals: current.proposals.map((proposal) => proposal.name === name ? productSuggestionWithCase(proposal, normalized, uppercaseSuggestions) : proposal),
      };
    });
  }
  function clearVoiceProposal(name) {
    suggestionMicReplaceRef.current = name;
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    updateVoiceProposal(name, "");
    setVoiceResult((current) => current ? ({
      ...current,
      accepted: current.accepted.filter((item) => item !== name),
      transcript: "",
      heard: "",
      message: "Sugestão limpa. Digite neste campo ou ative o microfone exclusivo desta sugestão.",
    }) : current);
  }
  function startSuggestionVoice(name) {
    clearVoiceProposal(name);
    setVoiceResult((current) => current ? ({
      ...current,
      message: "Sugestão limpa. O Orbit está escutando somente " + (voiceFieldLabels[name] || name) + ". A primeira frase substituirá o valor; as seguintes serão acrescentadas.",
    }) : current);
  }
  function applySuggestionVoice(name, utterance) {
    const text = String(utterance || "").trim();
    if (!text) return;
    const parsedResult = parseProductVoiceForForm(text);
    const parsed = parsedResult.fields;
    let value = parsed[name];
    if (value === undefined && name === "cost" && parsed.price !== undefined) value = parsed.price;
    if (name === "productColor") value = normalizeProductFieldCommandValue(name, value ?? text) || String(value ?? text).trim();
    else if (numericProductFieldConfig[name]) value = parseNumericVoiceValue(name, value ?? text);
    else if (value === undefined) value = text;
    if (numericProductFieldConfig[name] && !String(value ?? "").trim()) {
      setVoiceResult((current) => current ? {
        ...current,
        notes: parsedResult.notes,
        message: name === "minStock" && /\b(caixas?|fardos?|pacotes?)\b/i.test(text)
          ? "Para converter a quantidade em unidades, informe quantas unidades há em cada embalagem."
          : `Não identifiquei um número válido para ${voiceFieldLabels[name] || name}. Fale somente a quantidade ou o valor.`,
      } : current);
      return;
    }
    const nextPart = String(value ?? "");
    const replace = suggestionMicReplaceRef.current === name;
    if (replace) suggestionMicReplaceRef.current = "";
    setVoiceResult((current) => {
      if (!current) return current;
      const existingProposal = current.proposals.find((proposal) => proposal.name === name);
      const existing = existingProposal?.rawValue ?? existingProposal?.value ?? "";
      const rawValue = replace || !String(existing).trim() ? nextPart : String(existing).trim() + " " + nextPart;
      const proposalValue = suggestionValue(name, rawValue);
      if (proposalValue.trim() !== String(existingProposal?.value ?? "").trim()) {
        announceOrbitFeedback("suggestion", "O Órbit identificou uma nova sugestão para revisar.", {
          userId: member?.uid,
          title: "Nova sugestão do Órbit",
        });
      }
      const field = formRef.current?.elements.namedItem(name);
      const accepted = current.accepted.filter((item) => item !== name
        || normalizedFieldValue(name, field?.value) === normalizedFieldValue(name, proposalValue));
      return {
        ...current,
        accepted,
        heard: text,
        proposals: current.proposals.map((proposal) => proposal.name === name ? productSuggestionWithCase(proposal, rawValue, uppercaseSuggestions) : proposal),
      };
    });
  }
  function openVoiceSuggestionEditor(name) {
    setVoiceListening(false);
    setVoiceSessionKey((key) => key + 1);
    suggestionMicReplaceRef.current = name;
    setVoiceEditingField(name);
  }
  function clearVoiceField(name) {
    const field = formRef.current?.elements.namedItem(name);
    if (!field) return;
    setVoiceFieldValue(field, "");
    syncSubmitError();
    setVoiceResult((current) => current ? {
      ...current,
      accepted: current.accepted.filter((item) => item !== name),
      missing: missingVoiceFields(),
      message: `${voiceFieldLabels[name] || name} foi limpo no formulário. Fale novamente ou aceite uma sugestão revisada.`,
    } : current);
    focusVoiceField(name);
  }
  const voiceFieldOrder = ["name", "category", "variant", "productFamily", "description", "invoiceName", "barcode", "unit", "packName", "packSize", "price", "cost", "minStock", "sku", "productIcon", "productColor"];
  function setVoiceFieldValue(field, value) {
    const normalizedValue = String(value ?? "");
    if (field.name === "barcode") setBarcode(normalizedValue);
    else field.value = normalizedValue;
    setProductFormValues((current) => ({ ...current, [field.name]: normalizedValue }));
    setProductPreviewRevision((revision) => revision + 1);
    if (field.name === "category") applyCategoryIconAssociation(normalizedValue);
  }
  function continueWithOrbitSuggestion() {
    const pending = new Set((voiceResult?.missing || [])
      .map((label) => trackedVoiceFields.find(([, fieldLabel]) => fieldLabel === label)?.[0])
      .filter(Boolean));
    const selected = activeVoiceTargetNames().filter((name) => pending.has(name));
    if (!selected.length) return;
    mergeVoiceSuggestions(selected.map((name) => ({ name, value: "" })), {
      focusedName: selected[0],
      message: "Sugestões em branco abertas para os campos selecionados. Edite o texto ou use o reconhecimento de voz.",
    });
    setVoiceEditingField(selected[0]);
    setTimeout(() => {
      document.getElementById("orbit-suggestion-" + selected[0])?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("orbit-suggestion-input-" + selected[0])?.focus();
    }, 0);
  }
  function mergeVoiceSuggestions(newProposals, details = {}) {
    const selectedNames = activeVoiceTargetNames();
    const selectedSet = new Set(selectedNames);
    const values = readProductFormValues();
    const scopedProposals = scopeProductVoiceProposals(newProposals, {
      selectedNames, onlyMissing: details.fromVoice === true && onlyMissingSuggestions, values,
    });
    const filteredAll = details.fromVoice === true && onlyMissingSuggestions && !selectedNames.length && newProposals.length > 0 && !scopedProposals.length;
    const existingProposals = new Map((voiceResult?.proposals || []).map((proposal) => [proposal.name, proposal]));
    const foundNewValue = scopedProposals.some((proposal) => {
      const nextValue = suggestionValue(proposal.name, normalizeVoiceProposalValue(proposal.name, proposal.value)).trim();
      const previousValue = String(existingProposals.get(proposal.name)?.value ?? "").trim();
      return nextValue && nextValue !== previousValue;
    });
    if (foundNewValue && (voiceListening || details.fromVoice === true)) {
      announceOrbitFeedback("suggestion", "O Órbit identificou um novo campo para revisar.", {
        userId: member?.uid,
        title: "Nova sugestão do Órbit",
      });
    }
    setVoiceResult((current) => {
      let accepted = current?.accepted || [];
      let dismissed = current?.dismissed || [];
      const proposalMap = new Map((current?.proposals || []).map((proposal) => [proposal.name, proposal]));
      if (selectedNames.length) {
        for (const name of proposalMap.keys()) {
          if (!selectedSet.has(name) && !accepted.includes(name)) proposalMap.delete(name);
        }
        // Accepted fields stay protected even when the user narrows the active voice filter.
        dismissed = dismissed.filter((name) => selectedSet.has(name));
      }
      for (const proposal of scopedProposals) {
        const explicitlyTargeted = selectedSet.has(proposal.name);
        const normalized = normalizeVoiceProposalValue(proposal.name, proposal.value);
        const action = productVoiceAcceptedAction({
          accepted: accepted.includes(proposal.name),
          allowRevision: explicitlyTargeted || (details.fromVoice === true && !onlyMissingSuggestions),
          currentValue: values[proposal.name], nextValue: normalized,
          normalize: value => normalizedFieldValue(proposal.name, value),
        });
        if (action === "keep") continue;
        dismissed = dismissed.filter((name) => name !== proposal.name);
        if (action === "revise") accepted = accepted.filter((name) => name !== proposal.name);
        proposalMap.set(proposal.name, productSuggestionWithCase(proposal, normalized, uppercaseSuggestions));
      }
      const proposals = [...proposalMap.values()].sort(
        (left, right) => voiceFieldOrder.indexOf(left.name) - voiceFieldOrder.indexOf(right.name),
      );
      const missing = missingVoiceFields();
      return {
        ...(current || {}),
        heard: details.heard ?? details.transcript ?? current?.heard ?? "",
        transcript: details.transcript ?? current?.transcript ?? "",
        focusedName: details.focusedName ?? current?.focusedName ?? "",
        message: filteredAll ? "Os campos identificados já estão preenchidos. Desmarque “Somente campos não preenchidos” para sugerir alterações." : details.message ?? current?.message ?? "",
        notes: details.notes ?? current?.notes ?? [],
        proposals,
        accepted,
        dismissed,
        missing,
      };
    });
  }
  function applySpokenTextToFocusedField(utterance) {
    const selectedNames = activeVoiceTargetNames();
    const field = selectedNames
      .map((name) => formRef.current?.elements.namedItem(name))
      .find((candidate) => candidate?.name) || focusedVoiceField();
    if (!field) return;
    const text = utterance.trim();
    const targetNames = selectedNames.length ? selectedNames : [field.name];
    const parsed = parseProductVoiceForForm(text);
    const parsedFields = Object.entries(parsed.fields).filter(([, value]) => value !== undefined);
    const command = text.match(/^\s*(?:ajustar|ajuste|alterar|altere|editar|edite|atualizar|atualize|criar|crie|cadastrar|cadastre|preencher|preencha)(?:\s+campo)?\s+/i);
    let explicitCommandValue = "";
    if (command && targetNames.length === 1) {
      const remainder = text.slice(command[0].length);
      const fieldPattern = voiceFieldCommandPatterns[targetNames[0]];
      if (fieldPattern?.test(remainder)) {
        explicitCommandValue = remainder.replace(fieldPattern, "").replace(/^(?:para|como|e|é|:|-)\s*/i, "").trim();
      }
    }
    const commandValue = explicitCommandValue
      ? normalizeProductFieldCommandValue(targetNames[0], explicitCommandValue)
      : "";
    const proposals = commandValue
      ? [{ name: targetNames[0], value: commandValue }]
      : parsedFields
          .filter(([name]) => targetNames.includes(name))
          .map(([name, value]) => ({
            name,
            value: name === "productColor"
              ? (normalizeProductFieldCommandValue(name, value) || String(value))
              : String(value),
          }));
    const otherProposals = commandValue
      ? []
      : parsedFields.filter(([name]) => !targetNames.includes(name));
    const normalizedText = normalizedVoice(text);
    const ignoredInstruction = ["ainda falta", "falta informar", "nao entendi"].some((phrase) => normalizedText.includes(phrase));
    const containsOtherFieldCue = /\b(?:estoque\s*m[ií]nimo|m[ií]nimo\s*(?:de\s*)?\d+|descri[cç][aã]o|categoria|fam[ií]lia|marca|pre[cç]o|valor|custo|compra|venda|c[oó]digo|sku|embalagem|unidades?\s+por)\b/i.test(text);
    if (!proposals.length && !parsedFields.length && !ignoredInstruction && !containsOtherFieldCue && targetNames.length === 1
      && !["packName", "packSize", "price", "cost", "minStock", "productIcon"].includes(targetNames[0])
      && field.type !== "number" && field.tagName !== "SELECT") {
      proposals.push({ name: targetNames[0], value: text });
    }
    if (!proposals.length && !parsedFields.length && targetNames.length === 1 && field.type === "number") {
      const number = text.match(/-?[0-9]+(?:[.,][0-9]+)?/);
      if (number) proposals.push({ name: targetNames[0], value: number[0].replace(",", ".") });
    }
    const otherFieldNames = [...new Set(otherProposals.map(([name]) => voiceFieldLabels[name] || name))];
    const targetLabel = targetNames.map((name) => voiceFieldLabels[name] || name).join(", ");
    const message = proposals.length
      ? `Confira as sugestões. Elas foram limitadas aos campos selecionados: ${targetLabel}.`
      : otherFieldNames.length
        ? `A fala parece corresponder a ${otherFieldNames.join(", ")}, que não está na seleção atual (${targetLabel}). Selecione esse campo ou fale somente os campos selecionados.`
        : targetNames.length > 1
          ? "Não identifiquei um valor para os campos selecionados. Fale o nome do campo junto com o valor, ou selecione apenas um campo."
          : targetNames[0] === "packName"
            ? "Não reconheci o tipo da embalagem. Diga, por exemplo, “caixa”, “fardo” ou “pacote”. Nada foi alterado."
            : targetNames[0] === "packSize"
              ? "Não reconheci a quantidade por embalagem. Diga, por exemplo, “12 unidades por embalagem”. Nada foi alterado."
              : targetNames[0] === "minStock"
                ? "Não reconheci o estoque mínimo. Diga uma quantidade e sua unidade, como “3 fardos”. Nada foi alterado."
                : targetNames[0] === "productColor"
                  ? "Não reconheci a cor. Diga uma cor simples, como azul, verde ou vermelho, ou fale o código hexadecimal."
                  : targetNames[0] === "productIcon"
                    ? "Não reconheci o ícone. Diga bebidas, balas, cigarros, embalagem, outros ou vinho."
                    : "Não entendi o valor para os campos selecionados. Nada foi alterado. Tente novamente ou ajuste a seleção.";
    mergeVoiceSuggestions(proposals, {
      heard: text,
      focusedName: targetNames.length === 1 ? targetNames[0] : "",
      message,
      notes: parsed.notes,
      fromVoice: true,
    });
  }
  function acceptVoiceProposal(name) {
    const proposal = voiceResult?.proposals?.find((item) => item.name === name);
    if (!proposal || !String(proposal.value ?? "").trim()) return;
    const field = formRef.current?.elements.namedItem(name);
    if (!field) return;
    const previousValue = String(field.value ?? "");
    const nextValue = name === "productColor"
      ? (normalizeProductFieldCommandValue(name, proposal.value) || proposal.value)
      : name === "category"
        ? (categoryRecord(proposal.value)?.name || proposal.value)
        : normalizeVoiceProposalValue(name, proposal.value);
    if (name === "category" && !categoryRecord(nextValue)) {
      dispatchProductVoice?.("expand");
      openCategoryManager({ name: String(nextValue || "").trim(), forProposal: true });
      setVoiceResult((current) => current ? {
        ...current,
        message: "Essa categoria ainda não está cadastrada. Revise o nome e salve-a na lista antes de aceitar a sugestão.",
      } : current);
      return;
    }
    if (numericProductFieldConfig[name] && !String(nextValue).trim()) return;
    setVoiceAcceptedPreviousValues((current) => ({ ...current, [name]: previousValue }));
    setVoiceFieldValue(field, nextValue);
    if (name === "barcode") field.value = String(nextValue);
    const acceptedValues = readProductFormValues();
    setProductFormValues(acceptedValues);
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    const remainingTargets = activeVoiceTargetNames().filter((targetName) => targetName !== name);
    voiceTargetFieldRef.current = remainingTargets;
    setSelectedPendingField(remainingTargets);
    syncSubmitError(acceptedValues);
    const missing = missingVoiceFields(edit, acceptedValues);
    setVoiceEditingField("");
    setExpandedVoiceProposals([]);
    setSelectedVoiceProposals((current) => current.filter((selectedName) => selectedName !== name));
    suggestionMicReplaceRef.current = "";
    setVoiceResult((current) => {
      if (!current) return current;
      const accepted = [...new Set([...current.accepted, name])];
      return {
        ...current,
        accepted,
        missing,
        transcript: "",
        heard: "",
        message: "Sugestão aceita e aplicada. Use “Limpar sugestão” para restaurar o valor anterior.",
      };
    });
  }
  function clearAcceptedVoiceProposal(name) {
    if (!voiceResult?.accepted?.includes(name)) return;
    const field = formRef.current?.elements.namedItem(name);
    if (!field) return;
    const previousValue = Object.prototype.hasOwnProperty.call(voiceAcceptedPreviousValues, name)
      ? voiceAcceptedPreviousValues[name]
      : "";
    setVoiceFieldValue(field, previousValue);
    if (name === "barcode") field.value = String(previousValue);
    const acceptedValues = readProductFormValues();
    setProductFormValues(acceptedValues);
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    syncSubmitError(acceptedValues);
    const missing = missingVoiceFields(edit, acceptedValues);
    setSelectedVoiceProposals((current) => current.filter((selectedName) => selectedName !== name));
    setVoiceAcceptedPreviousValues((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
    setVoiceResult((current) => current ? ({
      ...current,
      accepted: current.accepted.filter((acceptedName) => acceptedName !== name),
      missing,
      transcript: "",
      heard: "",
      message: "Sugestão limpa. O valor anterior do formulário foi restaurado.",
    }) : current);
  }
  function acceptSelectedVoiceProposals() {
    const selectedNames = selectedPendingVoiceProposalNames;
    if (!selectedNames.length) return;
    const acceptedNames = [];
    const previousValues = {};
    for (const name of selectedNames) {
      const proposal = voiceResult?.proposals?.find((item) => item.name === name);
      const field = formRef.current?.elements.namedItem(name);
      if (!proposal || !field || !String(proposal.value ?? "").trim()) continue;
      const value = name === "productColor"
        ? (normalizeProductFieldCommandValue(name, proposal.value) || proposal.value)
        : name === "category" ? categoryRecord(proposal.value)?.name : normalizeVoiceProposalValue(name, proposal.value);
      if (name === "category" && !value) continue;
      if (numericProductFieldConfig[name] && !String(value).trim()) continue;
      previousValues[name] = String(field.value ?? "");
      setVoiceFieldValue(field, value);
      if (name === "barcode") field.value = String(value);
      acceptedNames.push(name);
    }
    if (!acceptedNames.length) {
      setVoiceResult(current => current ? { ...current, message: "Revise as sugestões selecionadas. Uma categoria nova deve ser cadastrada antes de aceitar." } : current);
      return;
    }
    setVoiceAcceptedPreviousValues((current) => ({ ...current, ...previousValues }));
    const acceptedValues = readProductFormValues();
    setProductFormValues(acceptedValues);
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    const remainingTargets = activeVoiceTargetNames().filter((targetName) => !acceptedNames.includes(targetName));
    voiceTargetFieldRef.current = remainingTargets;
    setSelectedPendingField(remainingTargets);
    syncSubmitError(acceptedValues);
    setVoiceEditingField("");
    setExpandedVoiceProposals([]);
    setSelectedVoiceProposals((current) => current.filter((name) => !acceptedNames.includes(name)));
    suggestionMicReplaceRef.current = "";
    const missing = missingVoiceFields(edit, acceptedValues);
    setVoiceResult((current) => {
      if (!current) return current;
      const accepted = [...new Set([...current.accepted, ...acceptedNames])];
      return {
        ...current,
        accepted,
        missing,
        transcript: "",
        heard: "",
        message: acceptedNames.length === 1
          ? "Sugestão aceita e aplicada. Os cartões foram recolhidos."
          : acceptedNames.length + " sugestões aceitas e aplicadas. Os cartões foram recolhidos.",
      };
    });
  }
  function rejectVoiceProposal(name) {
    setSelectedVoiceProposals((current) => current.filter((selectedName) => selectedName !== name));
    setVoiceAcceptedPreviousValues((current) => { const next = { ...current }; delete next[name]; return next; });
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    setVoiceResult((current) => {
      if (!current) return current;
      const dismissed = [...new Set([...current.dismissed, name])];
      const proposals = current.proposals.filter((proposal) => proposal.name !== name);
      const missing = missingVoiceFields();
      return { ...current, proposals, accepted: current.accepted.filter((acceptedName) => acceptedName !== name), dismissed, missing, transcript: "", heard: "" };
    });
  }
  function rejectSelectedVoiceProposals() {
    const rejectedNames = selectedCompleteVoiceProposalNames
      .filter((name) => completeVoiceProposalNames.includes(name));
    if (!rejectedNames.length) return;
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    setVoiceAcceptedPreviousValues((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !rejectedNames.includes(name))));
    setSelectedVoiceProposals([]);
    setExpandedVoiceProposals((current) => current.filter((name) => !rejectedNames.includes(name)));
    setVoiceResult((current) => {
      if (!current) return current;
      const proposals = current.proposals.filter((proposal) => !rejectedNames.includes(proposal.name));
      const dismissed = [...new Set([...current.dismissed, ...rejectedNames])];
      return {
        ...current,
        proposals,
        accepted: current.accepted.filter((name) => !rejectedNames.includes(name)),
        dismissed,
        missing: missingVoiceFields(edit, productFormValues),
        transcript: "",
        heard: "",
        message: rejectedNames.length === 1
          ? "Sugestão recusada. O microfone continua no estado atual."
          : rejectedNames.length + " sugestões recusadas. O microfone continua no estado atual.",
      };
    });
  }
  function clearSelectedAcceptedVoiceProposals() {
    const names = [...selectedAcceptedVoiceProposalNames];
    if (!names.length) return;
    for (const name of names) {
      const field = formRef.current?.elements.namedItem(name);
      if (!field) continue;
      const previousValue = Object.prototype.hasOwnProperty.call(voiceAcceptedPreviousValues, name)
        ? voiceAcceptedPreviousValues[name]
        : "";
      setVoiceFieldValue(field, previousValue);
      if (name === "barcode") field.value = String(previousValue);
    }
    const acceptedValues = readProductFormValues();
    setProductFormValues(acceptedValues);
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    syncSubmitError(acceptedValues);
    const missing = missingVoiceFields(edit, acceptedValues);
    setSelectedVoiceProposals((current) => current.filter((name) => !names.includes(name)));
    setVoiceAcceptedPreviousValues((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !names.includes(name))));
    setVoiceResult((current) => current ? ({
      ...current,
      accepted: current.accepted.filter((name) => !names.includes(name)),
      missing,
      transcript: "",
      heard: "",
      message: names.length === 1
        ? "Sugestão limpa. O valor anterior do formulário foi restaurado."
        : names.length + " sugestões limpas. Os valores anteriores do formulário foram restaurados.",
    }) : current);
  }
  function startNewVoiceAttempt() {
    voiceFocusedFieldRef.current = null;
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    setVoiceResult((current) => current ? ({
      ...current,
      transcript: "",
      heard: "",
      message: voiceListening
        ? "Fala anterior limpa. As sugestões e os campos selecionados foram mantidos; o microfone continua ouvindo."
        : "Fala anterior limpa. As sugestões e os campos selecionados foram mantidos; ative o Orbit para continuar.",
    }) : current);
  }
  function clearVoiceSuggestions() {
    setVoiceAcceptedPreviousValues({});
    setVoiceTranscriptResetSignal((signal) => signal + 1);
    setVoiceEditingField("");
    setExpandedVoiceProposals([]);
    setSelectedVoiceProposals([]);
    setVoiceResult((current) => {
      if (!current) return current;
      const missing = missingVoiceFields();
      return {
        ...current,
        proposals: [],
        accepted: [],
        dismissed: [],
        missing,
        transcript: "",
        heard: "",
        message: "Sugestões apagadas. Os campos que faltam continuam destacados.",
      };
    });
  }
  function applyVoiceProduct(transcript) {
    if (!transcript.trim()) return;
    const selectedNames = activeVoiceTargetNames();
    if (selectedNames.length) {
      applySpokenTextToFocusedField(transcript);
      return;
    }
    const explicitEdit = explicitProductVoiceEdit(transcript, voiceFieldCommandPatterns);
    if (explicitEdit) {
      const value = normalizeProductFieldCommandValue(explicitEdit.name, explicitEdit.value);
      const normalized = normalizeVoiceProposalValue(explicitEdit.name, value);
      mergeVoiceSuggestions(normalized.trim() ? [{ name: explicitEdit.name, value: normalized }] : [], {
        transcript, heard: transcript, fromVoice: true,
        message: normalized.trim()
          ? "Alteração identificada. Confira o valor sugerido e aceite para aplicá-lo."
          : "Não reconheci um valor válido para este campo. Tente novamente.",
      });
      return;
    }
    const result = parseProductVoiceForForm(transcript);
    const proposals = Object.entries(result.fields)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => ({
        name,
        value: name === "productColor"
          ? (normalizeProductFieldCommandValue(name, value) || String(value))
          : String(value),
      }));
    const message = proposals.length
      ? (onlyMissingSuggestions ? "Modo geral: revise as sugestões para campos vazios e aceite o que deseja aplicar." : "Modo geral: revise as sugestões de todos os campos identificados e aceite somente o que deseja aplicar.")
      : "Ainda não identifiquei campos nesta fala. Suas sugestões anteriores foram mantidas; diga os dados em frases curtas ou selecione um campo específico.";
    mergeVoiceSuggestions(proposals, {
      transcript,
      heard: transcript,
      message,
      notes: result.notes,
      fromVoice: true,
    });
  }
  async function submit(e) {
    e.preventDefault();
    const el = e.currentTarget,
      f = form(e);
    const missingRequired = missingRequiredVoiceFieldNames();
    if (missingRequired.length) {
      const labels = missingRequired.map((name) => voiceFieldLabels[name] || name);
      setSubmitError(`Não é possível salvar ainda. Preencha os campos obrigatórios: ${labels.join(", ")}.`);
      setVoiceResult((current) => ({
        ...(current || { proposals: [], accepted: [], dismissed: [], notes: [] }),
        missing: missingVoiceFields(),
        message: "O cadastro só pode ser salvo depois que todos os campos obrigatórios estiverem preenchidos.",
      }));
      focusRequiredProductField(missingRequired[0]);
      return;
    }
    const numericChecks = [
      ["packSize", String(f.packSize ?? "").trim(), String(f.packSize ?? "").trim() === "" || (Number.isInteger(Number(f.packSize)) && Number(f.packSize) >= 1 && Number(f.packSize) <= 100000)],
      ["price", String(f.price ?? "").trim(), String(f.price ?? "").trim() === "" || (Number.isFinite(Number(f.price)) && Number(f.price) >= 0 && Number.isSafeInteger(Math.round(Number(f.price) * 100)))],
      ["cost", String(f.cost ?? "").trim(), String(f.cost ?? "").trim() === "" || (Number.isFinite(Number(f.cost)) && Number(f.cost) >= 0 && Number.isSafeInteger(Math.round(Number(f.cost) * 100)))],
      ["minStock", String(f.minStock ?? "").trim(), String(f.minStock ?? "").trim() === "" || (Number.isInteger(Number(f.minStock)) && Number(f.minStock) >= 0)],
    ];
    const invalidNumeric = numericChecks.find(([, , valid]) => !valid);
    if (invalidNumeric) {
      const name = invalidNumeric[0];
      setSubmitError(`Confira o campo ${voiceFieldLabels[name] || name}. Informe somente um número válido.`);
      focusRequiredProductField(name);
      return;
    }
    setSubmitError("");
    let paymentPrices;
    try { paymentPrices = JSON.parse(f.paymentPrices || "[]"); if (!Array.isArray(paymentPrices)) throw Error(); }
    catch { setSubmitError("Confira os nomes e preços das formas de pagamento."); return; }
    const discountEnabled = member?.role === "owner" && f.discountEnabled !== undefined ? f.discountEnabled === "true" : undefined;
    const openingInventory = !edit && openInventory && can(member, "stock.adjust")
      ? { counted:Number(f.inventoryCount), reason:f.inventoryReason } : undefined;
    if (openingInventory && (f.inventoryCount === "" || !Number.isSafeInteger(openingInventory.counted) || openingInventory.counted < 0 || !openingInventory.reason?.trim())) {
      setSubmitError("Informe uma quantidade válida e o motivo do inventário."); return;
    }
    const adjustment = edit && openInventory && can(member, "stock.adjust")
      ? { productId:edit.id, expectedStock:edit.stock, counted:Number(f.inventoryCount),
          reason:f.inventoryReason, kind:"count", requestId:crypto.randomUUID() } : null;
    if (adjustment && (f.inventoryCount === "" || !Number.isSafeInteger(adjustment.counted) ||
        adjustment.counted < 0 || !adjustment.reason?.trim())) {
      setSubmitError("Informe uma quantidade válida e o motivo do ajuste de estoque."); return;
    }
    const previousImageId = edit?.imageId || "";
    const nextImageId = stagedImageId || previousImageId;
    const ok = await run("product", {
      ...f,
      paymentPrices,
      ...(discountEnabled !== undefined ? { discountEnabled } : {}),
      ...(openingInventory ? { openingInventory } : {}),
      barcode,
      id: edit?.id || "",
      ...(isFirebase && edit ? { baseProduct: productEditSnapshot(edit) } : {}),
      imageId: nextImageId,
      imageSource: stagedImageId ? stagedImageSource : (edit?.imageSource || ""),
      minStock: Number(f.minStock),
      packSize: Number(f.packSize),
      price: cents(f.price),
      cost: cents(f.cost),
    });
    if (ok) {
      if (adjustment) {
        const counted = await run("inventoryCount", adjustment);
        if (!counted) {
          setSubmitError("Produto salvo, mas o estoque não foi ajustado. Atualize o saldo e revise a contagem em Estoque.");
          setOpenInventory(false);
          return;
        }
      }
      if (!simulation && !ok?.queued && stagedImageId && previousImageId && previousImageId !== stagedImageId)
        await productImages.remove(tenantId, previousImageId).catch(() => {});
      setStagedImageId("");
      setStagedImageSource("");
      clearProductImageSearch();
      el.reset();
      setEdit(null);
      setCreating(false);
      setNewCardOpen(false);
      setVoicePanelOpen(false);
      setVoiceAcceptedPreviousValues({});
      setVoiceResult(null);
      setVoiceListening(false);
    }
  }
  usePanelBack(
    () => {
      setEdit(null);
      setCreating(false);
      setNewCardOpen(false);
      setVoicePanelOpen(false);
      setVoiceAcceptedPreviousValues({});
      setVoiceResult(null);
      setVoiceListening(false);
      discardStagedImage();
      clearProductImageSearch();
    },
    newCardOpen && (!!edit || creating),
    10,
  );
  // O cabeçalho abre o editor antes de iniciar o cadastro por voz.
  useEffect(() => {
    if (!allowed) return undefined;
    if (voicePanelOpen && voicePurpose === "product" && !newCardOpen) {
      const frame = requestAnimationFrame(() => setNewCardOpen(true));
      return () => cancelAnimationFrame(frame);
    }
    if (!newCardOpen || edit || creating) return undefined;
    const frame = requestAnimationFrame(() => {
      setOpenInventory(false);
      setCreating(true);
      resetVoiceProductForm(null, voicePanelOpen);
      clearProductImageSearch();
      setBarcode("");
      setImageError("");
    });
    return () => cancelAnimationFrame(frame);
  });
  const missingRequiredProductFields = missingRequiredVoiceFieldNames(productFormValues);
  const completionValues = Object.fromEntries([...REQUIRED_PRODUCT_FIELDS, ...OPTIONAL_PRODUCT_FIELDS].map(name => [name, productFieldValue(name)]));
  const stockCount = openInventory ? (productFormValues.inventoryCount ?? Math.max(0, edit?.stock ?? 0)) : (edit?.stock ?? 0);
  const minStockTone = inventoryStockTone(stockCount, completionValues.minStock);
  const selectedExample = selectedVoiceExample();
  return (
    <div className="space-y-6">
      {!simulation && <ProductVoiceFloating view={voiceView}
        onMinimize={() => dispatchProductVoice?.("minimize")} onRestore={() => dispatchProductVoice?.("restore")}
        listening={voiceListening || searchVoiceListening} pending={pendingProductVoiceSuggestions(voiceResult).length + Number(Boolean(voiceSearchProposal))}
        onStop={searchVoiceListening ? () => searchVoiceControlRef.current?.toggle() : toggleProductVoice}>
        <ProductVoiceCompact listening={voicePurpose === "search" ? searchVoiceListening : voiceListening}
          status={voicePurpose === "search" ? searchVoiceStatus : voiceEditingField ? suggestionVoiceStatus : productVoiceStatus}
          onToggle={voicePurpose === "search" ? () => searchVoiceControlRef.current?.toggle() : toggleProductVoice}
          toggleDisabled={voicePurpose === "product" && !edit && !creating}
          onExpand={() => dispatchProductVoice?.("expand")} onClose={closeProductVoicePanel}
          hasPending={pendingProductVoiceSuggestions(voiceResult).length > 0 || Boolean(voiceSearchProposal)}
          modes={<ProductVoiceModes compact mode={voicePurpose} onChange={setVoicePurpose} canEdit={allowed} disabled={voiceListening || searchVoiceListening}/>}
          preferences={voicePurpose === "product" ? productVoicePreferences : undefined}
          suggestions={voicePurpose === "search" ? (voiceSearchProposal ? [{name:"search",label:"Busca sugerida",value:voiceSearchProposal}] : []) :
            pendingProductVoiceSuggestions(voiceResult).map(proposal => {
              const current = productFieldValue(proposal.name).trim();
              return { ...proposal, label: voiceFieldLabels[proposal.name] || proposal.name,
                currentValue: current && normalizedFieldValue(proposal.name, current) !== normalizedFieldValue(proposal.name, proposal.value) ? current : undefined };
            })}
          onAccept={voicePurpose === "search" ? applyVoiceSearch : acceptVoiceProposal}
          onReject={voicePurpose === "search" ? () => setVoiceSearchProposal("") : rejectVoiceProposal}
          acceptDisabled={voicePurpose === "search" ? searchVoiceListening : busy}/>
      </ProductVoiceFloating>}
      {!simulation&&<VoicePanel open={voicePanelOpen && voicePurpose === "search"} label="Órbit por voz para produtos"
        minimized={voiceView !== "expanded"} onMinimize={() => dispatchProductVoice?.("compact")} onOutside={() => dispatchProductVoice?.("minimize")}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><ProductSectionIcon icon={Bot} /><h2 className="font-semibold">Órbit por voz</h2></div>
          <div className="flex shrink-0 items-center gap-2"><button type="button" className="grid size-10 place-items-center rounded-lg border border-slate-400/40" aria-label="Voltar ao card compacto" title="Voltar ao card compacto" onClick={() => dispatchProductVoice?.("compact")}><Minimize2 size={19}/></button><VoicePanelClose onClose={closeProductVoicePanel} confirmListening={searchVoiceListening} confirmPending={Boolean(voiceSearchProposal) || pendingProductVoiceSuggestions(voiceResult).length > 0} /></div>
        </div>
        <ProductVoiceModes mode={voicePurpose} onChange={setVoicePurpose} canEdit={allowed} disabled={searchVoiceListening || voiceListening} />
        <div className="space-y-3 rounded-xl border border-cyan-300/40 p-3">
          <div className="flex items-center gap-2"><ProductSectionIcon icon={Search} /><div>
            <h3 className="font-semibold">Buscar produtos</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">Fale nome, marca, categoria, tamanho ou código. Confirme a busca para ver os resultados.</p>
          </div></div>
          <VoiceDictation controlRef={searchVoiceControlRef} onStatusChange={setSearchVoiceStatus} showVoicePreference={false} hideVoiceSettings member={member} tenantId={tenantId} run={run}
            requireProfile={d.settings?.requireVoiceProfile === true} contextLabel="busca de produtos"
            onListeningChange={setSearchVoiceListening} onUtterance={text => setVoiceSearchProposal(text.trim())}
            label="Falar busca" activeLabel="Parar busca" onNewSession={() => setVoiceSearchProposal("")} />
          {voiceSearchProposal && <div className="space-y-2 rounded-lg border border-cyan-300/40 p-3 text-sm">
            <p>Busca sugerida: <b>{voiceSearchProposal}</b></p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={searchVoiceListening} onClick={applyVoiceSearch}>Pesquisar</Button>
              <Button type="button" secondary onClick={() => setVoiceSearchProposal("")}>Descartar</Button>
            </div>
          </div>}
        </div>
      </VoicePanel>}
      <details id="product-list-card" open={listCardOpen}
        onToggle={event => { if (event.target === event.currentTarget) setListCardOpen(event.currentTarget.open); }}
        className="rounded-2xl border border-slate-200 bg-surface shadow-sm dark:border-slate-700">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <ProductSectionIcon icon={ListIcon} />
          <span className="min-w-0 flex-1"><span className="block font-semibold">Listar produto</span>
            <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">Busque, filtre e consulte os produtos cadastrados.</span></span>
          <ProductDisclosureIcon open={listCardOpen} />
        </summary>
        <div className="space-y-4 border-t border-slate-200 p-5 dark:border-slate-700">
      {member.role === "owner" && d.products.length > 0 && (
        <label className="flex items-center gap-3 text-sm">
          <input
            className="h-4 w-4"
            name="showArchived"
            type="checkbox"
            checked={showArchived}
            onChange={(e) => { setShowArchived(e.target.checked); setCategory(""); setPage(1); }}
          />
          <Archive size={16} aria-hidden="true" /> {t("management.showArchived")}
        </label>
      )}

        {d.products.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">
            Quando seus produtos forem carregados, eles serão exibidos aqui.
          </div>
        ) : (
          <>
        <section className="space-y-3 rounded-xl border border-slate-400/30 p-3" aria-label="Busca e filtros">
          <div className="flex items-center gap-2 font-semibold"><SlidersHorizontal size={18} className="text-cyan-700 dark:text-cyan-300" /> Busca e filtros</div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1"><CatalogSearch open={searchOpen} value={search}
              onToggle={() => { setSearchOpen(!searchOpen); if (searchOpen) { setSearch(""); setPage(1); } }}
              onChange={value => { setSearch(value); setPage(1); }}/></div>
            <CatalogSort value={sort.key + ":" + sort.direction} onChange={value => {
              const [key, direction] = value.split(":"); setSort({ key, direction }); setPage(1);
            }}/>
          </div>
          <div className="flex flex-wrap items-center gap-2" aria-label="Filtrar por categoria">
            <CatalogFilterChip active={!category} label="Todos" count={matching.length} onClick={() => { setCategory(""); setPage(1); }}/>
            {categoryGroups.map(([key, group]) => <CatalogFilterChip key={key} active={category === key}
              {...group} settings={d.settings} onClick={() => { setCategory(category === key ? "" : key); setPage(1); }}/>)}
          </div>
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Field label={u("allSizes")} icon={productFieldSymbols.Layers3}>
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
          {(category || search || variantFilter || lowOnly) && <button type="button"
            className="flex items-center gap-2 self-center rounded-lg border border-slate-400/30 px-3 py-2 text-sm"
            onClick={() => { setCategory(""); setSearch(""); setVariantFilter(""); setLowOnly(false); setPage(1); }}>
            <XIcon size={16}/> Limpar filtros
          </button>}
        </div>
        </section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" aria-live="polite">{filtered.length} {u("productsFound")} · {catalogProducts.length} no catálogo</p>
          <div className="flex gap-2">
            <Button type="button" secondary={viewMode !== "cards"} onClick={() => setViewMode("cards")} aria-pressed={viewMode === "cards"}><LayoutGrid size={16} className="mr-2 inline" />{u("viewCards")}</Button>
            <Button type="button" secondary={viewMode !== "table"} onClick={() => setViewMode("table")} aria-pressed={viewMode === "table"}><Table2 size={16} className="mr-2 inline" />{u("viewTable")}</Button>
          </div>
        </div>
        {viewMode === "cards" ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {!rows.length && <p className="p-3 text-sm">Nenhum produto encontrado.</p>}
            {rows.map((display) => {
              const p = d.products.find((item) => item.id === display.id);
              const cardIcon = productIconOptions.find((item) => item.id === p.productIcon) || productIconOptions.find((item) => item.id === "cart");
              const cardColor = /^#[0-9a-f]{6}$/i.test(p.productColor || "") ? p.productColor : "#0f766e";
              return <article key={p.id} className="rounded-xl border border-t-4 bg-surface p-4 shadow-sm" style={{ borderColor: cardColor }}>
                <div className="flex items-start gap-3">
                  {p.imageId && <div className="space-y-1"><ProductImage tenantId={tenantId} product={p} />{p.imageSource && <a className="block text-[10px] text-slate-500 underline" href={p.imageSource.startsWith("https://world.openfoodfacts.org/") ? p.imageSource : "https://world.openfoodfacts.org"} target="_blank" rel="noreferrer">Fonte: Open Food Facts (CC BY-SA)</a>}</div>}
                  <div className="min-w-0 flex-1">
                    <b className="block">{p.namingMode === "invoice" && p.invoiceName ? p.invoiceName : p.name}</b>
                    <p className="text-sm font-semibold">{p.variant || `${p.packName} × ${p.packSize}`}</p>
                    <p className="text-xs text-slate-500">{p.productFamily ? `${p.productFamily} • ` : ""}{p.category || u("uncategorized")} {p.sku ? `• ${p.sku}` : ""}</p>
                  </div>
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white shadow-sm" style={{ backgroundColor: cardColor }} aria-label={`Ícone: ${cardIcon?.label || "produto"}`}>
                    {renderProductIcon(cardIcon, cardIcon?.id, "text-xl")}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                  <span>{p.stock} {p.unit} • {money(p.price, d.settings.currency)}</span>
                  {allowed && !p.archived && <Button type="button" secondary onClick={() => openProductEditor(p)}>{t("edit")}</Button>}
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
                      onClick={() => openProductEditor(p)}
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
        </div>
      </details>
      {allowed && <details id="product-editor-card" open={newCardOpen}
        onToggle={event => {
          if (event.target !== event.currentTarget) return;
          setNewCardOpen(event.currentTarget.open);
          if (!event.currentTarget.open && voicePurpose === "product") setVoicePanelOpen(false);
        }}
        className={`rounded-2xl border bg-surface shadow-sm ${edit ? "border-cyan-500 dark:border-cyan-700" : "border-slate-200 dark:border-slate-700"}`}>
        <summary onClick={event => { if (voiceListening || (voicePanelOpen && voicePurpose === "product")) event.preventDefault(); }} className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <ProductSectionIcon icon={PencilLine} />
          <span className="min-w-0 flex-1"><span className="block font-semibold">{t(edit ? "products.edit" : "products.new")}</span>
            <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">{t(edit ? "productEditorUX.editSummary" : "productEditorUX.newSummary")}</span></span>
          <ProductDisclosureIcon open={newCardOpen} />
        </summary>
        {(edit || creating) && <div className="border-t border-slate-200 p-5 dark:border-slate-700">
          <ProductCompletionContext.Provider value={completionValues}>
          <form
            ref={formRef}
            key={edit?.id || "new"}
            noValidate
             onSubmit={submit}
            onFocusCapture={(event) => {
               const target = event.target;
               if (target?.name && formRef.current?.contains(target) && trackedVoiceFieldNames.has(target.name)) {
                 voiceFocusedFieldRef.current = target;
               }
             }}
             onChange={handleProductFormChange}
             className="product-completion-form grid gap-4 sm:grid-cols-3"
          >
            <p className="sm:col-span-3 flex flex-wrap gap-x-4 gap-y-1 text-xs"><span className="text-red-700 dark:text-red-300">● Obrigatório pendente</span><span className="text-amber-700 dark:text-amber-300">● Opcional não informado</span></p>
            {edit && <div className="sm:col-span-3 flex items-start gap-3 rounded-xl border border-cyan-500/50 bg-cyan-50 p-4 text-cyan-950 dark:bg-cyan-950/40 dark:text-cyan-100">
              <ProductSectionIcon icon={PencilLine}/>
              <div className="min-w-0">
                <h2 id="product-edit-heading" tabIndex={-1} className="scroll-mt-24 text-lg font-bold focus:outline-none">{t("productEditorUX.editing")}</h2>
                <p className="break-words font-semibold">{edit.name}{edit.variant ? " · " + edit.variant : ""}{edit.sku ? " · " + edit.sku : ""}</p>
                <p className="mt-1 text-sm">{t("productEditorUX.editHint")}</p>
              </div>
            </div>}
            {!simulation&&<VoicePanel open={voicePanelOpen && voicePurpose === "product"}
              minimized={voiceView !== "expanded"} onMinimize={() => dispatchProductVoice?.("compact")} onOutside={() => dispatchProductVoice?.("minimize")}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2"><ProductSectionIcon icon={Bot} /><h2 className="font-semibold">Órbit por voz</h2></div>
                <div className="flex shrink-0 items-center gap-2"><button type="button" className="grid size-10 place-items-center rounded-lg border border-slate-400/40" aria-label="Voltar ao card compacto" title="Voltar ao card compacto" onClick={() => dispatchProductVoice?.("compact")}><Minimize2 size={19}/></button><VoicePanelClose onClose={closeProductVoicePanel} confirmListening={voiceListening} confirmPending={pendingProductVoiceSuggestions(voiceResult).length > 0 || Boolean(voiceSearchProposal)} /></div>
              </div>
              <ProductVoiceModes mode={voicePurpose} onChange={setVoicePurpose} canEdit={allowed} disabled={voiceListening || searchVoiceListening} />
              <OrbitAIStatus />
              <p className="text-sm text-slate-600 dark:text-slate-300">Fale sobre o produto. As sugestões ficam disponíveis para revisão no cadastro.</p>
              <VoiceDictation controlRef={productVoiceControlRef} onStatusChange={setProductVoiceStatus} contextLabel="cadastro de produtos" member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true} settingsPortalId="product-voice-settings" settingsPortalTarget={productVoiceSettingsTarget} onRequestVoiceSettings={() => {
                setOrbitAssistantExpanded(true); setVoiceConfigurationExpanded(true);
                requestAnimationFrame(() => document.getElementById("orbit-product-assistant")?.scrollIntoView({block:"start"}));
              }} key={voiceSessionKey} clearTranscriptSignal={voiceTranscriptResetSignal} onTranscript={applyVoiceProduct} onUtterance={applyVoiceProduct} onListeningChange={setVoiceListening} onNewSession={() => setVoiceResult((current) => ({
                        ...(current || { proposals: [], accepted: [], dismissed: [], notes: [] }),
                        transcript: "",
                        heard: "",
                        missing: missingVoiceFields(),
                        message: selectedPendingField.length
                          ? "Nova fala iniciada. Modo individual ativo; as sugestões anteriores foram mantidas."
                          : "Órbit ativo no modo geral. Fale naturalmente; as sugestões anteriores serão mantidas.",
                      }))} label="Ativar Orbit" activeLabel="Parar Orbit" />
              {voiceResult?.heard && <p className="rounded-lg bg-cyan-50 p-3 text-sm dark:bg-cyan-950/40"><b>Última fala:</b> {voiceResult.heard}</p>}
              {voiceResult?.message && <p role="status" className="text-sm">{voiceResult.message}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="button" secondary disabled={voiceListening} onClick={() => {
                  setOrbitAssistantExpanded(true); setVoiceConfigurationExpanded(true); 
                  requestAnimationFrame(() => document.getElementById("orbit-product-assistant")?.scrollIntoView({block:"start"}));
                }}><Settings2 size={16} className="mr-2 inline" /> Configurações</Button>
                <Button type="button" secondary disabled={voiceListening} onClick={() => {
                  setOrbitAssistantExpanded(true); setOrbitConversationExpanded(true); setVoiceSuggestionsExpanded(true); 
                  requestAnimationFrame(() => document.getElementById("orbit-product-assistant")?.scrollIntoView({block:"start"}));
                }}><ListChecks size={16} className="mr-2 inline" /> Revisar sugestões</Button>
              </div>
            <details
              id="orbit-product-assistant"
              open={orbitAssistantExpanded}
              onToggle={(event) => {
                if (event.target !== event.currentTarget) return;
                setOrbitAssistantExpanded(event.currentTarget.open);
              }}
              className="sm:col-span-3 rounded-xl border border-cyan-300/50 bg-cyan-50 dark:border-cyan-800/60 dark:bg-cyan-950/20"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-700 text-xl text-white" aria-hidden="true"><Bot size={22} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Configurações e revisão do Órbit</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Configure a fala e revise os campos sugeridos.</span>
                </span>
                <ProductDisclosureIcon open={orbitAssistantExpanded} />
              </summary>
              <div className="space-y-3 border-t border-cyan-300/50 p-4 dark:border-cyan-800/60">
              <details
                open={voiceConfigurationExpanded}
                onToggle={(event) => { if (event.target === event.currentTarget) setVoiceConfigurationExpanded(event.currentTarget.open); }}
                className="rounded-xl border border-cyan-200 bg-cyan-50/30 dark:border-cyan-900 dark:bg-slate-900/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={SlidersHorizontal} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">1. Configurações da fala</span>
                    <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Defina caixa alta e escolha quais campos o Órbit deve considerar.</span>
                  </span>
                  <ProductDisclosureIcon open={voiceConfigurationExpanded} />
                </summary>
                <div className="space-y-3 border-t border-cyan-200 p-3 dark:border-cyan-900">
                  <ProductVoicePreferences {...productVoicePreferences}/>
                  <p className="text-xs text-slate-600 dark:text-slate-300">Marque os campos que deseja preencher ou editar por voz. Uma seleção individual tem prioridade sobre o filtro geral.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" secondary onClick={selectAllVoiceFields}>{selectedPendingField.length ? "Limpar filtros e campos selecionados" : "Usar modo geral"}</Button>
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {selectedPendingField.length
                        ? `Modo individual: ${selectedPendingField.map((name) => voiceFieldLabels[name] || name).join(", ")}.`
                        : onlyMissingSuggestions ? "Modo geral: somente campos vazios." : "Modo geral: todos os campos."}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">O formulário só muda depois que você aceita uma sugestão. Ao mudar o filtro, a fala atual é limpa; no modo de campos vazios, sugestões pendentes para campos preenchidos são retiradas.</p>
                  {!onlyMissingSuggestions && <details className="rounded-md border border-cyan-500/40 p-2">
                    <summary className="cursor-pointer font-semibold text-sm">Selecionar campos já preenchidos para editar</summary>
                    <div className="mt-2 space-y-2">
                      {[...trackedVoiceFieldNames].filter(name => productFieldValue(name).trim()).map(name => <label key={name} className="flex items-start gap-2 text-sm">
                        <input type="checkbox" checked={selectedPendingField.includes(name)} onChange={() => toggleVoiceTarget(name)}/>
                        <span className="min-w-0 break-words"><b>{voiceFieldLabels[name] || name}</b> · {productFieldValue(name)}</span>
                      </label>)}
                    </div>
                  </details>}
                  <div id="product-voice-settings" ref={setProductVoiceSettingsTarget} className="space-y-3" />
                </div>
              </details>

              <details
                open={orbitConversationExpanded}
                onToggle={(event) => { if (event.target === event.currentTarget) setOrbitConversationExpanded(event.currentTarget.open); }}
                className="rounded-xl border border-cyan-200 bg-cyan-50/30 dark:border-cyan-900 dark:bg-slate-900/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={MessagesSquare} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">2. Operações e sugestões</span>
                    <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Fale com o Órbit, confira o que ele reconheceu e revise os campos antes de aplicar.</span>
                  </span>
                  <ProductDisclosureIcon open={orbitConversationExpanded} />
                </summary>
                <div className="space-y-3 border-t border-cyan-200 p-3 dark:border-cyan-900">
<details
                    open={voiceMicrophoneExpanded}
                    onToggle={(event) => { if (event.target === event.currentTarget) setVoiceMicrophoneExpanded(event.currentTarget.open); }}
                    className="rounded-xl border border-cyan-200 bg-cyan-50/30 dark:border-cyan-900 dark:bg-slate-900/40"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Mic} />
                      <span className="min-w-0 flex-1"><span className="block">Microfone e conversa com o Órbit</span><span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Abra o microfone e acompanhe a última fala.</span></span>
                      <ProductDisclosureIcon open={voiceMicrophoneExpanded} />
                    </summary>
                    <div className="space-y-3 border-t border-cyan-200 p-3 dark:border-cyan-900">
                      <p className="text-xs text-slate-500">Use o microfone no topo deste painel para falar com o Órbit.</p>
                      {voiceResult?.heard && <p className="rounded-md bg-cyan-100 p-3 text-sm text-cyan-950 dark:bg-cyan-950/40 dark:text-cyan-100"><b>Última fala:</b> {voiceResult.heard}</p>}
                      {voiceResult?.message && <p role="status" className="rounded-md border border-cyan-300 bg-white/80 p-3 text-sm dark:border-cyan-800 dark:bg-slate-900/60">{voiceResult.message}</p>}
                    </div>
                  </details>

                  <details
                    open={voiceExampleExpanded}
                    onToggle={(event) => { if (event.target === event.currentTarget) setVoiceExampleExpanded(event.currentTarget.open); }}
                    className="rounded-xl border-2 border-emerald-500 bg-emerald-50 text-sm dark:border-emerald-700 dark:bg-emerald-950/30"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 font-semibold text-emerald-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-emerald-100">
                  <ProductSectionIcon icon={Lightbulb} />
                      <span className="min-w-0 flex-1"><span className="block">Exemplo de fala · somente itens obrigatórios</span><span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Veja uma frase de exemplo para os dados obrigatórios.</span></span>
                      <ProductDisclosureIcon open={voiceExampleExpanded} />
                    </summary>
                    <div className="space-y-2 border-t border-emerald-300 p-3 dark:border-emerald-800">
                      <p className="text-emerald-950 dark:text-emerald-100">Esta frase é um exemplo para cadastrar apenas os dados obrigatórios do produto. Categoria, marca, descrição e outros complementos podem ser informados depois.</p>
                      <p className="rounded-lg border border-emerald-300 bg-white p-3 font-semibold text-slate-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"><span className="block text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">Diga assim</span><span className="mt-1 block">{voiceExampleText()}</span></p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">A unidade-base é definida automaticamente como unidade quando a embalagem e sua quantidade são reconhecidas.</p>
                    </div>
                  </details>

                  {selectedExample && (
                    <details
                      open={voiceSelectedExampleExpanded}
                      onToggle={(event) => { if (event.target === event.currentTarget) setVoiceSelectedExampleExpanded(event.currentTarget.open); }}
                      className="rounded-xl border border-cyan-400 bg-cyan-50 text-sm dark:border-cyan-700 dark:bg-cyan-950/25"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 font-semibold text-cyan-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-700 dark:text-cyan-100">
                  <ProductSectionIcon icon={Lightbulb} />
                        <span>Exemplo de fala · {selectedExample.count ? `${selectedExample.count} campo(s) faltando` : "campos selecionados já preenchidos"}</span>
                        <ProductDisclosureIcon open={voiceSelectedExampleExpanded} />
                      </summary>
                      <div className="space-y-2 border-t border-cyan-300 p-3 dark:border-cyan-800">
                        {selectedExample.count === 0 ? (
                          <p>Todos os campos selecionados já estão preenchidos. Selecione outros campos para ver novas instruções de fala.</p>
                        ) : (
                        <>
                        <p>O exemplo abaixo mostra somente os campos selecionados que ainda estão vazios. Os exemplos são orientações; diga os valores reais do produto.</p>
                        {selectedExample.context.length > 0 && (
                          <p className="rounded-lg border border-cyan-300 bg-white p-3 dark:border-cyan-800 dark:bg-slate-900">
                            <span className="block text-xs font-bold uppercase tracking-wide text-cyan-800 dark:text-cyan-300">Já informado no formulário</span>
                            <span className="mt-1 block">{selectedExample.context.join(" · ")}</span>
                          </p>
                        )}
                        <div className="rounded-lg border border-cyan-300 bg-white p-3 text-slate-900 dark:border-cyan-800 dark:bg-slate-900 dark:text-slate-100">
                          <span className="block text-xs font-bold uppercase tracking-wide text-cyan-800 dark:text-cyan-300">Diga assim</span>
                          <ul className="mt-1 space-y-1 font-semibold">
                            {selectedExample.lines.map((line, index) => <li key={index}>{line}</li>)}
                          </ul>
                        </div>
                        {selectedExample.onlyDescription && <p className="text-xs">A identificação aparece como contexto; fale somente características novas para evitar repetir a descrição.</p>}
                        </>
                        )}
                      </div>
                    </details>
                  )}

                  <details
                    open={voiceGuidanceExpanded}
                    onToggle={(event) => { if (event.target === event.currentTarget) setVoiceGuidanceExpanded(event.currentTarget.open); }}
                    className="rounded-xl border border-slate-300 bg-white/70 dark:border-slate-700 dark:bg-slate-950/30"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Sparkles} />
                      <span className="min-w-0 flex-1"><span className="block">Orientações adicionais</span><span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Consulte dicas para falar sobre o produto.</span></span>
                      <ProductDisclosureIcon open={voiceGuidanceExpanded} />
                    </summary>
                    <p className="border-t border-slate-200 p-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">{u("voiceProductHint")}</p>
                  </details>
                </div>
{voiceResult && (
                    <details
                      open={voiceAttentionExpanded}
                      onToggle={(event) => { if (event.target === event.currentTarget) setVoiceAttentionExpanded(event.currentTarget.open); }}
                      className="mt-3 rounded-lg border-2 border-amber-400 bg-amber-50 text-sm dark:border-amber-600 dark:bg-amber-950/30"
                    >
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-3 text-amber-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600 dark:text-amber-100">
                  <ProductSectionIcon icon={CircleAlert} />
                        <span>
                          <span className="block font-semibold">{currentVoiceMissing.length ? "Campos que ainda precisam de atenção" : "Campos do formulário conferidos"}</span>
                          <span className="mt-1 block text-amber-900 dark:text-amber-100">{currentVoiceMissing.length ? "Os campos vazios abaixo ainda precisam de atenção. O preenchimento é atualizado conforme você digita; aceite uma sugestão completa para aplicá-la diretamente." : "Não há campos vazios acompanhados pelo Orbit."}</span>
                        </span>
                        <ProductDisclosureIcon open={voiceAttentionExpanded} />
                      </summary>
                      <div className="px-3 pb-3" aria-live="polite">
                      {submitError && <p role="alert" className="mt-2 rounded border border-red-500 bg-red-50 p-2 font-medium text-red-800 dark:bg-red-950/30 dark:text-red-200">{submitError}</p>}
                      {currentVoiceMissing.length > 0 && (
                        <>
                          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-cyan-300 px-3 py-2 text-sm font-medium dark:border-cyan-800">
                            <input
                              id="voice-required-select-all"
                              type="checkbox"
                              checked={pendingVoiceFieldNames(true).length > 0 && pendingVoiceFieldNames(true).every((name) => selectedPendingField.includes(name))}
                              onChange={() => toggleVoiceFieldGroup(pendingVoiceFieldNames(true))}
                            />
                            Selecionar todos os campos obrigatórios para falar ({pendingVoiceFieldNames(true).filter((name) => selectedPendingField.includes(name)).length}/{pendingVoiceFieldNames(true).length})
                          </label>
                          <ul className="mt-2 space-y-2">
                            {currentVoiceMissing.filter((label) => requiredVoiceFieldNames.has(trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0])).map((label) => {
                              const name = trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0];
                              const inlineProposal = voiceResult?.proposals?.find((proposal) => proposal.name === name && String(proposal.value ?? "").trim());
                                  const alreadyAccepted = voiceResult?.accepted?.includes(name);
                                  return (
                                    <li key={label} className={`flex flex-col gap-2 rounded-md p-2 sm:flex-row sm:items-start sm:justify-between ${selectedPendingField.includes(name) ? "bg-cyan-100 ring-1 ring-cyan-500 dark:bg-cyan-950/50" : ""}`}>
                                      <label className="flex min-w-0 cursor-pointer items-start gap-3">
                                        <input type="checkbox" aria-label={`Selecionar ${label} para sugestões do Orbit`} checked={selectedPendingField.includes(name)} onChange={() => toggleVoiceTarget(name)} />
                                        <span><b>{label}:</b> {voiceMissingTip(name, label)}</span>
                                      </label>
                                      {inlineProposal && !alreadyAccepted && (
                                        <Button type="button" secondary onClick={() => acceptVoiceProposal(name)}>
                                          Aceitar e preencher
                                        </Button>
                                      )}
                                    </li>
                                  );
                            })}
                          </ul>
                          {currentVoiceMissing.some((label) => !requiredVoiceFieldNames.has(trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0])) && (
                            <details className="mt-2">
                              <summary className="cursor-pointer font-medium">Ver campos opcionais ou complementares ({currentVoiceMissing.filter((label) => !requiredVoiceFieldNames.has(trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0])).length})</summary>
                              <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-md border border-cyan-300 px-3 py-2 text-sm font-medium dark:border-cyan-800">
                                <input
                                  id="voice-optional-select-all"
                                  type="checkbox"
                                  checked={pendingVoiceFieldNames(false).length > 0 && pendingVoiceFieldNames(false).every((name) => selectedPendingField.includes(name))}
                                  onChange={() => toggleVoiceFieldGroup(pendingVoiceFieldNames(false))}
                                />
                                Selecionar todos os campos opcionais para falar ({pendingVoiceFieldNames(false).filter((name) => selectedPendingField.includes(name)).length}/{pendingVoiceFieldNames(false).length})
                              </label>
                              {unidentifiedVoiceFields.length > 0 && (
                                <details className="mt-2 rounded-md border border-dashed border-cyan-400 p-3 dark:border-cyan-700">
                                  <summary className="cursor-pointer font-semibold">
                                    Todos os campos ainda não identificados ({unidentifiedVoiceFields.length})
                                  </summary>
                                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                                    Esta lista mostra campos vazios sem uma sugestão pendente. Quando o Órbit sugerir um valor, o campo sai daqui e aparece na lista de sugestões para você aceitar.
                                  </p>
                                  <ul className="mt-2 space-y-2">
                                    {unidentifiedVoiceFields.map(({ name, label }) => (
                                      <li key={name} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white/60 px-3 py-2 text-sm dark:bg-slate-950/30">
                                        <span><b>{label}</b></span>
                                        <Button type="button" secondary onClick={() => selectOnlyVoiceField(name)}>
                                          Preparar fala só deste campo
                                        </Button>
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                              <ul className="mt-2 space-y-2">
                                {currentVoiceMissing.filter((label) => !requiredVoiceFieldNames.has(trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0])).map((label) => {
                                  const name = trackedVoiceFields.find(([, itemLabel]) => itemLabel === label)?.[0];
                                  const inlineProposal = voiceResult?.proposals?.find((proposal) => proposal.name === name && String(proposal.value ?? "").trim());
                                  const alreadyAccepted = voiceResult?.accepted?.includes(name);
                                  return (
                                    <li key={label} className={`flex flex-col gap-2 rounded-md p-2 sm:flex-row sm:items-start sm:justify-between ${selectedPendingField.includes(name) ? "bg-cyan-100 ring-1 ring-cyan-500 dark:bg-cyan-950/50" : ""}`}>
                                      <label className="flex min-w-0 cursor-pointer items-start gap-3">
                                        <input type="checkbox" aria-label={`Selecionar ${label} para sugestões do Orbit`} checked={selectedPendingField.includes(name)} onChange={() => toggleVoiceTarget(name)} />
                                        <span><b>{label}:</b> {voiceMissingTip(name, label)}</span>
                                      </label>
                                      {inlineProposal && !alreadyAccepted && (
                                        <Button type="button" secondary className="shrink-0" onClick={() => acceptVoiceProposal(name)}>
                                          Aceitar e preencher
                                        </Button>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            </details>
                          )}
                          <div className="mt-3">
                            <Button type="button" disabled={!selectedPendingField.some((name) => pendingVoiceFieldNames(true).includes(name) || pendingVoiceFieldNames(false).includes(name))} onClick={continueWithOrbitSuggestion}>Seguir com sugestão do Órbita</Button>
                          </div>
                        </>
                      )}
                      </div>
                    </details>
                  )}

              {voiceResult?.proposals?.length > 0 && (
                <details
                  open={voiceSuggestionsExpanded}
                  onToggle={(event) => { if (event.target === event.currentTarget) setVoiceSuggestionsExpanded(event.currentTarget.open); }}
                  className="mt-3"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg border border-cyan-200 bg-white/80 px-3 py-2 text-sm font-semibold dark:border-cyan-800 dark:bg-slate-900/70">
                  <ProductSectionIcon icon={ListChecks} />
                    <span>Sugestões do Órbit ({voiceResult.proposals.length})</span>
                    <ProductDisclosureIcon open={voiceSuggestionsExpanded} />
                  </summary>
                  <div className="mt-2 rounded-lg border border-cyan-200 bg-white/80 p-3 text-sm dark:border-cyan-800 dark:bg-slate-900/70" aria-live="polite">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">Revisar sugestões</p>
                      <p className="mt-1 text-xs text-slate-500">{voiceResult.proposals.length} campo(s) com sugestão. Marque itens pendentes para aceitar em lote ou itens aceitos para limpar; use a seta para revisar um por vez.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" secondary onClick={clearVoiceSuggestions}>Apagar sugestões</Button>
                      <Button type="button" secondary onClick={startNewVoiceAttempt}>Nova tentativa de fala</Button>
                    </div>
                  </div>
                  {completeVoiceProposalNames.length > 0 && (
                    <div className="mt-3 flex flex-col gap-2 rounded-md border border-cyan-200 p-2 sm:flex-row sm:items-center sm:justify-between dark:border-cyan-800">
                      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={selectedCompleteVoiceProposalNames.length === completeVoiceProposalNames.length}
                          onChange={() => setSelectedVoiceProposals(
                            selectedCompleteVoiceProposalNames.length === completeVoiceProposalNames.length
                              ? []
                              : completeVoiceProposalNames,
                          )}
                        />
                        Selecionar todas as sugestões completas ({selectedCompleteVoiceProposalNames.length}/{completeVoiceProposalNames.length})
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative inline-flex">
                          <button
                            type="button"
                            disabled={busy || (voiceSuggestionAction === "accept" ? selectedPendingVoiceProposalNames.length === 0 : selectedCompleteVoiceProposalNames.length === 0)}
                            onClick={voiceSuggestionAction === "accept" ? acceptSelectedVoiceProposals : rejectSelectedVoiceProposals}
                            className={`inline-flex items-center rounded-l-lg px-3 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${voiceSuggestionAction === "accept" ? "bg-emerald-700 hover:bg-emerald-800 focus-visible:outline-emerald-600" : "bg-rose-700 hover:bg-rose-800 focus-visible:outline-rose-600"}`}
                          >
                            {voiceSuggestionAction === "accept" ? "Aceitar selecionadas" : "Recusar selecionadas"} ({voiceSuggestionAction === "accept" ? selectedPendingVoiceProposalNames.length : selectedCompleteVoiceProposalNames.length})
                          </button>
                          <details className="relative">
                            <summary className={`grid h-full min-h-10 w-10 cursor-pointer list-none place-items-center rounded-r-lg border-l border-white/30 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${voiceSuggestionAction === "accept" ? "bg-emerald-700 hover:bg-emerald-800 focus-visible:outline-emerald-600" : "bg-rose-700 hover:bg-rose-800 focus-visible:outline-rose-600"}`} aria-label="Mudar ação das sugestões selecionadas" title="Mudar ação">
                              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                            </summary>
                            <div className="absolute right-0 z-30 mt-1 min-w-48 rounded-lg border border-slate-300 bg-white p-1 shadow-lg dark:border-slate-600 dark:bg-slate-900">
                              <button type="button" aria-pressed={voiceSuggestionAction === "accept"} onClick={(event) => { setVoiceSuggestionAction("accept"); event.currentTarget.closest("details").open = false; }} className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-emerald-50 dark:hover:bg-emerald-950/40">
                                Aceitar sugestões
                              </button>
                              <button type="button" aria-pressed={voiceSuggestionAction === "reject"} onClick={(event) => { setVoiceSuggestionAction("reject"); event.currentTarget.closest("details").open = false; }} className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-rose-50 dark:hover:bg-rose-950/40">
                                Recusar sugestões
                              </button>
                            </div>
                          </details>
                        </div>
                        <Button type="button" secondary disabled={busy || selectedAcceptedVoiceProposalNames.length === 0} onClick={clearSelectedAcceptedVoiceProposals}>
                          <Eraser size={16} aria-hidden="true" />
                          Limpar aceitas selecionadas ({selectedAcceptedVoiceProposalNames.length})
                        </Button>
                      </div>
                    </div>
                  )}
                  {voiceResult.proposals.length > 0 && (
                    <div className="mt-3 space-y-2">
                       {voiceResult.proposals.map((proposal) => {
                         const accepted = voiceResult.accepted.includes(proposal.name);
                         const fromOtherField = voiceResult.focusedName && proposal.name !== voiceResult.focusedName;
                         const state = proposalState(proposal, accepted);
                         const editingSuggestion = voiceEditingField === proposal.name;
                         const beforeFieldValue = productFieldValue(proposal.name).trim();
                         return (
                           <div key={proposal.name} className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-xl border-y border-r border-l-4 p-2 dark:border-y-slate-700 dark:border-r-slate-700 sm:grid-cols-[auto_minmax(0,1fr)_minmax(9rem,auto)] ${state.className}`}>
                             <label className="flex items-start justify-center px-1 pt-3">
                               <input
                                 type="checkbox"
                                 aria-label={"Selecionar sugestão de " + (voiceFieldLabels[proposal.name] || proposal.name) + " para aceite em lote"}
                                 checked={selectedCompleteVoiceProposalNames.includes(proposal.name)}
                                 disabled={!completeVoiceProposalNames.includes(proposal.name)}
                                 onChange={() => setSelectedVoiceProposals((current) => current.includes(proposal.name)
                                   ? current.filter((name) => name !== proposal.name)
                                   : [...current, proposal.name])}
                               />
                             </label>
                             <details
                               id={`orbit-suggestion-${proposal.name}`}
                               open={editingSuggestion || expandedVoiceProposals.includes(proposal.name)}
                               onToggle={(event) => {
                                 const isOpen = event.currentTarget.open;
                                 setExpandedVoiceProposals((current) => isOpen
                                   ? [...new Set([...current, proposal.name])]
                                   : current.filter((name) => name !== proposal.name));
                               }}
                               className="min-w-0"
                             >
                             <summary className="cursor-pointer list-none p-3">
                               <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                                 <div className="min-w-0">
                                   <p className="font-semibold">{voiceFieldLabels[proposal.name] || proposal.name}{fromOtherField ? " • a fala corresponde a outro campo" : ""}</p>
                                   <p className="mt-1 max-w-full truncate text-xs text-slate-600 dark:text-slate-300">{String(proposal.value ?? "").trim() || "Sem valor — expanda para editar ou falar"}</p>
                                 </div>
                                 <span className="rounded-full bg-white/70 px-2 py-1 text-xs font-medium dark:bg-slate-950/50">{state.label}</span>
                               </div>
                             </summary>
                             <div className="border-t border-slate-200 p-3 dark:border-slate-700">
{editingSuggestion && (
                               <div className="mt-2 grid gap-2 rounded-md border border-slate-300 bg-white/60 p-2 text-sm dark:border-slate-700 dark:bg-slate-950/30 sm:grid-cols-2">
                                 <div><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Antes · formulário</span><p className="mt-1 break-words">{beforeFieldValue || "Campo vazio"}</p></div>
                                 <div><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Depois · sugestão</span><p className="mt-1 break-words">{String(proposal.value ?? "").trim() || "Sem valor — digite ou fale para sugerir"}</p></div>
                               </div>
                             )}
                             {editingSuggestion ? proposal.name === "productColor" ? (
                               <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                                 <label className="block text-sm font-medium">Nome da cor ou hexadecimal
                                   <input className="mt-1" type="text" aria-label="Editar cor como nome ou hexadecimal" placeholder="Ex.: Amarelo ou #FACC15" value={proposal.value} onChange={(event) => updateVoiceProposal(proposal.name, event.target.value)} autoComplete="off" />
                                 </label>
                                 <label className="block text-sm font-medium">Escolher na paleta
                                   <input className="mt-1 h-11 w-20 cursor-pointer rounded-md border border-slate-300 bg-transparent p-1 dark:border-slate-600" type="color" aria-label="Selecionar cor na paleta" value={normalizeProductFieldCommandValue("productColor", proposal.value) || "#0f766e"} onChange={(event) => updateVoiceProposal(proposal.name, event.target.value)} />
                                 </label>
                               </div>
                             ) : proposal.name === "category" ? (
                               <div className="mt-2 space-y-2">
                                 <label className="block text-sm font-medium">Selecionar categoria
                                   <select
                                     className="mt-1 w-full"
                                     aria-label="Selecionar categoria para a sugestão do Órbit"
                                     value={categoryRecord(proposal.value)?.name || ""}
                                     onChange={(event) => {
                                       if (event.target.value === "__create_category__") {
                                         openCategoryManager({ name: String(proposal.value || "").trim(), forProposal: true });
                                       } else {
                                         updateVoiceProposal(proposal.name, event.target.value);
                                       }
                                     }}
                                   >
                                     <option value="">Selecione uma categoria</option>
                                     {productCategoryRecords.map((item) => <option key={normalizeCategoryKey(item.name)} value={item.name}>{ICON_GLYPHS[productIconOptions.find((icon) => icon.id === item.iconId)?.glyph] || ICON_GLYPHS.package} {item.name}{item.description ? ` — ${item.description}` : ""}</option>)}
                                     <option value="__create_category__">＋ Criar nova categoria…</option>
                                   </select>
                                 </label>
                                 {proposal.value && !categoryRecord(proposal.value) && <Button type="button" secondary onClick={() => openCategoryManager({ name: String(proposal.value || "").trim(), forProposal: true })}>Criar categoria “{String(proposal.value).trim()}”</Button>}
                               </div>
                             ) : <label className="mt-2 block text-sm font-medium">Editar sugestão do Orbit<input className="mt-1" id={`orbit-suggestion-input-${proposal.name}`} value={proposal.value} {...voiceSuggestionInputProps(proposal.name)} aria-label={`Editar sugestão: ${voiceFieldLabels[proposal.name] || proposal.name}`} onChange={(event) => updateVoiceProposal(proposal.name, event.target.value)} autoComplete="off" /></label> : <p className="mt-1 break-words">{proposal.value}</p>}
                             {editingSuggestion && (
                               <div className="mt-3 rounded-md border border-cyan-300 p-2 dark:border-cyan-800">
                                 <div className="flex flex-wrap items-center gap-2">
                                   <VoiceDictation controlRef={suggestionVoiceControlRef} onStatusChange={setSuggestionVoiceStatus} onListeningChange={setSuggestionVoiceListening} member={member} tenantId={tenantId} run={run} requireProfile={d.settings?.requireVoiceProfile === true}
                                     showVoicePreference={false}
                                     hideVoiceSettings
                                     onRequestVoiceSettings={() => setVoiceConfigurationExpanded(true)}
                                     key={`suggestion-mic-${proposal.name}`}
                                     clearTranscriptSignal={suggestionVoiceTranscriptResetSignal}
                                     onUtterance={(text) => applySuggestionVoice(proposal.name, text)}
                                     formatTranscript={text => suggestionValue(proposal.name, text)}
                                     acceptRecognitionIconOnly
                                     onAcceptRecognition={(recognizedText) => {
                                       updateVoiceProposal(proposal.name, recognizedText, { spoken: true });
                                       suggestionMicReplaceRef.current = "";
                                       setVoiceListening(false);
                                       setVoiceEditingField("");
                                       setExpandedVoiceProposals((current) => current.filter((name) => name !== proposal.name));
                                     }}
                                     onClearRecognition={() => {
                                       clearVoiceProposal(proposal.name);
                                       setSuggestionVoiceTranscriptResetSignal((signal) => signal + 1);
                                     }}
                                     onNewSession={() => startSuggestionVoice(proposal.name)}
                                     label="Limpar e falar"
                                     activeLabel="Parar áudio"
                                   />
                                   <label className="flex cursor-pointer items-center gap-2 rounded-md border border-cyan-300 px-2 py-1 text-xs font-medium dark:border-cyan-800">
                                     <input type="checkbox" checked={uppercaseSuggestions} onChange={(event) => setUppercaseSuggestionMode(event.target.checked)} />
                                     Caixa alta
                                   </label>
                                 </div>
                                 <p className="mt-2 text-xs text-slate-500">O botão “Limpar e falar” limpa esta sugestão e inicia a escuta. A primeira frase substitui o valor; as seguintes são acrescentadas. A caixa alta é compartilhada com a configuração geral.</p>
                               </div>
                             )}
                             {edit && state.label === "Valor salvo no produto" && <p className="mt-1 text-xs text-violet-800 dark:text-violet-200">Este é o valor atualmente salvo; qualquer alteração só será gravada quando você salvar o produto.</p>}
                             {edit && state.label.includes("Alterado nesta edição") && <p className="mt-1 text-xs text-sky-800 dark:text-sky-200">O valor no formulário difere do que está salvo. Revise antes de salvar.</p>}
                             <div className="mt-2 flex flex-wrap gap-2">
                               {accepted && <span className="self-center text-emerald-700 dark:text-emerald-300">Sugestão aceita no formulário. A gravação ainda depende de salvar o produto.</span>}
                               {editingSuggestion ? <Button type="button" secondary onClick={() => setVoiceEditingField("")}>Concluir edição</Button> : <Button type="button" secondary onClick={() => openVoiceSuggestionEditor(proposal.name)}>Editar sugestão</Button>}
                               <Button type="button" secondary onClick={() => clearVoiceField(proposal.name)}>Limpar campo</Button>
                             </div>
                             </div>
                           </details>
                             <div className="col-start-2 flex flex-col items-stretch gap-2 sm:col-start-3 sm:row-start-1 sm:justify-center">
                               <button
                                 type="button"
                                 aria-label={`${accepted ? "Limpar sugestão" : "Aceitar sugestão"} de ${voiceFieldLabels[proposal.name] || proposal.name}`}
                                 title={accepted ? "Limpar sugestão" : "Aceitar sugestão"}
                                 disabled={busy || (!accepted && !String(proposal.value ?? "").trim())}
                                 onClick={accepted ? () => clearAcceptedVoiceProposal(proposal.name) : () => acceptVoiceProposal(proposal.name)}
                                 className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${accepted ? "bg-amber-700 hover:bg-amber-800 focus-visible:outline-amber-600" : "bg-emerald-700 hover:bg-emerald-800 focus-visible:outline-emerald-600"}`}
                               >
                                 {accepted ? <Eraser size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                                 {accepted ? "Limpar sugestão" : "Aceitar sugestão"}
                               </button>
                               <button
                                 type="button"
                                 aria-label={`Recusar sugestão de ${voiceFieldLabels[proposal.name] || proposal.name}`}
                                 onClick={() => rejectVoiceProposal(proposal.name)}
                                 className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                               >
                                 <XIcon size={16} aria-hidden="true" />
                                 Recusar sugestão
                               </button>
                             </div>
                           </div>
                         );
                       })}
                     </div>
                  )}

                  {voiceResult.notes.map((note) => <p key={note} className="mt-2 text-cyan-800 dark:text-cyan-200">{note}</p>)}
                  {voiceResult.dismissed.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">Sugestão recusada removida. Use “Nova tentativa de fala” para gerar outra proposta; a escuta permanece no estado atual.</p>
                  )}
                  {currentVoiceMissing.length === 0 && voiceResult.accepted.length === voiceResult.proposals.length && voiceResult.proposals.length > 0 && (
                    <div className="mt-3">
                      <Button type="button" disabled={busy || voiceListening} onClick={() => formRef.current?.requestSubmit()}>
                        Confirmar cadastro entendido
                      </Button>
                      {voiceListening && <p className="mt-2 text-xs">Pare a escuta do Orbit para habilitar a confirmação.</p>}
                    </div>
                  )}
                  </div>
                </details>
              )}
              </details>
              </div>
            </details>

            </VoicePanel>}

            <details
              id="manual-product-fields"
              open={manualFieldsExpanded}
              onToggle={(event) => {
                const isOpen = event.currentTarget.open;
                setManualFieldsExpanded(isOpen);
              }}
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={PencilLine} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t(edit ? "productEditorUX.editInfo" : "productEditorUX.newInfo")}</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">{t(edit ? "productEditorUX.editInfoHint" : "productEditorUX.newInfoHint")}</span>
                </span>
                <ProductDisclosureIcon open={manualFieldsExpanded} />
              </summary>
              <div className="grid gap-4 border-t border-slate-300 p-4 sm:grid-cols-3 dark:border-slate-700">
              <details
                open={manualProductInfoExpanded}
                onToggle={(event) => setManualProductInfoExpanded(event.currentTarget.open)}
                className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Package} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Identificação e apresentação</span>
                    <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Nome, código, categoria, tamanho e marca do produto.</span>
                  </span>
                  <ProductDisclosureIcon open={manualProductInfoExpanded} />
                </summary>
                <div className="grid gap-3 border-t border-slate-300 p-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-700">
<div hidden={!voiceFieldVisible("name")}>
              <Field
              label={t("name")}
              name="name" action={voiceFieldAction("name")}
              defaultValue={edit?.name}

              maxLength={120}
            />
            </div>
            <div hidden={!voiceFieldVisible("sku")}>
              <Field
              label="Código do produto"
              name="sku" action={voiceFieldAction("sku")}
              defaultValue={edit?.sku}
              placeholder="Ex.: PRD-001"
              maxLength={50}
            />
            </div>
            <div hidden={!voiceFieldVisible("category")}>
              <Field name="category" label="Categoria / grupo" action={voiceFieldAction("category")}>
                <select
                  name="category"
                  value={productFieldValue("category", edit?.category || "")}
                  aria-label="Selecionar categoria ou grupo do produto"
                  onChange={(event) => {
                    if (event.target.value === "__create_category__") {
                      event.target.value = productFieldValue("category", "", edit);
                      openCategoryManager();
                    }
                  }}
                >
                  <option value="">Selecione uma categoria</option>
                  {edit?.category && !productCategoryRecords.some((item) => normalizeCategoryKey(item.name) === normalizeCategoryKey(edit.category)) && <option value={edit.category}>{ICON_GLYPHS.package} {edit.category} — categoria antiga; cadastre-a para reutilizá-la</option>}
                  {productCategoryRecords.map((item) => {
                    const icon = productIconOptions.find((option) => option.id === item.iconId);
                    return <option key={normalizeCategoryKey(item.name)} value={item.name}>{ICON_GLYPHS[icon?.glyph] || ICON_GLYPHS.package} {item.name}{item.description ? ` — ${item.description}` : ""}</option>;
                  })}
                  <option value="__create_category__">＋ Criar nova categoria…</option>
                </select>
              </Field>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {!showCategoryManager && <Button type="button" secondary onClick={() => openCategoryManager()}>Gerenciar categorias</Button>}
                {categoryManagerMessage && !showCategoryManager && <span role="status" className="text-xs text-emerald-700 dark:text-emerald-300">{categoryManagerMessage}</span>}
              </div>

            </div>
            <div hidden={!voiceFieldVisible("variant")}>
              <Field label={u("productSize")} name="variant" action={voiceFieldAction("variant")} defaultValue={edit?.variant || ""} placeholder="Ex.: 330 ml, 600 ml, 1 L" maxLength={60} />
            </div>
            <div hidden={!voiceFieldVisible("productFamily")}>
              <Field label="Família / marca do produto" name="productFamily" action={voiceFieldAction("productFamily")} defaultValue={edit?.productFamily || ""} placeholder="Ex.: Marca ou linha do produto" maxLength={80} />
            </div>
              {showCategoryManager && (
                <section className="sm:col-span-2 lg:col-span-3 mt-2 space-y-4 rounded-xl border border-cyan-300/60 bg-cyan-50/50 p-3 dark:border-cyan-800 dark:bg-cyan-950/20" aria-label="Gerenciar categorias de produto">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                    <h3 className="font-semibold">{categoryEditingName ? `Editar categoria: ${categoryEditingName}` : "Gerenciar categorias"}</h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">As categorias padrão já vêm com descrição e ícone. Você pode personalizar esses dados e adicionar categorias próprias.</p>
                    </div>
                    <button type="button" aria-label="Fechar gerenciador de categorias" title="Fechar gerenciador de categorias" disabled={categoryManagerBusy}
                      className="grid size-10 shrink-0 place-items-center rounded-lg border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                      onClick={() => { setShowCategoryManager(false); setCategoryEditingName(""); setCategoryManagerError(""); }}><XIcon size={18} aria-hidden="true" /></button>
                  </div>
                  <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <div className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-slate-700">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium"><ProductFieldLabel icon={productFieldSymbols.Type}>Nome da categoria</ProductFieldLabel>
                      <input className="mt-1 w-full" value={categoryDraftName} maxLength={60} disabled={categoryManagerBusy || Boolean(categoryEditingName && categoryRecord(categoryEditingName)?.isDefault)} onChange={(event) => setCategoryDraftName(event.target.value)} placeholder="Ex.: Mercearia" />
                    </label>
                    <label className="block text-sm font-medium"><ProductFieldLabel icon={productFieldSymbols.FileText}>Descrição</ProductFieldLabel>
                      <input className="mt-1 w-full" value={categoryDraftDescription} maxLength={140} disabled={categoryManagerBusy} onChange={(event) => setCategoryDraftDescription(event.target.value)} placeholder="Explique quais produtos entram nesta categoria" />
                    </label>
                    <label className="block text-sm font-medium sm:col-span-2"><ProductFieldLabel icon={productFieldSymbols.Palette}>Ícone da categoria</ProductFieldLabel>
                      <select className="mt-1 w-full" value={categoryDraftIcon} disabled={categoryManagerBusy} onChange={(event) => setCategoryDraftIcon(event.target.value)}>
                        {productIconOptions.map((item) => <option key={item.id} value={item.id}>{ICON_GLYPHS[item.glyph] || ICON_GLYPHS.package} {item.label}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" disabled={categoryManagerBusy} onClick={saveProductCategory}>{categoryManagerBusy ? "Salvando…" : categoryEditingName ? "Salvar alterações" : "Criar categoria"}</Button>
                  </div>
                  {categoryManagerError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{categoryManagerError}</p>}
                  {categoryManagerMessage && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{categoryManagerMessage}</p>}
                  </div>
                  <details className="rounded-xl border border-slate-300 p-4 dark:border-slate-700" open>
                    <summary className="cursor-pointer font-semibold">Categorias disponíveis ({productCategoryRecords.length})</summary>
                    <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
                      {productCategoryRecords.map((item) => (
                        <li key={normalizeCategoryKey(item.name)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{ICON_GLYPHS[productIconOptions.find((icon) => icon.id === item.iconId)?.glyph] || ICON_GLYPHS.package} {item.name}</span>
                            {item.description && <span className="block text-xs text-slate-500">{item.description}</span>}
                          </span>
                          <span className="flex shrink-0 gap-2">
                            <Button type="button" secondary disabled={categoryManagerBusy} onClick={() => openCategoryManager({ editingName: item.name })}>Editar</Button>
                            {!item.isDefault && <Button type="button" secondary disabled={categoryManagerBusy} onClick={() => removeProductCategory(item.name)}>Remover</Button>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                  </div>
                </section>
              )}
                </div>
              </details>
            <details
              open={identityVisualExpanded}
              onToggle={(event) => setIdentityVisualExpanded(event.currentTarget.open)}
              className="sm:col-span-3 rounded-xl border border-cyan-200 bg-cyan-50/30 dark:border-cyan-900 dark:bg-slate-900/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Palette} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Identidade visual e foto do produto</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Escolha como o produto será reconhecido no cartão e adicione uma foto, se desejar.</span>
                </span>
                <ProductDisclosureIcon open={identityVisualExpanded} />
              </summary>
              <div className={`grid gap-3 border-t border-cyan-200 p-3 dark:border-cyan-900 ${showIconManager ? "" : "lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.7fr)]"}`}>
                <details
                  open={productIconExpanded}
                  onToggle={(event) => setProductIconExpanded(event.currentTarget.open)}
                  className="min-w-0 space-y-3 rounded-lg border p-3"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Palette} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Ícone e cor do cartão</span><span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Defina o ícone e a cor usados para identificar o produto.</span></span>
                    <ProductDisclosureIcon open={productIconExpanded} />
                  </summary>
                  <div className="grid gap-3 border-t border-slate-300 pt-3 dark:border-slate-700">
                  <div>
              <Field name="productIcon" label={u("productIcon")} action={voiceFieldAction("productIcon")}>
              <select name="productIcon" defaultValue={productIconOptions.some((item) => item.id === edit?.productIcon) ? edit.productIcon : productIconOptions.find((item) => item.id === "cart")?.id || productIconOptions[0]?.id}>
                {productIconOptions.map((item) => <option key={item.id} value={item.id}>{ICON_GLYPHS[item.glyph] || ICON_GLYPHS.package} {item.label}</option>)}
              </select>
            </Field>
            </div>
                  {(() => {
                    const selectedProductIcon = productIconOptions.find((item) => item.id === productFieldValue("productIcon", "cart"));
                    return (
                      <div className="flex items-center gap-3 rounded-lg border bg-white/70 p-2 dark:bg-slate-950/30" aria-live="polite">
                        <span
                          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-xl text-white"
                          style={{ backgroundColor: productCardPreview().color }}
                          aria-hidden="true"
                        >
                          {renderProductIcon(selectedProductIcon, selectedProductIcon?.id || "cart")}
                        </span>
                        <span className="text-sm">
                          <span className="block font-medium">Prévia do ícone no cartão</span>
                          <span className="block text-slate-600 dark:text-slate-300">{selectedProductIcon?.label || "Carrinho / outros produtos"}</span>
                        </span>
                      </div>
                    );
                  })()}
                  <div>
              <Field
                label={u("productColor")}
                name="productColor"
                action={voiceFieldAction("productColor")}
                type="color"
                value={productFieldValue("productColor", edit?.productColor || "#0f766e")}
                onChange={(event) => {
                  setProductFormValues((current) => ({
                    ...current,
                    productColor: event.target.value,
                  }));
                  setProductPreviewRevision((revision) => revision + 1);
                }}
              />
              <div className="mt-3 space-y-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Cores sugeridas</p>
                <div className="flex flex-wrap gap-2">
                  {["#0f766e", "#2563eb", "#7c3aed", "#be123c", "#b45309", "#15803d", "#475569"].map((color) => (
                    <button key={color} type="button" aria-label={"Selecionar cor " + color}
                      aria-pressed={productFieldValue("productColor", edit?.productColor || "#0f766e").toLowerCase() === color}
                      className="size-8 rounded-full border-2 border-white shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 aria-pressed:ring-2 aria-pressed:ring-cyan-500"
                      style={{ backgroundColor: color }} onClick={() => {
                        setProductFormValues((current) => ({ ...current, productColor: color }));
                        setProductPreviewRevision((revision) => revision + 1);
                      }} />
                  ))}
                </div>
              </div>
            </div>
                  </div>
                  {member.role === "owner" && (
              <div>
                {!showIconManager && <Button type="button" secondary onClick={() => setShowIconManager(true)}>Gerenciar ou criar ícones</Button>}
                {showIconManager && (
                  <div className="mt-3 space-y-4 rounded-xl border border-cyan-300 p-4 dark:border-cyan-800">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold">Gerenciar ícones da empresa</h3>
                      <button type="button" aria-label="Fechar gerenciador de ícones" title="Fechar gerenciador de ícones" disabled={iconManagerBusy}
                        className="grid size-10 shrink-0 place-items-center rounded-lg border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                        onClick={() => setShowIconManager(false)}><XIcon size={18} aria-hidden="true" /></button>
                    </div>
                    <p className="text-sm">Os ícones padrão já vêm no Órbita. Você pode renomear ou remover cada um só desta empresa. Para criar um ícone, cole o SVG exportado de uma biblioteca como Bootstrap Icons ou React Icons, ou envie um arquivo .svg. O Órbita guarda uma cópia vetorial no cadastro da empresa; o código da biblioteca não é instalado no projeto.</p>
                    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-slate-700">
                      <h4 className="font-semibold">Criar ícone</h4>
                      <Field label="Nome do novo ícone" name="customIconLabel" value={customIconLabel} onChange={(e) => setCustomIconLabel(e.target.value)} maxLength={40} placeholder="Ex.: Carro, Refrigerante, Ferramentas ou Limpeza" />
                      <label className="block space-y-1.5 text-sm font-medium">
                        <ProductFieldLabel icon={productFieldSymbols.FileText}>SVG do ícone</ProductFieldLabel>
                        <textarea name="customIconSvg" rows={5} value={customIconSvg} onChange={(e) => setCustomIconSvg(e.target.value)} placeholder={'<svg viewBox="0 0 24 24"><path d="..."/></svg>'} />
                        <span className="block text-xs text-slate-500">Cole o SVG completo ou envie o arquivo. Metadados como &lt;title&gt; e &lt;desc&gt; são removidos automaticamente.</span>
                      </label>
                      <label className="block space-y-1.5 text-sm font-medium">
                        <ProductFieldLabel icon={productFieldSymbols.FileText}>Enviar arquivo SVG</ProductFieldLabel>
                        <input name="customIconSvgFile" type="file" accept=".svg,image/svg+xml" onChange={(e) => readCustomIconFile(e.target.files?.[0])} />
                      </label>
                      <div><Button type="button" disabled={iconManagerBusy} onClick={createCustomProductIcon}>Criar ícone</Button></div>
                    </div>
                    <div className="rounded-xl border border-slate-300 p-4 dark:border-slate-700">
                    <h4 className="font-semibold">Ícones disponíveis ({productIconOptions.length})</h4>
                    {productIconOptions.length > 0 ? (
                      <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto text-sm">
                        {productIconOptions.map((item) => (
                          <li key={item.id} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-lg border p-3">
                            <span className="grid h-10 w-10 place-items-center rounded-md bg-slate-100 text-xl dark:bg-slate-800" aria-hidden="true">{renderProductIcon(item, item.id)}</span>
                            <div className="min-w-0">
                              <Field label={'Nome do ícone: ' + item.label} name={'iconLabel-' + item.id} value={iconLabelDrafts[item.id] ?? item.label} onChange={(e) => setIconLabelDrafts((current) => ({ ...current, [item.id]: e.target.value }))} maxLength={40} />
                            </div>
                            <div className="col-span-2 flex min-w-0 flex-wrap gap-2 sm:col-start-2 sm:col-span-1">
                              <Button type="button" secondary disabled={iconManagerBusy || !(iconLabelDrafts[item.id] ?? item.label).trim() || (iconLabelDrafts[item.id] ?? item.label).trim() === item.label} onClick={() => updateProductIconLabel(item.id)}>Salvar nome</Button>
                              <Button type="button" secondary disabled={iconManagerBusy || productIconOptions.length <= 1} onClick={() => removeProductIcon(item.id)}>Excluir</Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="mt-3 text-xs text-slate-500">Nenhum ícone ativo. Crie um novo SVG para continuar.</p>}
                    </div>
                    </div>
                    {iconManagerError && <p role="alert" className="text-sm text-red-600">{iconManagerError}</p>}
                  </div>
                )}
              </div>
            )}
            
                </details>
                <details
                  data-product-completion={!stagedImageId && !edit?.imageId ? "optional" : undefined}
                  open={productImageExpanded}
                  onToggle={(event) => setProductImageExpanded(event.currentTarget.open)}
                  className="min-w-0 space-y-3 rounded-lg border p-3"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={ImageIcon} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Imagem do produto{!stagedImageId && !edit?.imageId && <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-300">Opcional · não informada</span>}</span><span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Pesquise uma imagem ou envie uma foto.</span></span>
                    <ProductDisclosureIcon open={productImageExpanded} />
                  </summary>
              <p className="mt-1 text-xs text-slate-500">Pesquise uma imagem online ou anexe JPG, PNG ou WebP. Em celulares, use a câmera traseira no seletor de imagem. A foto será associada ao produto ao salvar.</p>
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Se o catálogo público não tiver o produto, anexe ou tire uma foto. A identificação automática da foto por IA ainda não está ativa: será opcional e dependerá de provedor e custo. Consulte a disponibilidade e os valores com um sócio representante do Órbita.</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {(stagedImageId || edit?.imageId) && <ProductImage tenantId={tenantId} product={{ id: edit?.id || "", imageId: stagedImageId || edit?.imageId }} />}
                <Field
                  icon={productFieldSymbols.Image}
                  label="Anexar ou tirar foto"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  capture="environment"
                  disabled={simulation || uploading}
                  onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }}
                />
                <div className="w-full">
                  <Field
                    label="Buscar imagem pelo nome completo do produto"
                    name="productImageSearch"
                    value={imageQueryInput}
                    onChange={(e) => setImageQueryInput(e.target.value)}
                    placeholder="Informe o nome, marca e apresentação do produto"
                    autoComplete="off"
                  />
                  <Button type="button" secondary className="mt-2" disabled={simulation || imageSearchLoading} onClick={searchProductImage}>
                    {imageSearchLoading ? "Pesquisando..." : "Buscar imagens"}
                  </Button>
                </div>
                {imageSearch.results.length > 0 && imageSearch.results[imageSearch.index] && (
                  <div className="w-full rounded-lg border p-3">
                    <div className="flex items-center gap-3">
                      <img src={imageSearch.results[imageSearch.index].imageUrl} alt={imageSearch.results[imageSearch.index].name || "Imagem do produto"} className="h-16 w-16 shrink-0 rounded bg-white object-contain" width="64" height="64" loading="lazy" />
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-semibold">{imageSearch.results[imageSearch.index].name || "Produto sem nome"}</p>
                        <p>{[imageSearch.results[imageSearch.index].brand, imageSearch.results[imageSearch.index].quantity].filter(Boolean).join(" • ")}</p>
                        {imageSearch.results[imageSearch.index].barcode && <p className="text-xs text-slate-500">EAN: {imageSearch.results[imageSearch.index].barcode}</p>}
                        {imageSearch.results[imageSearch.index].productUrl && <a className="text-xs underline" href={imageSearch.results[imageSearch.index].productUrl} target="_blank" rel="noreferrer">Fonte: Open Food Facts (CC BY-SA)</a>}
                        {!imageSearch.results[imageSearch.index].productUrl && <p className="text-xs text-slate-500">Fonte: Open Food Facts (CC BY-SA)</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button type="button" secondary disabled={imageSearchLoading || (imageSearch.page === 1 && imageSearch.index === 0)} onClick={() => moveImageResult(-1)}>Imagem anterior</Button>
                      <span className="text-xs text-slate-500">{(imageSearch.page - 1) * 8 + imageSearch.index + 1} de {imageSearch.total || "?"}</span>
                      <Button type="button" secondary disabled={imageSearchLoading || (imageSearch.total > 0 && (imageSearch.page - 1) * 8 + imageSearch.index + 1 >= imageSearch.total)} onClick={() => moveImageResult(1)}>Próxima imagem</Button>
                      <Button type="button" disabled={imageSearchLoading} onClick={() => importPublicProductImage(imageSearch.results[imageSearch.index])}>Usar esta imagem e sugerir campos</Button>
                    </div>
                  </div>
                )}
                {imageSearchError && <p role="alert" className="w-full text-sm text-amber-700">{imageSearchError}</p>}
                {stagedImageId && <Button type="button" secondary disabled={uploading} onClick={discardStagedImage}>Remover imagem selecionada</Button>}
                {!simulation && edit?.imageId && !stagedImageId && <Button type="button" secondary disabled={busy || uploading} onClick={async () => {
                  if (await run("productImage", { id: edit.id, imageId: "" })) {
                    await productImages.remove(tenantId, edit.imageId).catch(() => {});
                    setEdit({ ...edit, imageId: "" });
                  }
                }}>{u("removePhoto")}</Button>}
              </div>
              {imageError && <p role="alert" className="mt-2 text-sm text-red-600">{imageError}</p>}
                </details>
            
              </div>
            </details>
                        <details
              open={manualDescriptionExpanded}
              onToggle={(event) => setManualDescriptionExpanded(event.currentTarget.open)}
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={FileText} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Descrição do produto</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Informe detalhes que ajudam a diferenciar o item.</span>
                </span>
                <ProductDisclosureIcon open={manualDescriptionExpanded} />
              </summary>
              <div className="grid gap-3 border-t border-slate-300 p-3 dark:border-slate-700">
<div hidden={!voiceFieldVisible("description")}>
              <Field
              label={u("description")}
              name="description" action={voiceFieldAction("description")}
              defaultValue={edit?.description || ""}
              maxLength={1000}
            />
            </div>
              </div>
            </details>
            <details
              open={manualPreviewExpanded}
              onToggle={(event) => setManualPreviewExpanded(event.currentTarget.open)}
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Eye} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Prévia do cartão do produto</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Confira como cor, ícone e informações aparecerão na lista.</span>
                </span>
                <ProductDisclosureIcon open={manualPreviewExpanded} />
              </summary>
              <div className="border-t border-slate-300 p-3 dark:border-slate-700">
            {(() => {
              const preview = productCardPreview();
              const previewName = preview.name || "Nome do produto";
              const previewVariant = preview.variant || (preview.packName && preview.packSize ? preview.packName + " × " + preview.packSize : "Tamanho / apresentação");
              const previewGroup = [preview.family, preview.category || "Categoria", preview.sku].filter(Boolean).join(" • ");
              const previewPrice = preview.price ? money(cents(preview.price), d.settings.currency) : "Preço de venda";
              return (
                <div data-preview-revision={productPreviewRevision} className="sm:col-span-3 rounded-xl border border-slate-300 p-4 dark:border-slate-600">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">Prévia: assim o cartão aparece na lista</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">A cor de identificação aparece na borda e no ícone. O fundo segue a aparência da empresa.</p>
                    </div>
                    <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold" style={{ borderColor: preview.color }}>
                      <span className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: preview.color }} aria-hidden="true" />
                      {preview.color.toUpperCase()}
                    </span>
                  </div>
                  <article
                    data-pos-card="productTile"
                    className="mt-3 max-w-xl rounded-xl border bg-surface p-4 shadow-sm"
                    style={{ borderColor: preview.color, borderTopWidth: "4px" }}
                  >
                    <div className="flex items-start gap-3">
                      {preview.imageId && <ProductImage tenantId={tenantId} product={{ id: edit?.id || "", imageId: preview.imageId }} />}
                      <div className="min-w-0 flex-1">
                        <b className="block">{previewName}</b>
                        <p className="text-sm font-semibold">{previewVariant}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-300">{previewGroup}</p>
                      </div>
                      <div
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg"
                        style={{ backgroundColor: preview.color, color: "#fff" }}
                        aria-hidden="true"
                      >
                        {renderProductIcon(productIconOptions.find((item) => item.id === productFieldValue("productIcon", edit?.productIcon || "cart")), productFieldValue("productIcon", edit?.productIcon || "cart"), "text-xl")}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                      <span>{preview.stock} {preview.unit}</span>
                      <span className="font-semibold">{previewPrice}</span>
                    </div>
                  </article>
                </div>
              );
            })()}
              </div>
            </details>
                        <details
              open={manualInvoiceExpanded}
              onToggle={(event) => setManualInvoiceExpanded(event.currentTarget.open)}
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={ReceiptText} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Dados fiscais e código de barras</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Defina como o produto aparece na nota e informe o código, se houver.</span>
                </span>
                <ProductDisclosureIcon open={manualInvoiceExpanded} />
              </summary>
              <div className="grid gap-3 border-t border-slate-300 p-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-700">
<div hidden={!voiceFieldVisible("invoiceName")}>
              <Field
              label={u("invoiceName")}
              name="invoiceName" action={voiceFieldAction("invoiceName")}
              defaultValue={edit?.invoiceName || ""}
              maxLength={200}
            />
            </div>
            <Field name="namingMode" label={u("namingMode")}>
              <select
                name="namingMode"
                defaultValue={edit?.namingMode || "friendly"}
              >
                <option value="friendly">{u("friendlyName")}</option>
                <option value="invoice">{u("invoiceLabel")}</option>
              </select>
            </Field>
            <div hidden={!voiceFieldVisible("barcode")}>
              <Field
              label={u("barcode")}
              name="barcode" action={voiceFieldAction("barcode")}
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              maxLength={60}
            />
            {!simulation&&<BarcodeCamera onRead={setBarcode} />}
            </div>
                          </div>
            </details>
            <details
              open={manualPricingExpanded}
              onToggle={(event) => setManualPricingExpanded(event.currentTarget.open)}
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
                  <ProductSectionIcon icon={Coins} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Unidades, preços e estoque</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">Configure unidade, embalagem, preço, custo e estoque mínimo.</span>
                </span>
                <ProductDisclosureIcon open={manualPricingExpanded} />
              </summary>
              <div className="grid gap-3 border-t border-slate-300 p-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-700">
<div hidden={!voiceFieldVisible("unit")}>
              <Field
              label={t("products.unit")}
              name="unit" action={voiceFieldAction("unit")}
              defaultValue={edit?.unit || "un"}

            />
            </div>
            <div hidden={!voiceFieldVisible("packName")}>
              <Field
              label={t("products.pack")}
              name="packName" action={voiceFieldAction("packName")}
              defaultValue={edit?.packName || ""}

            />
            </div>
            <div hidden={!voiceFieldVisible("packSize")}>
              <Field
              label={t("products.factor")}
              name="packSize" action={voiceFieldAction("packSize")}
              type="number"
              min="1"
              max="100000"
              step="1"
              defaultValue={edit?.packSize || ""}

            />
            </div>

            <div hidden={!voiceFieldVisible("cost")}>
              <Field
              label={t("products.cost")}
              name="cost" action={voiceFieldAction("cost")}
              type="number"
              min="0"
              step="0.01"
              defaultValue={edit ? edit.cost / 100 : ""}

            />
            </div>
            <div hidden={!voiceFieldVisible("minStock")}>
              <Field
              name="minStock" stockTone={completionValues.minStock === "" ? "" : minStockTone} action={voiceFieldAction("minStock")}
              label={t("reports.minStock")}
              type="number"
              min="0"
              step="1"
              defaultValue={edit?.minStock ?? ""}

            />
            </div>
            
            <ProductPaymentPrices key={edit?.id || "new"} initial={edit?.paymentPrices} product={edit} canManage={member?.role === "owner"}
              settings={d.settings} basePrice={productFormValues.price ?? (edit ? edit.price / 100 : "")}
              packSize={productFormValues.packSize ?? edit?.packSize}
              onUnitPriceChange={value => {
                const field = formRef.current?.elements.namedItem("price");
                if (field) setVoiceFieldValue(field, value);
              }}>
              <div hidden={!voiceFieldVisible("price")}>
                <Field label="Preço original por unidade-base" name="price" action={voiceFieldAction("price")}
                  type="number" min="0" step="0.01" defaultValue={edit ? edit.price / 100 : ""} />
              </div>
            </ProductPaymentPrices>
            {can(member, "stock.adjust") && d.settings?.enabledModules?.includes("stock") && <section data-stock-tone={openInventory ? minStockTone || undefined : undefined} className="product-inventory-card space-y-3 rounded-xl border border-slate-300 p-4 sm:col-span-2 lg:col-span-3 dark:border-slate-700">
              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="w-auto" checked={openInventory} onChange={e => {
                setOpenInventory(e.target.checked);
                setProductFormValues(current => ({ ...current, inventoryCount: String(Math.max(0, edit?.stock ?? 0)) }));
              }} /> {edit ? "Ajustar estoque do produto" : "Registrar estoque inicial"}</label>
              {openInventory && <InventoryCountFields productIcons key={edit?.id || "new"} initialStock={edit?.stock ?? 0} opening={!edit} minStock={completionValues.minStock} />}
            </section>}
              </div>
            </details>
              </div>
            </details>



            <div className="sm:col-span-3 space-y-2">
              {missingRequiredProductFields.length > 0 && (
                <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
                  Preencha os campos obrigatórios para habilitar o salvamento: {missingRequiredProductFields.map((name, index) => (
                    <span key={name}>{index > 0 && ", "}
                      <button type="button" className="rounded-sm font-semibold underline decoration-2 underline-offset-2 hover:text-amber-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600 dark:hover:text-amber-100"
                        title={"Ir para " + (voiceFieldLabels[name] || name)}
                        onClick={() => focusRequiredProductField(name)}>{voiceFieldLabels[name] || name}</button>
                    </span>
                  ))}.
                </p>
              )}
              <div className="flex items-end gap-3">
                <Button disabled={busy || missingRequiredProductFields.length > 0}>{t(edit ? "productEditorUX.saveChanges" : "save")}</Button>
              {(edit || creating) && (
                <Button
                  secondary
                  type="button"
                  onClick={() => {
                    setEdit(null);
                    setCreating(false);
                    setNewCardOpen(false);
                    setVoicePanelOpen(false);
                    setOpenInventory(false);
                    setVoiceAcceptedPreviousValues({});
      setVoiceResult(null);
                    setVoiceListening(false);
                    discardStagedImage();
                    clearProductImageSearch();
                  }}
                >
                  {t("cancel")}
                </Button>
              )}
              </div>
            </div>
          </form>
          </ProductCompletionContext.Provider>

        </div>}
      </details>}
    </div>
  );
}

