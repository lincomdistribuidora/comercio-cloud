import { StockEntryReason } from "../components/StockEntryReason";
import { stockEntryReasons } from "../../functions/src/domain/stockReasons.js";
import { InventoryCountFields } from "../components/InventoryCountFields";
import { Autocomplete } from "../components/Autocomplete";
import { StockInventory } from "../components/StockInventory";
import { StockHistory } from "../components/StockHistory";
import { stockStatus } from "../domain/inventoryReports";
import { Plus, Settings2 } from "lucide-react";
import { ProductIcon } from "../components/ProductPicker";
import { ProductImage } from "../components/ProductImage";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card } from "../components/ui";
import {
  can,
} from "../domain/policy";
import {  form, Packaging } from "./shared";
/** Registra entrada com conversão explícita de embalagem em unidades. */
export function Stock({ data: d, member, run, busy, tenantId, onOpenProducts, onOpenSettings }) {
  const { t } = useTranslation();
  const products = Array.isArray(d?.products) ? d.products : [];
  const settings = d?.settings || {};
  const activeProducts = products.filter((product) => !product.archived);
  const [productId, setProduct] = useState(""),
    [pack, setPack] = useState("package"),
    [quantity, setQuantity] = useState(1);
  const p = activeProducts.find((product) => product.id === productId);
  const attention = activeProducts.filter(
    (product) => stockStatus(product) !== "normal",
  );
  const [attentionVersion, setAttentionVersion] = useState(0);
  const [countProduct, setCountProduct] = useState("");
  const countedProduct = activeProducts.find(product => product.id === countProduct);
  return (
    <div className="space-y-6">
      {member.role === "owner" && <StockPolicyCard key={String(settings.allowNegativeStock === true)}
        enabled={settings.allowNegativeStock === true} run={run} busy={busy} />}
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
        products={products}
        locale={settings.locale}
        attentionOnly={!!attention.length}
        onOpenProducts={onOpenProducts}
      />
      {can(member, "stock.adjust") && (
        <Card title={t("stockPage.entry")} collapsible defaultOpen={!activeProducts.length} description="Abra para registrar uma entrada ou ajuste manual de estoque.">
          {!activeProducts.length ? (
            <div className="rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
              <p className="font-semibold">Ainda não há produtos cadastrados para registrar entrada de mercadoria.</p>
              <Button type="button" secondary className="mt-3" onClick={onOpenProducts}>Cadastrar produto</Button>
            </div>
          ) : (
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
                trailingAction={
                  <Button
                    type="button"
                    secondary
                    aria-label="Cadastrar produto"
                    title="Cadastrar produto"
                    onClick={onOpenProducts}
                  >
                    <Plus size={17} aria-hidden="true" />
                  </Button>
                }
                options={activeProducts.map((product) => ({
                  value: product.id,
                  label: product.name,
                  product,
                  searchText: [
                    product.sku,
                    product.barcode,
                    product.invoiceName,
                    product.category,
                  ].join(" "),
                  description: `${product.stock} ${product.unit}`,
                }))}
                renderOption={(option) => {
                  const product = option.product;
                  return (
                    <span className="flex items-center gap-3">
                      {product.imageId ? (
                        <ProductImage tenantId={tenantId} product={product} className="h-10 w-10" fallback={<ProductIcon product={product} settings={settings} />} />
                      ) : (
                        <ProductIcon product={product} settings={settings} />
                      )}
                      <span className="min-w-0">
                        <span className="block break-words font-medium">{product.name}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-300">
                          {product.category || product.sku || "Produto"} • {product.stock} {product.unit}
                        </span>
                      </span>
                    </span>
                  );
                }}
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
            <StockEntryReason reasons={stockEntryReasons(settings)} onManage={member.role === "owner" ? onOpenSettings : undefined} />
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
          )}
        </Card>
      )}
      {can(member, "stock.adjust") && <Card title="Conferência de inventário" collapsible description="Registre a contagem física e mantenha o histórico de auditoria.">
        <form className="space-y-4" onSubmit={async e => {
          e.preventDefault();
          const values = form(e);
          if (!countedProduct || values.inventoryCount === "") return;
          const ok = await run("inventoryCount", { productId:countedProduct.id, requestId:crypto.randomUUID(),
            expectedStock:countedProduct.stock, counted:Number(values.inventoryCount), reason:values.inventoryReason, kind:"count" });
          if (ok) setCountProduct("");
        }}>
          <Field label="Produto"><Autocomplete required value={countProduct} onChange={setCountProduct}
            options={activeProducts.map(product => ({ value:product.id, label:product.name, description:product.stock + " " + product.unit }))} /></Field>
          {countedProduct && <InventoryCountFields key={countedProduct.id + ":" + countedProduct.stock} initialStock={countedProduct.stock} />}
          <Button disabled={busy || !countedProduct}>Confirmar contagem</Button>
        </form>
      </Card>}
      <StockHistory movements={Array.isArray(d?.movements) ? d.movements : []} locale={settings.locale} />
    </div>
  );
}


function StockPolicyCard({ enabled, run, busy }) {
  const { t } = useTranslation();
  const [allowNegativeStock, setAllowNegativeStock] = useState(enabled);
  return <Card title={t("stockPolicyUX.title")} icon={Settings2} collapsible description={t("stockPolicyUX.description")}>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      await run("stockPolicy", { allowNegativeStock });
    }}>
      <label className="flex items-start gap-3 text-sm font-medium">
        <input type="checkbox" className="mt-0.5 w-auto" checked={allowNegativeStock}
          onChange={(event) => setAllowNegativeStock(event.target.checked)} />
        {t("stockPolicyUX.label")}
      </label>
      <p className="text-xs text-slate-600 dark:text-slate-300">{t("stockPolicyUX.hint")}</p>
      <Button disabled={busy || allowNegativeStock === enabled}>{t("save")}</Button>
    </form>
  </Card>;
}
