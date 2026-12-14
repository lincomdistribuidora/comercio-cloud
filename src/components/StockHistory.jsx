import { useState } from "react";
import { useTranslation } from "react-i18next";
import { movementGroups, sortTableRows } from "../domain/tableTools";
import { Card, Table, Cell, Empty, Button } from "./ui";
/** Ano, mês e dia começam recolhidos. Tabelas são montadas somente quando o dia é aberto. */
export function StockHistory({ movements, locale = "pt-BR" }) {
  const { t } = useTranslation(),
    u = (key, values) => t("stockUX." + key, values),
    groups = movementGroups(movements);
  const [open, setOpen] = useState({}),
    [sort, setSort] = useState({ key: "date", direction: "desc" });
  function toggle(key) {
    setOpen((old) => ({ ...old, [key]: !old[key] }));
  }
  function header(key, text, count) {
    return (
      <button
        type="button"
        className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left font-semibold"
        aria-expanded={!!open[key]}
        aria-controls={"movement-" + key}
        onClick={() => toggle(key)}
      >
        <span>
          {open[key] ? "▾" : "▸"} {text}
        </span>
        <span className="text-xs font-normal">
          {u("movementsCount", { count })}
        </span>
      </button>
    );
  }
  return (
    <Card title={t("stockPage.history")} collapsible>
      <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">
        {u("movementHint")}
      </p>
      {!!movements.length && (
        <Button secondary onClick={() => setOpen({})}>
          {t("customerPeriods.collapse")}
        </Button>
      )}
      {!groups.length && <Empty />}
      <div className="mt-4 space-y-3">
        {groups.map((year) => {
          const y = String(year.year);
          return (
            <section
              key={y}
              className="rounded-xl border border-slate-200 dark:border-slate-700"
            >
              {header(y, y, year.count)}
              {open[y] && (
                <div id={"movement-" + y} className="space-y-3 px-3 pb-3">
                  {year.months.map((month) => {
                    const m = y + "-" + month.month;
                    return (
                      <section
                        key={m}
                        className="rounded-lg border border-slate-200 dark:border-slate-700"
                      >
                        {header(
                          m,
                          new Intl.DateTimeFormat(locale, {
                            month: "long",
                          }).format(new Date(year.year, month.month, 1)),
                          month.count,
                        )}
                        {open[m] && (
                          <div
                            id={"movement-" + m}
                            className="space-y-2 px-3 pb-3"
                          >
                            {month.days.map((day) => {
                              const d = m + "-" + day.day;
                              return (
                                <section
                                  key={d}
                                  className="rounded-lg border border-slate-200 dark:border-slate-700"
                                >
                                  {header(
                                    d,
                                    new Date(
                                      year.year,
                                      month.month,
                                      day.day,
                                    ).toLocaleDateString(locale),
                                    day.rows.length,
                                  )}
                                  {open[d] && (
                                    <div id={"movement-" + d}>
                                      <Table
                                        headers={[
                                          { key: "date", label: t("date") },
                                          {
                                            key: "product",
                                            label: t("product"),
                                          },
                                          {
                                            key: "delta",
                                            label: u("variation"),
                                          },
                                          { key: "reason", label: t("reason") },
                                        ]}
                                        sort={sort}
                                        onSort={(key) =>
                                          setSort({
                                            key,
                                            direction:
                                              sort.key === key &&
                                              sort.direction === "asc"
                                                ? "desc"
                                                : "asc",
                                          })
                                        }
                                      >
                                        {sortTableRows(
                                          day.rows,
                                          sort.key,
                                          sort.direction,
                                          locale,
                                        ).map((movement) => (
                                          <tr key={movement.id}>
                                            <Cell>
                                              {new Date(
                                                movement.date,
                                              ).toLocaleTimeString(locale)}
                                            </Cell>
                                            <Cell>{movement.product}</Cell>
                                            <Cell>
                                              <span
                                                className={
                                                  movement.delta > 0
                                                    ? "text-brand"
                                                    : "text-red-700 dark:text-red-400"
                                                }
                                              >
                                                {movement.delta > 0 ? "+" : ""}
                                                {movement.delta}
                                              </span>
                                            </Cell>
                                            <Cell>{movement.reason}</Cell>
                                          </tr>
                                        ))}
                                      </Table>
                                    </div>
                                  )}
                                </section>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </Card>
  );
}
