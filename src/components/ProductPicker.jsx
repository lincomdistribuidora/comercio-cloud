import { useTranslation } from "react-i18next";
import { Autocomplete } from "./Autocomplete";
import { ProductImage } from "./ProductImage";
import { productRecommendations } from "../domain/productDiscovery";
import { Field } from "./ui";
import { money } from "../pages/shared";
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
              label:
                p.namingMode === "invoice" && p.invoiceName
                  ? p.invoiceName
                  : p.name,
              searchText: [
                p.name,
                p.description,
                p.invoiceName,
                p.sku,
                p.barcode,
                p.category,
              ].join(" "),
              description: `${p.stock} ${p.unit} • ${money(p.price, settings.currency)}`,
            }))}
        />
      </Field>
      {selected && (
        <div className="mt-3 flex items-center gap-3">
          <ProductImage tenantId={tenantId} product={selected} />
          <p className="font-semibold">
            {selected.name} • {selected.stock} {selected.unit} •{" "}
            {money(selected.price, settings.currency)}
          </p>
        </div>
      )}
      {suggestions(recommendations.favorites, u("favorites"))}
      {suggestions(recommendations.recent, u("recentProducts"))}
    </div>
  );
}
