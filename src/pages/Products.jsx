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
export function Products({ data: d, member, run, busy, tenantName }) {
  const { t } = useTranslation();
  const [showArchived, setShowArchived] = useState(false);
  const [importing, setImporting] = useState(false);
  const [edit, setEdit] = useState(null);
  const allowed = can(member, "products.write");
  async function submit(e) {
    e.preventDefault();
    const el = e.currentTarget,
      f = form(e);
    const ok = await run("product", {
      ...f,
      id: edit?.id || "",
      minStock: Number(f.minStock),
      packSize: Number(f.packSize),
      price: cents(f.price),
      cost: cents(f.cost),
    });
    if (ok) {
      el.reset();
      setEdit(null);
    }
  }
  usePanelBack(() => setEdit(null), !!edit, 10);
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
      {allowed && (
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
              {edit && (
                <Button secondary type="button" onClick={() => setEdit(null)}>
                  {t("cancel")}
                </Button>
              )}
            </div>
          </form>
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
        <Table
          headers={[
            t("product"),
            t("products.pack"),
            t("nav.stock"),
            t("products.price"),
            t("actions"),
          ]}
          empty={!d.products.some((p) => showArchived || !p.archived)}
        >
          {d.products
            .filter((p) => showArchived || !p.archived)
            .map((p) => (
              <tr key={p.id}>
                <Cell>
                  <b>{p.name}</b>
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
                    <Button secondary onClick={() => setEdit(p)}>
                      {t("edit")}
                    </Button>
                  )}
                </Cell>
              </tr>
            ))}
        </Table>
      </Card>
    </div>
  );
}
