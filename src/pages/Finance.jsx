import { CommercialAnalytics } from "../components/CommercialAnalytics";
import { localDateKey } from "../domain/saleDateFilter";
import { FinanceInsights } from "../components/FinanceInsights";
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
/** Caixa inicial: lançamentos manuais, baixa e projeção determinística por vencimento. */
export function Finance({ data: d, member, run, busy }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  if (!can(member, "finance.manage")) return <Card>{t("denied")}</Card>;
  const entries = d.entries.filter((e) => e.due.startsWith(month));
  const paid = entries.filter((e) => e.status === "paid");
  const net = paid.reduce(
    (s, e) => s + (e.kind === "income" ? e.amount : -e.amount),
    0,
  );
  const projection = forecast(
    entries.filter((e) => e.status === "planned"),
    net,
  );
  return (
    <div className="space-y-6">
      <Card title={t("finance.new")}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const el = e.currentTarget,
              f = form(e);
            if (await run("entry", { ...f, amount: cents(f.amount) }))
              el.reset();
          }}
          className="grid gap-4 sm:grid-cols-3"
        >
          <Field name="description" label={t("description")} required />
          <Field
            name="amount"
            label={t("total")}
            type="number"
            min="0.01"
            step="0.01"
            required
          />
          <Field name="due" label={t("finance.due")} type="date" required />
          <Field label={t("finance.kind")}>
            <select name="kind">
              <option value="expense">{t("finance.expense")}</option>
              <option value="income">{t("finance.income")}</option>
            </select>
          </Field>
          <Field label={t("finance.category")}>
            <select name="category">
              <option value="fixed">{t("finance.fixed")}</option>
              <option value="variable">{t("finance.variable")}</option>
            </select>
          </Field>
          <Field label={t("statusLabel")}>
            <select name="status">
              <option value="planned">{t("status.planned")}</option>
              <option value="paid">{t("status.paid")}</option>
            </select>
          </Field>
          <Button disabled={busy}>{t("save")}</Button>
        </form>
      </Card>
      <Card title={t("finance.summary")}>
        <div className="flex flex-wrap items-center gap-6">
          <input
            aria-label={t("upgrade.reportMonth")}
            className="max-w-48"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <p>
            {t("finance.realized")}: <b>{money(net, d.settings.currency)}</b>
          </p>
          <p>
            {t("finance.projected")}:{" "}
            <b>
              {money(projection.at(-1)?.balance ?? net, d.settings.currency)}
            </b>
          </p>
        </div>
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
          {t("finance.hint")}
        </p>
      </Card>
      <CommercialAnalytics data={d} month={month} />
      <FinanceInsights data={d} month={month} />
      <Card title={t("finance.entries")}>
        <Table
          headers={[
            t("description"),
            t("finance.due"),
            t("total"),
            t("statusLabel"),
            t("actions"),
          ]}
          empty={!entries.length}
        >
          {entries.map((e) => (
            <tr key={e.id}>
              <Cell>{e.description}</Cell>
              <Cell>{e.due}</Cell>
              <Cell>
                {e.kind === "expense" ? "-" : "+"}
                {money(e.amount, d.settings.currency)}
              </Cell>
              <Cell>{t("status." + e.status)}</Cell>
              <Cell>
                {e.category === "receivable" && (
                  <span>{t("saleFlow.receiveInCustomer")}</span>
                )}
                {e.status === "planned" && e.category !== "receivable" && (
                  <Button
                    secondary
                    disabled={busy}
                    onClick={() => run("settle", { id: e.id })}
                  >
                    {t("finance.settle")}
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
