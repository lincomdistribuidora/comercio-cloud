import { Autocomplete } from "../components/Autocomplete";
import { StockInventory } from "../components/StockInventory";
import { StockHistory } from "../components/StockHistory";
import { Procurement } from "../components/Procurement";
import { stockStatus } from "../domain/inventoryReports";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell, Empty } from "../components/ui";
import {
  can,
  PERMISSIONS,
  rolePermissions,
  cents,
  forecast,
} from "../domain/policy";
import { money, form, Badge, Packaging } from "./shared";
/** Registra entrada com conversão explícita de embalagem em unidades. */
export function Stock({ data: d, member, run, busy }) {
  const { t } = useTranslation();
  const [productId, setProduct] = useState(""),
    [pack, setPack] = useState("package"),
    [quantity, setQuantity] = useState(1);
  const p = d.products.find((p) => p.id === productId);
  const attention = d.products.filter(
    (p) => !p.archived && stockStatus(p) !== "normal",
  );
  const [attentionVersion, setAttentionVersion] = useState(0);
  return (
    <div className="space-y-6">
      {!!attention.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <span>
            {t("stockUX.attentionNotice", { count: attention.length })}
          </span>
          <Button
            secondary
            onClick={() => {
              setAttentionVersion((v) => v + 1);
              document
                .getElementById("current-stock")
                ?.scrollIntoView({ block: "start", behavior: "smooth" });
            }}
          >
            {t("stockUX.viewAttention")}
          </Button>
        </div>
      )}
      <StockInventory
        key={attentionVersion}
        products={d.products}
        locale={d.settings.locale}
        attentionOnly={!!attention.length}
      />
      {can(member, "stock.adjust") && (
        <Card title={t("stockPage.entry")}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await run("movement", {
                productId,
                pack,
                quantity: Number(quantity),
                reason: form(e).reason,
              });
            }}
            className="grid gap-4 sm:grid-cols-4"
          >
            <Field label={t("product")}>
              <Autocomplete
                required
                value={productId}
                onChange={setProduct}
                options={d.products
                  .filter((p) => !p.archived)
                  .map((p) => ({
                    value: p.id,
                    label: p.name,
                    searchText: [
                      p.sku,
                      p.barcode,
                      p.invoiceName,
                      p.category,
                    ].join(" "),
                    description: `${p.stock} ${p.unit}`,
                  }))}
              />
            </Field>
            <Packaging t={t} pack={pack} setPack={setPack} p={p} />
            <Field
              label={t("quantity")}
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
            <Field label={t("reason")} name="reason" required maxLength={200} />
            <p className="text-sm text-brand sm:col-span-3">
              {t("stockPage.conversion", {
                quantity:
                  Number(quantity) *
                  (pack === "package" ? p?.packSize || 0 : 1),
                unit: p?.unit || "un",
              })}
            </p>
            <Button disabled={busy || !p}>{t("stockPage.confirm")}</Button>
          </form>
        </Card>
      )}
      <Procurement data={d} member={member} run={run} busy={busy} />
      <StockHistory movements={d.movements} locale={d.settings.locale} />
    </div>
  );
}
