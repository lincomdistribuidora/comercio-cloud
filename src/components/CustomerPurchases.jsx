import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Table, Cell, Empty } from "./ui";
import { customerPeriods, purchaseValues } from "../domain/customerPeriods";
import { money } from "../pages/shared";
import { formatDateTime } from "../domain/dateTime";

/** Sinal e texto mantêm o significado acessível mesmo sem distinguir as cores. */
export function SignedValue({ value, format }) {
  return (
    <span
      className={
        value < 0
          ? "font-semibold text-red-700 dark:text-red-400"
          : value > 0
            ? "font-semibold text-emerald-700 dark:text-emerald-400"
            : "text-slate-500 dark:text-slate-300"
      }
    >
      {value > 0 ? "+" : ""}
      {format(value)}
    </span>
  );
}

/** Histórico compacto por ano/mês; somente o período mais recente inicia aberto. */
export function CustomerPurchases({ sales, settings, onOpen }) {
  const { t } = useTranslation(),
    h = (k) => t("customerPeriods." + k);
  const periods = customerPeriods(sales, purchaseValues);
  const [expanded, setExpanded] = useState(null);
  const locale = settings.locale || "pt-BR",
    m = (n) => money(n, settings.currency, locale);
  const isOpen = (key, initial) => expanded?.[key] ?? initial;
  function toggle(key, initial) {
    setExpanded((old) => ({ ...old, [key]: !isOpen(key, initial) }));
  }
  function totals(values) {
    return (
      <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-normal">
        <span>
          {h("spent")}: <b>{m(values.spent)}</b>
        </span>
        <span>
          {h("received")}: <b>{m(values.received)}</b>
        </span>
        <span>
          {h("difference")}:{" "}
          <SignedValue value={values.difference} format={m} />
        </span>
      </span>
    );
  }
  if (!sales.length) return <Empty />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-300">{h("hint")}</p>
      <details className="text-sm text-slate-500 dark:text-slate-300">
        <summary className="cursor-pointer">{h("meaning")}</summary>
        <p className="mt-2">{h("explanation")}</p>
      </details>
      <div className="flex flex-wrap gap-3">
        <Button
          secondary
          onClick={() =>
            setExpanded(
              Object.fromEntries(
                periods.flatMap((y) => [
                  [String(y.year), true],
                  ...y.months.map((mo) => [y.year + "-" + mo.month, true]),
                ]),
              ),
            )
          }
        >
          {h("expand")}
        </Button>
        <Button
          secondary
          onClick={() =>
            setExpanded(
              Object.fromEntries(
                periods.flatMap((y) => [
                  [String(y.year), false],
                  ...y.months.map((mo) => [y.year + "-" + mo.month, false]),
                ]),
              ),
            )
          }
        >
          {h("collapse")}
        </Button>
      </div>
      {periods.map((y, yi) => (
        <section
          key={y.year}
          className="rounded-xl border border-slate-200 dark:border-slate-700"
        >
          <button
            className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left font-semibold"
            aria-expanded={isOpen(String(y.year), yi === 0)}
            aria-controls={"year-" + y.year}
            onClick={() => toggle(String(y.year), yi === 0)}
          >
            <span>
              {isOpen(String(y.year), yi === 0) ? "▾" : "▸"} {y.year}
            </span>
            {totals(y.totals)}
          </button>
          <div
            id={"year-" + y.year}
            hidden={!isOpen(String(y.year), yi === 0)}
            className="space-y-3 px-3 pb-3"
          >
            {y.months.map((mo, mi) => {
              const key = y.year + "-" + mo.month,
                open = isOpen(key, yi === 0 && mi === 0);
              return (
                <section
                  key={key}
                  className="rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <button
                    className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left font-semibold"
                    aria-expanded={open}
                    aria-controls={"month-" + key}
                    onClick={() => toggle(key, yi === 0 && mi === 0)}
                  >
                    <span>
                      {open ? "▾" : "▸"}{" "}
                      {new Intl.DateTimeFormat(locale, {
                        month: "long",
                      }).format(new Date(y.year, mo.month, 1))}
                    </span>
                    {totals(mo.totals)}
                  </button>
                  <div id={"month-" + key} hidden={!open}>
                    <div className="hidden sm:block">
                      <Table
                        headers={[
                          t("date"),
                          t("product"),
                          h("spent"),
                          h("received"),
                          h("difference"),
                          t("actions"),
                        ]}
                      >
                        {mo.rows.map((sale) => (
                          <tr key={sale.id}>
                            <Cell>
                              {formatDateTime(sale.date)}
                            </Cell>
                            <Cell>
                              <div className="max-w-xs whitespace-normal">
                                {sale.items?.length ? (
                                  <div className="space-y-1">
                                    {sale.items.map((item, index) => (
                                      <p key={index}>
                                        {item.product} ({m(item.unitPrice)} × {item.quantity} = {m(item.total)})
                                      </p>
                                    ))}
                                  </div>
                                ) : (
                                  sale.product
                                )}
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                                  {sale.tableAllocation
                                    ? t("tables.allocatedShare")
                                    : sale.historical
                                      ? h("historical")
                                      : h("purchase")}
                                </p>
                              </div>
                            </Cell>
                            <Cell>{m(sale.total)}</Cell>
                            <Cell>{m(purchaseValues(sale).received)}</Cell>
                            <Cell>
                              <SignedValue
                                value={purchaseValues(sale).difference}
                                format={m}
                              />
                            </Cell>
                            <Cell>
                              <Button secondary onClick={() => onOpen(sale.id)}>
                                {t("salesUX.open")}
                              </Button>
                            </Cell>
                          </tr>
                        ))}
                      </Table>
                    </div>
                    <div className="divide-y divide-slate-200 dark:divide-slate-700 sm:hidden">
                      {mo.rows.map((sale) => (
                        <article key={sale.id} className="space-y-3 p-3">
                          <p className="text-sm">
                            {new Date(sale.date).toLocaleString(locale)}
                          </p>
                          <div className="space-y-1 break-words font-medium">
                            {sale.items?.length ? (
                              sale.items.map((item, index) => (
                                <p key={index}>
                                  {item.product} ({m(item.unitPrice)} × {item.quantity} = {m(item.total)})
                                </p>
                              ))
                            ) : (
                              <p>{sale.product}</p>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-300">
                            {sale.tableAllocation
                              ? t("tables.allocatedShare")
                              : sale.historical
                                ? h("historical")
                                : h("purchase")}
                          </p>
                          <div className="space-y-1 text-sm">
                            <p>
                              {h("spent")}: <b>{m(sale.total)}</b>
                            </p>
                            <p>
                              {h("received")}:{" "}
                              <b>{m(purchaseValues(sale).received)}</b>
                            </p>
                            <p>
                              {h("difference")}:{" "}
                              <SignedValue
                                value={purchaseValues(sale).difference}
                                format={m}
                              />
                            </p>
                          </div>
                          <Button secondary onClick={() => onOpen(sale.id)}>
                            {t("salesUX.open")}
                          </Button>
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
