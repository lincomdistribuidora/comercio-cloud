import { ProductImage } from "./ProductImage";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  searchProducts,
  productRecommendations,
} from "../domain/productDiscovery";
import { Field, Button } from "./ui";
import { money } from "../pages/shared";
/** Busca e sugestões determinísticas no escopo da loja; seleção nunca grava a venda. */
export function ProductPicker({ data, customerId, tenantId, value, onChange }) {
  const { t } = useTranslation(),
    u = (k) => t("upgrade." + k);
  const [query, setQuery] = useState("");
  const recommendations = productRecommendations(data, customerId);
  const results = searchProducts(data.products, query).slice(0, 20);
  const selected = data.products.find((p) => p.id === value);
  function pick(id) {
    onChange(id);
    setQuery("");
  }
  function suggestions(ids, title) {
    if (!ids.length || query) return null;
    return (
      <div className="mt-3">
        <p className="mb-2 text-xs font-semibold">{title}</p>
        <div className="flex flex-wrap gap-2">
          {ids.map((id) => {
            const p = data.products.find((p) => p.id === id);
            return (
              <button
                type="button"
                key={id}
                className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm text-left"
                onClick={() => pick(id)}
              >
                {p.name}{" "}
                <span className="text-xs">
                  • {money(p.price, data.settings.currency)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <div className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
      <Field
        label={u("productSearch")}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {selected && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold">
            {selected.name} • {selected.stock} {selected.unit} •{" "}
            {money(selected.price, data.settings.currency)}
          </p>
          <Button secondary type="button" onClick={() => onChange("")}>
            {u("clearSelection")}
          </Button>
        </div>
      )}
      {suggestions(recommendations.favorites, u("favorites"))}
      {suggestions(recommendations.recent, u("recentProducts"))}
      {(query ||
        (!selected &&
          !recommendations.favorites.length &&
          !recommendations.recent.length)) && (
        <div
          className="mt-3 max-h-64 overflow-y-auto space-y-1"
          aria-label={u("searchResults")}
        >
          {results.map((p) => (
            <button
              type="button"
              key={p.id}
              className="flex w-full flex-wrap justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-left text-sm hover:bg-mist"
              onClick={() => pick(p.id)}
            >
              <span className="flex items-center gap-3">
                <ProductImage tenantId={tenantId} product={p} />
                {p.namingMode === "invoice" && p.invoiceName
                  ? p.invoiceName
                  : p.name}
              </span>
              <span>
                {p.stock} {p.unit} • {money(p.price, data.settings.currency)}
              </span>
            </button>
          ))}
          {!results.length && <p className="py-3 text-sm">{u("noProducts")}</p>}
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {u("searchLimit")}
          </p>
        </div>
      )}
    </div>
  );
}
