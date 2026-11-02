import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Button, Table, Cell } from "../components/ui";
import { can } from "../domain/policy";
import { inventoryReport, reportCSV } from "../domain/inventoryReports";
import { money } from "./shared";
/** Relatório de mercadorias por unidade, com reposição e exportação dos dados filtrados. */
export function Reports({ data, member, tenantName }) {
  const { t } = useTranslation(),
    f = (k) => t("reports." + k),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [view, setView] = useState("inventory");
  if (!can(member, "reports.view")) return <Card>{t("denied")}</Card>;
  const inventory = inventoryReport(data.products),
    rows = inventory.filter(
      (p) =>
        (filter === "all" || p.status === filter) &&
        [p.name, p.sku]
          .join(" ")
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase()),
    ),
    sales = data.sales.filter(
      (s) =>
        s.status === "completed" &&
        (!from || s.date.slice(0, 10) >= from) &&
        (!to || s.date.slice(0, 10) <= to),
    ),
    sold = new Map();
  for (const sale of sales)
    for (const i of sale.items || [
      {
        productId: sale.productId,
        product: sale.product,
        quantity: sale.quantity,
        total: sale.total,
      },
    ]) {
      const old = sold.get(i.productId) || {
        name: i.product,
        quantity: 0,
        total: 0,
      };
      old.quantity += i.quantity;
      old.total += i.total;
      sold.set(i.productId, old);
    }
  const merchandise = [...sold.values()]
      .filter((p) =>
        p.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
      )
      .sort((a, b) => b.total - a.total),
    m = (n) => money(n, data.settings.currency);
  function download() {
    const csv =
      view === "inventory"
        ? reportCSV(
            [
              t("product"),
              t("nav.stock"),
              f("minStock"),
              f("replenish"),
              f("costValue"),
              f("saleValue"),
            ],
            rows.map((p) => [
              p.name,
              p.stock,
              p.minStock,
              p.replenish,
              (p.costValue / 100).toFixed(2),
              (p.saleValue / 100).toFixed(2),
            ]),
          )
        : reportCSV(
            [t("product"), t("quantity"), t("total")],
            merchandise.map((p) => [
              p.name,
              p.quantity,
              (p.total / 100).toFixed(2),
            ]),
          );
    const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = "orbita-" + view + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{tenantName}</h2>
        <Button onClick={download}>{f("export")}</Button>
      </div>
      <Card>
        <div className="mb-5 flex flex-wrap gap-3">
          <Button
            secondary={view !== "inventory"}
            onClick={() => setView("inventory")}
          >
            {f("inventory")}
          </Button>
          <Button secondary={view !== "sales"} onClick={() => setView("sales")}>
            {f("merchandiseSales")}
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label={f("search")}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {view === "inventory" ? (
            <Field label={t("statusLabel")}>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {["all", "low", "empty", "normal"].map((k) => (
                  <option key={k} value={k}>
                    {f(k)}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <>
              <Field
                label={f("from")}
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
              <Field
                label={f("to")}
                type="date"
                min={from}
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </>
          )}
        </div>
        {view === "inventory" ? (
          <>
            <div className="my-6 grid gap-4 sm:grid-cols-3">
              <p>
                {f("items")}: <b>{rows.length}</b>
              </p>
              <p>
                {f("costValue")}:{" "}
                <b>{m(rows.reduce((n, p) => n + p.costValue, 0))}</b>
              </p>
              <p>
                {f("saleValue")}:{" "}
                <b>{m(rows.reduce((n, p) => n + p.saleValue, 0))}</b>
              </p>
            </div>
            <Table
              headers={[
                t("product"),
                t("nav.stock"),
                f("minStock"),
                t("statusLabel"),
                f("replenish"),
                f("costValue"),
              ]}
              empty={!rows.length}
            >
              {rows.map((p) => (
                <tr key={p.id}>
                  <Cell>{p.name}</Cell>
                  <Cell>
                    {p.stock} {p.unit}
                  </Cell>
                  <Cell>{p.minStock}</Cell>
                  <Cell>{f(p.status)}</Cell>
                  <Cell>{p.replenish}</Cell>
                  <Cell>{m(p.costValue)}</Cell>
                </tr>
              ))}
            </Table>
            <p className="mt-4 text-sm">{f("hint")}</p>
          </>
        ) : (
          <>
            <p className="my-5">
              {f("completedSales")}: {sales.length} • {f("gross")}:{" "}
              {m(merchandise.reduce((n, p) => n + p.total, 0))}
            </p>
            <Table
              headers={[t("product"), t("quantity"), t("total")]}
              empty={!merchandise.length}
            >
              {merchandise.map((p, i) => (
                <tr key={i}>
                  <Cell>{p.name}</Cell>
                  <Cell>{p.quantity}</Cell>
                  <Cell>{m(p.total)}</Cell>
                </tr>
              ))}
            </Table>
            <p className="mt-4 text-sm">{f("salesHint")}</p>
          </>
        )}
      </Card>
    </div>
  );
}
