import { useTranslation } from "react-i18next";
import { Package, Wine, Coffee, Milk, Tag, Box, ShoppingCart } from "lucide-react";

import { Autocomplete } from "./Autocomplete";
import { ProductImage } from "./ProductImage";
import { productRecommendations } from "../domain/productDiscovery";
import { Field } from "./ui";
import { money } from "../pages/shared";

const glyphs = { wine: Wine, coffee: Coffee, milk: Milk, tag: Tag, box: Box, cart: ShoppingCart, package: Package };
/** Autocomplete compartilhado e sugestões sem duplicar produtos; nenhuma seleção grava a venda. */
export function ProductPicker({ data, customerId, tenantId, value, onChange }) {
  const products = Array.isArray(data?.products) ? data.products : [];
  const settings = data?.settings || {};
  const { t } = useTranslation(),
    u = (key) => t("upgrade." + key),
    recommendations = productRecommendations({ ...data, products, sales: Array.isArray(data?.sales) ? data.sales : [] }, customerId),
    selected = products.find((p) => p.id === value);
  function suggestions(ids, title) {
    return (
      !!ids.length && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold">{title}</p>
          <div className="flex flex-wrap gap-2">
            {ids.map((id) => {
              const p = products.find((p) => p.id === id);
              return (
                <button
                  type="button"
                  key={id}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm text-left"
                  onClick={() => onChange(id)}
                >
                  {p.name}{" "}
                  <span className="text-xs">
                    • {money(p.price, settings.currency)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )
    );
  }
  return (
    <div className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
      <Field label={u("productSearch")}>
        <Autocomplete
          required
          value={value}
          onChange={onChange}
          options={products
            .filter((p) => !p.archived)
            .map((p) => ({
              value: p.id,
              label: `${p.namingMode === "invoice" && p.invoiceName ? p.invoiceName : p.name}${p.variant ? ` • ${p.variant}` : ""}`,
              searchText: [
                p.name,
                p.description,
                p.invoiceName,
                p.sku,
                p.barcode,
                p.category,
                p.variant,
                p.productFamily,
              ].join(" "),
              description: `${p.variant ? `${p.variant} • ` : ""}${p.category || ""} • ${p.stock} ${p.unit} • ${money(p.price, settings.currency)}`,
            }))}
        />
      </Field>
      {selected && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border p-3" style={{ borderColor: /^#[0-9a-f]{6}$/i.test(selected.productColor || "") ? selected.productColor : undefined }}>
          {(() => { const Glyph = glyphs[selected.productIcon] || Package; const color = /^#[0-9a-f]{6}$/i.test(selected.productColor || "") ? selected.productColor : "#0f766e"; return <div className="grid h-10 w-10 place-items-center rounded-lg" style={{ color, backgroundColor: `${color}20` }}><Glyph size={21} /></div>; })()}
          {selected.imageId && <ProductImage tenantId={tenantId} product={selected} />}
          <p className="font-semibold">
            {selected.name} {selected.variant ? `• ${selected.variant}` : ""} • {selected.stock} {selected.unit} • {money(selected.price, settings.currency)}
          </p>
        </div>
      )}
      {suggestions(recommendations.favorites, u("favorites"))}
      {suggestions(recommendations.recent, u("recentProducts"))}
    </div>
  );
}
