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
/** Indicadores financeiros usam agregações históricas; a tabela mostra vendas recentes. */
export function Overview({ data: d }) {
  const { t } = useTranslation();
  const m = (v) => money(v, d.settings.currency);
  const total = d.overview?.completedRevenue ??
    d.sales.filter((s) => s.status === "completed").reduce((a, s) => a + s.total, 0);
  const productsCount = d.overview?.productsCount ?? d.products.length;
  const pendingCount = d.overview?.pendingSalesCount ??
    d.sales.filter((s) => s.status === "pending").length;
  return (
    <div className="space-y-6">
      {d.products.some((p) => stockStatus(p) !== "normal") && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {t("reports.alert", {
            count: d.products.filter((p) => stockStatus(p) !== "normal").length,
          })}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          [t("overview.revenue"), m(total)],
          [t("overview.products"), productsCount],
          [
            t("overview.pending"),
            pendingCount,
          ],
        ].map(([label, value]) => (
          <Card key={label}>
            <p className="text-sm text-slate-500 dark:text-slate-300">
              {label}
            </p>
            <p className="mt-3 text-3xl font-semibold">{value}</p>
            <p className="mt-3 text-xs text-slate-400 dark:text-slate-400">
              {t("overview.window")}
            </p>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <Card title={t("overview.activity")}>
            <Table
              headers={[
                t("product"),
                t("quantity"),
                t("total"),
                t("statusLabel"),
              ]}
              empty={!d.sales.length}
            >
              {d.sales.slice(0, 8).map((s) => (
                <tr key={s.id}>
                  <Cell>{s.product}</Cell>
                  <Cell>{s.quantity}</Cell>
                  <Cell>{m(s.total)}</Cell>
                  <Cell>
                    <Badge pending={s.status === "pending"}>
                      {t("status." + s.status)}
                    </Badge>
                  </Cell>
                </tr>
              ))}
            </Table>
          </Card>
        </div>
        <Card title={t("overview.start")}>
          <ol className="space-y-5 text-sm">
            {["products", "stock", "team", "sales"].map((x, i) => (
              <li key={x} className="flex items-start gap-3">
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 text-brand">
                  {i + 1}
                </span>
                <span>{t("overview.step." + x)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 p-4 text-sm text-brand">
            {t("overview.free")}
          </div>
        </Card>
      </div>
    </div>
  );
}
