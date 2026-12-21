import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Package, Wine, Coffee, Milk, Tag, Box, ShoppingCart } from "lucide-react";

import { ProductImage } from "./ProductImage";
import { productRecommendations } from "../domain/productDiscovery";
import { Field } from "./ui";
import { money } from "../pages/shared";

const glyphs = { wine: Wine, coffee: Coffee, milk: Milk, tag: Tag, box: Box, cart: ShoppingCart, package: Package };
const emojiGlyphs = { drink: "🥤", candy: "🍬", cigarette: "🚬", package: "📦", cart: "🛒", wine: "🍷" };
const svgTags = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const svgAttributes = new Set(["viewBox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule", "opacity", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points"]);
function safeProductIconSvg(source) {
  if (!source || typeof DOMParser === "undefined") return "";
  try {
    const parsed = new DOMParser().parseFromString(String(source), "image/svg+xml");
    const root = parsed.documentElement;
    if (parsed.querySelector("parsererror") || root?.localName !== "svg") return "";
    const copy = (node, isRoot = false) => {
      if (node.nodeType !== 1) return null;
      if (!svgTags.has(node.localName)) return null;
      const result = document.createElementNS("http://www.w3.org/2000/svg", node.localName);
      for (const attr of [...node.attributes]) {
        if (!svgAttributes.has(attr.name)) continue;
        const value = attr.value.trim();
        if (attr.name === "d" && !/^[a-z0-9.,+\-\s]+$/i.test(value)) continue;
        if (["fill", "stroke"].includes(attr.name) && !/^(none|currentColor|#[0-9a-f]{3,8}|[a-z]{1,20})$/i.test(value)) continue;
        if (attr.name === "viewBox" && !/^-?[\d.]+[ ,]+-?[\d.]+[ ,]+[\d.]+[ ,]+[\d.]+$/.test(value)) continue;
        if (attr.name !== "d" && !["fill", "stroke", "viewBox"].includes(attr.name) && !/^-?[\d.,%\s]+(?:px|em|rem)?$/i.test(value)) continue;
        result.setAttribute(attr.name, value);
      }
      for (const child of [...node.children]) {
        const safeChild = copy(child);
        if (safeChild) result.appendChild(safeChild);
      }
      if (isRoot) {
        if (!result.getAttribute("viewBox")) return null;
        result.setAttribute("width", "24");
        result.setAttribute("height", "24");
        if (!result.hasAttribute("fill")) result.setAttribute("fill", "currentColor");
      }
      return result;
    };
    const clean = copy(root, true);
    return clean?.querySelector("path, circle, rect, line, polyline, polygon, ellipse") ? new XMLSerializer().serializeToString(clean) : "";
  } catch {
    return "";
  }
}
export function ProductIcon({ product, settings = {}, compact = false }) {
  const color = /^#[0-9a-f]{6}$/i.test(product.productColor || "") ? product.productColor : "#0f766e";
  const custom = (Array.isArray(settings.productIcons) ? settings.productIcons : []).find((item) => item.id === product.productIcon);
  const svg = safeProductIconSvg(custom?.svg);
  const glyphId = custom?.glyph || product.productIcon || "cart";
  const Glyph = glyphs[glyphId] || Package;
  return (
    <span className={`grid shrink-0 place-items-center rounded-lg text-white shadow-sm ${compact ? "size-7" : "size-10"}`} style={{ backgroundColor: color }} aria-hidden="true">
      {svg
        ? <span className={compact ? "[&_svg]:size-4" : "[&_svg]:size-6"} dangerouslySetInnerHTML={{ __html: svg }} />
        : emojiGlyphs[glyphId]
          ? <span className={compact ? "text-sm" : "text-xl"}>{emojiGlyphs[glyphId]}</span>
          : <Glyph size={compact ? 16 : 21} />}
    </span>
  );
}
/** Grade visual de produtos: a seleção continua alimentando o rascunho existente da venda. */
export function ProductPicker({ data, customerId, tenantId, value, onChange }) {
  const products = Array.isArray(data?.products) ? data.products.filter((item) => !item.archived) : [];
  const settings = data?.settings || {};
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const { t } = useTranslation(),
    u = (key) => t("upgrade." + key),
    recommendations = productRecommendations({ ...data, products, sales: Array.isArray(data?.sales) ? data.sales : [] }, customerId);
  const categories = [...new Set(products.map((item) => String(item.category || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, settings.locale || "pt-BR"));
  const query = search.trim().toLocaleLowerCase(settings.locale || "pt-BR");
  const filtered = products.filter((item) => {
    const text = [item.name, item.description, item.invoiceName, item.sku, item.barcode, item.category, item.variant, item.productFamily].join(" ").toLocaleLowerCase(settings.locale || "pt-BR");
    return (!category || item.category === category) && (!query || text.includes(query));
  });
  const selected = products.find((item) => item.id === value);
  function suggestions(ids, title) {
    return !!ids.length && (
      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold">{title}</p>
        <div className="flex flex-wrap gap-2">
          {ids.map((id) => {
            const item = products.find((product) => product.id === id);
            if (!item) return null;
            return (
              <button type="button" key={id} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-left dark:border-slate-600" onClick={() => onChange(id)}>
                {item.name} <span className="text-xs">• {money(item.price, settings.currency)}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <Field label={u("productSearch")}>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome, categoria, marca, SKU ou código de barras" />
      </Field>
      <div className="my-3 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Categorias de produtos">
        {["", ...categories].map((item) => (
          <button
            type="button"
            key={item || "__all"}
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
            className={"shrink-0 rounded-full border px-3 py-2 text-sm font-medium " + (category === item ? "border-[#147d64] bg-[#147d64] text-white" : "border-slate-300 bg-surface dark:border-slate-600")}
          >
            {item || "Todas"}
          </button>
        ))}
      </div>
      {selected && (
        <p className="mb-3 text-sm text-slate-500 dark:text-slate-300">
          Selecionado: <b>{selected.namingMode === "invoice" && selected.invoiceName ? selected.invoiceName : selected.name}</b>
        </p>
      )}
      <p className="mb-2 text-xs text-slate-500 dark:text-slate-300">{filtered.length} produto(s)</p>
      <div className="grid max-h-[34rem] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 xl:grid-cols-4">
        {filtered.map((item) => {
          const isSelected = item.id === value;
          const color = /^#[0-9a-f]{6}$/i.test(item.productColor || "") ? item.productColor : "#0f766e";
          return (
            <button
              type="button"
              key={item.id}
              aria-pressed={isSelected}
              onClick={() => onChange(item.id)}
              className={"min-w-0 rounded-xl border-2 bg-surface p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md " + (isSelected ? "ring-2 ring-offset-2" : "")}
              style={{ borderColor: color, outlineColor: color, "--tw-ring-color": color }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {item.imageId && <ProductImage tenantId={tenantId} product={item} />}
                  <ProductIcon product={item} settings={settings} />
                </div>
                <span className="min-w-0 text-right text-xs text-slate-500 dark:text-slate-300">{item.category || "Sem categoria"}</span>
              </div>
              <b className="mt-3 block line-clamp-2 text-sm">{item.namingMode === "invoice" && item.invoiceName ? item.invoiceName : item.name}</b>
              <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-300">{[item.variant, item.productFamily, item.sku].filter(Boolean).join(" • ")}</p>
              <p className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs">
                <span>{item.stock} {item.unit}</span>
                <strong className="text-sm">{money(item.price, settings.currency)}</strong>
              </p>
            </button>
          );
        })}
        {!filtered.length && <p className="col-span-full rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">Nenhum produto encontrado para esse filtro.</p>}
      </div>
      {recommendations.favorites.length > 0 && suggestions(recommendations.favorites, u("favorites"))}
      {recommendations.recent.length > 0 && suggestions(recommendations.recent, u("recentProducts"))}
    </section>
  );
}

