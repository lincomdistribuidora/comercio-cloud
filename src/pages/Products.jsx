import { Autocomplete } from "../components/Autocomplete";
import { sortTableRows } from "../domain/tableTools";
import { productImages } from "../application/productImages";
import { ProductImage } from "../components/ProductImage";
import { BarcodeCamera } from "../components/BarcodeCamera";
import { searchProducts } from "../domain/productDiscovery";
import { ManageItem } from "../components/ManageItem";
import { ImportLegacy } from "../components/ImportLegacy";
import { stockStatus } from "../domain/inventoryReports";
import { usePanelBack } from "../application/usePanelBack";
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
/** Cadastro de produto; embalagem tem fator fixo e preço é sempre por unidade-base. */
export function Products({ data: d, member, run, busy, tenantName, tenantId }) {
  const { t } = useTranslation();
  const [showArchived, setShowArchived] = useState(false);
  const [importing, setImporting] = useState(false);
  const [edit, setEdit] = useState(null),
    [creating, setCreating] = useState(false),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [lowOnly, setLowOnly] = useState(false),
    [sort, setSort] = useState({ key: "name", direction: "asc" }),
    [page, setPage] = useState(1),
    [barcode, setBarcode] = useState(""),
    [imageError, setImageError] = useState(""),
    [uploading, setUploading] = useState(false);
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
  ).filter((p) => !lowOnly || stockStatus(p) !== "normal");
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
    }
  }
  usePanelBack(
    () => {
      setEdit(null);
      setCreating(false);
    },
    !!edit || creating,
    10,
  );
  if (importing)
    return (
      <ImportLegacy
        data={d}
        type="products"
        run={run}
        busy={busy}
        onClose={() => setImporting(false)}
        tenantName={tenantName}
      />
    );
  return (
    <div className="space-y-6">
      {allowed && can(member, "data.import") && (
        <Button secondary onClick={() => setImporting(true)}>
          {t("migration.title")}
        </Button>
      )}
      {allowed && !edit && !creating && (
        <Button
          onClick={() => {
            setCreating(true);
            setBarcode("");
          }}
        >
          {t("products.new")}
        </Button>
      )}
      {allowed && (edit || creating) && (
        <Card title={t(edit ? "products.edit" : "products.new")}>
          <form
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
              defaultValue={edit?.packName || "Fardo"}
              required
            />
            <Field
              label={t("products.factor")}
              name="packSize"
              type="number"
              min="1"
              max="100000"
              step="1"
              defaultValue={edit?.packSize || 12}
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
              defaultValue={edit?.minStock || 0}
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
                disabled={busy || uploading}
                onClick={() => run("generateProductImage", { id: edit.id })}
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
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {t("management.showArchived")}
        </label>
      )}
      <Card title={t("nav.products")}>
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Field
            label={u("productSearch")}
            type="search"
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
          <label className="flex items-center gap-2 text-sm">
            <input
              className="w-auto"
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
        <p className="mb-3 text-sm">
          {filtered.length} {u("productsFound")}
        </p>
        <Table
          headers={[
            { key: "name", label: t("product") },
            { key: "packSize", label: t("products.pack") },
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
                  {p.packName} × {p.packSize}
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
