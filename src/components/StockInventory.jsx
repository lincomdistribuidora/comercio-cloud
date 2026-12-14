import { useState } from "react";
import { useTranslation } from "react-i18next";
import { stockStatus } from "../domain/inventoryReports";
import { sortTableRows } from "../domain/tableTools";
import { Card, Field, Button, Table, Cell } from "./ui";
/** Saldo atual do catálogo, separado dos movimentos; alerta e filtro usam a mesma regra. */
export function StockInventory({ products, locale, attentionOnly = false, onOpenProducts }) {
  const { t } = useTranslation(),
    u = (key, values) => t("stockUX." + key, values);
  const [filter, setFilter] = useState(attentionOnly ? "attention" : "all"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState({ key: "stock", direction: "asc" }),
    [page, setPage] = useState(1);
  const activeProducts = products.filter((product) => !product.archived);
  const normalized = (s) =>
    String(s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const filtered = products
    .filter(
      (p) =>
        !p.archived &&
        (filter === "all" ||
          (filter === "attention"
            ? stockStatus(p) !== "normal"
            : stockStatus(p) === filter)) &&
        normalized([p.name, p.sku, p.barcode].join(" ")).includes(
          normalized(search),
        ),
    )
    .map((p) => ({ ...p, status: t("reports." + stockStatus(p)) }));
  const sorted = sortTableRows(filtered, sort.key, sort.direction, locale),
    pages = Math.max(1, Math.ceil(sorted.length / 20)),
    current = Math.min(page, pages),
    rows = sorted.slice((current - 1) * 20, current * 20);
  function order(key) {
    setSort({
      key,
      direction: sort.key === key && sort.direction === "asc" ? "desc" : "asc",
    });
    setPage(1);
  }
  return (
    <div id="current-stock" className="scroll-mt-40">
      <Card title={u("currentStock")} collapsible defaultOpen={!activeProducts.length}>
        {!activeProducts.length ? (
          <div className="rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
            <p className="font-semibold">Ainda não há produtos cadastrados para controlar o estoque.</p>
            <p className="mt-1 text-slate-500 dark:text-slate-300">Cadastre os produtos da empresa para consultar saldos e movimentações.</p>
            <Button type="button" secondary className="mt-3" onClick={onOpenProducts}>Cadastrar produto</Button>
          </div>
        ) : (
          <>
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">
          {u("currentHint")}
        </p>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Field
            label={u("stockSearch")}
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Field label={u("stockFilter")}>
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              {["all", "attention", "empty", "low", "normal"].map((key) => (
                <option key={key} value={key}>
                  {key === "all" || key === "attention"
                    ? u(key)
                    : t("reports." + key)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p role="status" className="mb-3 text-sm">
          {u("itemsCount", { count: filtered.length })}
        </p>
        <Table
          headers={[
            { key: "name", label: t("product") },
            { key: "stock", label: u("stockBalance") },
            { key: "minStock", label: t("reports.minStock") },
            { key: "status", label: u("state") },
          ]}
          sort={sort}
          onSort={order}
          empty={!rows.length}
        >
          {rows.map((p) => (
            <tr key={p.id}>
              <Cell>
                <b>{p.name}</b>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  {p.sku}
                </p>
              </Cell>
              <Cell>
                {p.stock} {p.unit}
              </Cell>
              <Cell>{p.minStock || 0}</Cell>
              <Cell>
                <span
                  className={
                    stockStatus(p) === "empty"
                      ? "text-red-700 dark:text-red-400"
                      : stockStatus(p) === "low"
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-brand"
                  }
                >
                  {t("reports." + stockStatus(p))}
                </span>
              </Cell>
            </tr>
          ))}
        </Table>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            secondary
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            {t("upgrade.previous")}
          </Button>
          <span>
            {current} / {pages}
          </span>
          <Button
            secondary
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            {t("upgrade.next")}
          </Button>
        </div>
          </>
        )}
      </Card>
    </div>
  );
}
