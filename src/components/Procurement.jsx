import { Autocomplete } from "./Autocomplete";
import { ProductImage } from "./ProductImage";
import { ChevronDown, Plus, Truck } from "lucide-react";
import { stockStatus } from "../domain/inventoryReports";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Button, Table, Cell } from "./ui";
import { cents, can } from "../domain/policy";
import { replenishment, prepareReceipt } from "../domain/procurement";
import { localDateKey } from "../domain/saleDateFilter";
import { money } from "../pages/shared";
/** Entrada manual a partir da nota, conferida antes de movimentar estoque e contas a pagar. */
export function Procurement({ data, member, run, busy, tenantId, onOpenProducts, onOpenSuppliers }) {
  const { t } = useTranslation(),
    u = (k) => t("upgrade." + k);
  const [mode, setMode] = useState("plan"),
    [noInvoice, setNoInvoice] = useState(false),
    [period, setPeriod] = useState("month"),
    [receiptStatus, setReceiptStatus] = useState("all"),
    [lines, setLines] = useState([]),
    [selected, setSelected] = useState(""),
    [error, setError] = useState(""),
    [review, setReview] = useState(null),
    [requestId, setRequest] = useState(() => crypto.randomUUID());
  const safeData = {
    ...(data || {}),
    products: Array.isArray(data?.products) ? data.products : [],
    receipts: Array.isArray(data?.receipts) ? data.receipts : [],
    suppliers: Array.isArray(data?.suppliers) ? data.suppliers : [],
    sales: Array.isArray(data?.sales) ? data.sales : [],
    settings: data?.settings || {},
  };
  const products = safeData.products.filter((p) => !p.archived),
    suppliers = safeData.suppliers.filter((s) => !s.archived);
  const product = products.find((p) => p.id === selected),
    m = (n) => money(n, safeData.settings.currency);
  const receiptMatches = (r) =>
    (period === "month" ? String(r.date || "").slice(0, 7) === localDateKey().slice(0, 7) : String(r.date || "").slice(0, 4) === localDateKey().slice(0, 4)) &&
    (receiptStatus === "all" || (receiptStatus === "paid" ? r.paid === true : r.paid !== true));
  const productCreateAction = onOpenProducts ? (
    <Button type="button" secondary aria-label="Cadastrar produto" title="Cadastrar produto" onClick={onOpenProducts}>
      <Plus size={17} aria-hidden="true" />
    </Button>
  ) : null;
  const supplierCreateAction = onOpenSuppliers ? (
    <Button type="button" secondary aria-label="Cadastrar fornecedor" title="Cadastrar fornecedor" onClick={onOpenSuppliers}>
      <Plus size={17} aria-hidden="true" />
    </Button>
  ) : null;
  function productSelect(name, onChange, value) {
    const selectedProduct = products.find((item) => item.id === (value ?? selected));
    const glyph = ({ drink: "🥤", candy: "🍬", cigarette: "🚬", package: "📦", wine: "🍷", coffee: "☕", milk: "🥛", tag: "🏷️", cart: "🛒", box: "📦" })[selectedProduct?.productIcon] || "📦";
    return (
      <>
      <Autocomplete
        name={name}
        required
        value={value ?? selected}
        onChange={(id) => { setSelected(id); onChange?.({ target: { value: id } }); }}
        trailingAction={productCreateAction}
        options={products.map((p) => ({
          value: p.id,
          label: p.name,
          searchText: [p.sku, p.barcode, p.invoiceName].join(" "),
          product: p,
        }))}
        renderOption={(option) => {
          const item = option.product;
          const glyph = ({ drink: "🥤", candy: "🍬", cigarette: "🚬", package: "📦", wine: "🍷", coffee: "☕", milk: "🥛", tag: "🏷️", cart: "🛒", box: "📦" })[item.productIcon] || "📦";
          return <div className="flex min-w-0 items-center gap-3"><ProductImage tenantId={tenantId || data?.tenantId || ""} product={item} className="h-10 w-10" fallback={<span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-lg text-white" style={{ backgroundColor: item.productColor || "#0f766e" }}>{glyph}</span>} /><span className="min-w-0"><b className="block truncate">{item.name}</b><small className="text-slate-500">Estoque: {item.stock} {item.unit || "un"}{item.sku ? " • " + item.sku : ""}</small></span></div>;
        }}
      />
      {selectedProduct && <div className="mt-2 flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 p-2 dark:border-slate-700"><ProductImage tenantId={tenantId || data?.tenantId || ""} product={selectedProduct} className="h-11 w-11" fallback={<span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-lg text-white" style={{ backgroundColor: selectedProduct.productColor || "#0f766e" }}>{glyph}</span>} /><span className="min-w-0"><b className="block truncate">{selectedProduct.name}</b><small className="text-slate-500">Estoque atual: {selectedProduct.stock} {selectedProduct.unit || "un"}</small></span></div>}
      </>
    );
  }
  const supplierSelect = (
    <Autocomplete
      name="supplierId"
      required={!noInvoice}
      trailingAction={supplierCreateAction}
      options={suppliers.map((s) => ({
        value: s.id,
        label: s.name,
        searchText: [s.email, s.phone].join(" "),
      }))}
    />
  );
  if (!can(member, "stock.adjust") || !can(member, "finance.manage")) return null;
  return (
    <Card title={u("purchasing")} collapsible description={u("planningHint")}>
      <div className="mb-5 flex flex-wrap gap-3">
        <Button secondary={mode !== "plan"} onClick={() => setMode("plan")}>
          {u("purchasePlan")}
        </Button>
        <Button
          secondary={mode !== "receipt"}
          onClick={() => setMode("receipt")}
        >
          {u("invoiceEntry")}
        </Button>
      </div>
      {(!products.length || !suppliers.length) && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {!products.length && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              <span className="font-semibold">Ainda não há produtos cadastrados.</span>
              <Button type="button" secondary onClick={onOpenProducts}>Cadastrar produto</Button>
            </div>
          )}
          {!suppliers.length && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
              <span className="font-semibold">Cadastre um fornecedor para registrar ofertas e notas de compra.</span>
              <Button type="button" secondary onClick={onOpenSuppliers}>Cadastrar fornecedor</Button>
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mb-4 text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {mode === "plan" ? (
        <>
          <details className="group mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm transition dark:border-slate-700 dark:bg-slate-900/40">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 dark:hover:bg-slate-800/70 [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Truck size={19} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-800 dark:text-slate-100">
                    {u("supplierTerms")}
                  </span>
                  <span className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400">
                    {u("supplierTermsHint")}
                  </span>
                </span>
              </span>
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition-transform duration-200 group-open:rotate-180 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <ChevronDown size={18} aria-hidden="true" />
              </span>
            </summary>
            <div className="border-t border-slate-200 p-4 sm:p-5 dark:border-slate-700">
            <form
              className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                const ok = await run("supplierOffer", {
                  ...f,
                  cost: cents(f.cost),
                  packSize: Number(f.packSize),
                  leadDays: Number(f.leadDays),
                  frequencyDays: Number(f.frequencyDays),
                });
                if (ok) setError("");
              }}
            >
              <Field label={t("product")}>{productSelect("productId")}</Field>
              <Field label={t("nav.suppliers")}>{supplierSelect}</Field>
              <Field
                key={selected}
                name="packSize"
                label="Unidades por embalagem (cadastradas no produto)"
                type="number"
                value={product?.packSize || ""}
                readOnly
                required
              />
              <Field
                name="cost"
                label={u("invoiceCost")}
                type="number"
                min="0"
                step="0.01"
                required
              />
              <Field
                name="leadDays"
                label={u("leadDays")}
                type="number"
                min="0"
                defaultValue="1"
                required
              />
              <Field
                name="frequencyDays"
                label={u("frequencyDays")}
                type="number"
                min="1"
                defaultValue="7"
                required
              />
              <Field
                name="expectedDate"
                label={u("expectedDate")}
                type="date"
              />
              <Button disabled={busy}>{t("save")}</Button>
            </form>
            </div>
          </details>
          <Table
            headers={[
              t("product"),
              t("nav.stock"),
              u("sold30"),
              u("supplierRecommendation"),
            ]}
            empty={
              !products.some(
                (p) => stockStatus(p) !== "normal" || p.supplierOffers?.length,
              )
            }
          >
            {products
              .filter(
                (p) => stockStatus(p) !== "normal" || p.supplierOffers?.length,
              )
              .map((p) => {
                const r = replenishment(safeData, p);
                return (
                  <tr key={p.id}>
                    <Cell>{p.name}</Cell>
                    <Cell>
                      {p.stock} • {t("reports.minStock")}: {p.minStock || 0}
                    </Cell>
                    <Cell>{r.sold}</Cell>
                    <Cell>
                      {r.offers.length ? (
                        r.offers.map((o, i) => (
                          <p key={o.supplierId} className="mb-2">
                            {
                              suppliers.find((s) => s.id === o.supplierId)
                                ?.name
                            }
                            :{" "}
                            <b>
                              {o.packages} × {o.packSize} = {o.purchaseUnits}{" "}
                              {p.unit}
                            </b>{" "}
                            • {m(o.total)} • {u("unitCost")}: {m(o.unitCost)} •{" "}
                            {u("leadDays")}: {o.leadDays} • {u("frequencyDays")}
                            : {o.frequencyDays}{" "}
                            {o.expectedDate ? " • " + o.expectedDate : ""}{" "}
                            {i === 0 ? " • " + u("lowestUnitCost") : ""}
                          </p>
                        ))
                      ) : (
                        <p>
                          {u("minimumRestock")}: {r.minimum} {p.unit} •{" "}
                          {u("addSupplierTerms")}
                        </p>
                      )}
                    </Cell>
                  </tr>
                );
              })}
          </Table>
        </>
      ) : !can(member, "finance.manage") ? (
        <p>{t("denied")}</p>
      ) : review ? (
        <div className="space-y-4">
          <h3 className="font-semibold">
            {u("reviewInvoice")}: {review.number} • {review.supplier}
          </h3>
          {review.lines.map((l, i) => (
            <p key={i}>
              {l.product}: {l.quantity} × {l.factor} = <b>{l.units}</b> •{" "}
              {m(l.amount)}
            </p>
          ))}
          <p>
            {t("total")}: <b>{m(review.total)}</b> •{" "}
            {review.paid ? t("status.paid") : t("status.planned")} •{" "}
            {review.due}
          </p>
          <p className="text-sm">{u("invoiceHint")}</p>
          <Button secondary onClick={() => setReview(null)}>
            {t("header.back")}
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (await run("stockReceipt", { ...review, requestId })) {
                setReview(null);
                setLines([]);
                setRequest(crypto.randomUUID());
              }
            }}
          >
            {u("confirmInvoice")}
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm">{u("manualInvoice")}</p>
          <form
            className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              try {
                if (!product) throw Error(u("noProducts"));
                const line = {
                  productId: selected,
                  quantity: Number(f.quantity),
                  factor: Number(f.factor),
                  cost: cents(f.cost),
                  costBasis: f.costBasis || "package",
                  invoiceName: f.invoiceName || "",
                };
                if (
                  !Number.isSafeInteger(line.quantity) ||
                  line.quantity < 1 ||
                  !Number.isSafeInteger(line.factor) ||
                  line.factor < 1
                )
                  throw Error(u("invalidInvoiceLine"));
                setLines([...lines, line]);
                setError("");
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            <Field label={t("product")}>
              {productSelect(
                "productId",
                (e) => setSelected(e.target.value),
                selected,
              )}
            </Field>
            <Field
              name="quantity"
              label={t("quantity")}
              type="number"
              min="1"
              step="1"
              defaultValue="1"
              required
            />
            <Field
              key={selected}
              name="factor"
              label={u("invoiceFactor")}
              type="number"
              min="1"
              step="1"
              defaultValue={product?.packSize || 1}
              required
            />
            <Field
              key={selected + "-invoice"}
              name="invoiceName"
              label={u("invoiceName")}
              defaultValue={product?.invoiceName || ""}
              maxLength={200}
            />
            <Field name="cost" label="Custo informado" type="number" min="0" step="0.01" required />
            <Field label="Valor corresponde a">
              <select name="costBasis" defaultValue="package">
                <option value="package">Embalagem da compra</option>
                <option value="unit">Cada unidade-base</option>
              </select>
            </Field>
            {product && <p className="rounded-lg bg-mist p-3 text-sm sm:col-span-2 xl:col-span-3">Após adicionar: quantidade × fator = unidades no estoque. O sistema calcula o custo por unidade-base e atualiza o estoque.</p>}
            <Button disabled={!product}>{u("addInvoiceLine")}</Button>
          </form>
          <div className="my-4 space-y-2">
            {lines.map((l, i) => (
              <div
                key={i}
                className="flex flex-wrap items-center gap-3 text-sm"
              >
                <span>
                  {products.find((p) => p.id === l.productId)?.name} • {l.quantity} × {l.factor} = {l.quantity * l.factor} un •{" "}
                  {m((l.costBasis === "unit" ? l.cost * l.factor : l.cost) * l.quantity)} total • {m(l.costBasis === "unit" ? l.cost : Math.round(l.cost / l.factor))} por unidade-base
                </span>
                <Button
                  secondary
                  onClick={() => setLines(lines.filter((_, n) => n !== i))}
                >
                  {t("remove")}
                </Button>
              </div>
            ))}
          </div>
          <form
            className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                const f = Object.fromEntries(new FormData(e.currentTarget));
                setReview(
                  prepareReceipt(safeData, { ...f, noInvoice, paid: f.paid === "on", lines }),
                );
                setError("");
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            <label className="flex items-center gap-2 text-sm sm:col-span-2 xl:col-span-4">
              <input type="checkbox" className="w-auto" checked={noInvoice} disabled={safeData.settings.allowUninvoicedPurchases === false} onChange={(e) => setNoInvoice(e.target.checked)} />
              Registrar compra sem nota fiscal
            </label>
            {!noInvoice && <Field label={t("nav.suppliers")}>{supplierSelect}</Field>}
            {!noInvoice && <Field name="number" label={u("invoiceNumber")} required />}
            <Field
              name="date"
              label={t("date")}
              type="date"
              defaultValue={localDateKey()}
              required
            />
            <Field
              name="due"
              label={t("finance.due")}
              type="date"
              defaultValue={localDateKey()}
              required
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="paid" className="w-auto" />
              {u("invoicePaid")}
            </label>
            <Button disabled={busy || !lines.length}>
              {u("reviewInvoice")}
            </Button>
          </form>
        </>
      )}
        <section className="mt-6 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">Compras pagas e a vencer</h3>
            <select aria-label="Período das compras" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-auto">
              <option value="month">Este mês</option><option value="year">Este ano</option>
            </select>
            <select aria-label="Situação das compras" value={receiptStatus} onChange={(e) => setReceiptStatus(e.target.value)} className="w-auto">
              <option value="all">Todas</option><option value="pending">A vencer</option><option value="paid">Pagas</option>
            </select>
          </div>
          <Table headers={["Data", "Fornecedor", "Nota", "Vencimento", "Situação", "Total"]} empty={!safeData.receipts.some(receiptMatches)}>
            {safeData.receipts.filter(receiptMatches).sort((a,b) => String(b.date).localeCompare(String(a.date))).map((r) => <tr key={r.id}><Cell>{r.date}</Cell><Cell>{r.supplier || "Compra sem nota"}</Cell><Cell>{r.number || "—"}</Cell><Cell>{r.due || r.date}</Cell><Cell>{r.paid ? t("status.paid") : t("status.planned")}</Cell><Cell>{m(r.total)}</Cell></tr>)}
          </Table>
        </section>
    </Card>
  );
}
