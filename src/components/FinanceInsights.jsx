import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Table, Cell } from "./ui";
import { PLANS } from "../domain/plans";
import { financeSummary, cashSeries } from "../domain/financeInsights";
import { money } from "../pages/shared";
/** Resumo gratuito acessível e série de caixa interativa dos planos pagos, sem dependência gráfica extra. */
export function FinanceInsights({ data, month }) {
  const { t } = useTranslation(),
    f = (k) => t("insights." + k),
    [annual, setAnnual] = useState(false),
    [metric, setMetric] = useState("balance"),
    [showTable, setShowTable] = useState(false),
    m = (n) => money(n, data.settings.currency);
  const plan = PLANS[data.subscription?.plan] || PLANS.free,
    advanced = plan.advancedCharts,
    period = advanced && annual ? month.slice(0, 4) : month,
    entries = data.entries.filter((e) => e.due?.startsWith(period)),
    s = financeSummary(entries),
    max = Math.max(s.income, s.expense, 1),
    series = cashSeries(data.entries, period, advanced && annual),
    values = series.map((p) => p[metric]),
    min = Math.min(0, ...values),
    high = Math.max(1, ...values),
    y = (n) => 130 - ((n - min) / (high - min)) * 110,
    points = series
      .map(
        (p, i) =>
          `${35 + (i / (series.length - 1 || 1)) * 630},${y(p[metric])}`,
      )
      .join(" ");
  return (
    <Card title={f("title")}>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {[
          ["income", s.income],
          ["expense", s.expense],
          ["receivable", s.receivable],
          ["payable", s.payable],
        ].map(([key, value]) => (
          <p key={key} className="text-sm text-slate-500 dark:text-slate-300">
            {f(key)}
            <br />
            <b className="mt-1 inline-block text-lg text-ink">{m(value)}</b>
          </p>
        ))}
      </div>
      <div className="my-6 space-y-4">
        {[
          ["income", s.income, "bg-emerald-600"],
          ["expense", s.expense, "bg-amber-600"],
        ].map(([key, value, color]) => (
          <div key={key}>
            <p className="mb-1 flex justify-between gap-3 text-sm">
              <span>{f(key)}</span>
              <b>{m(value)}</b>
            </p>
            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={"h-3 rounded-full " + color}
                style={{ width: (value / max) * 100 + "%" }}
              />
            </div>
          </div>
        ))}
      </div>
      {advanced ? (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <Field label={f("period")}>
              <select
                value={annual ? "year" : "month"}
                onChange={(e) => setAnnual(e.target.value === "year")}
              >
                <option value="month">{f("daily")}</option>
                <option value="year">{f("monthly")}</option>
              </select>
            </Field>
            <Field label={f("metric")}>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
              >
                {["balance", "income", "expense"].map((k) => (
                  <option key={k} value={k}>
                    {f(k)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <p className="mb-2 text-sm">
            {period} • {f(metric)}
          </p>
          <svg
            viewBox="0 0 700 165"
            role="img"
            aria-label={f("chartLabel")}
            className="w-full text-brand"
          >
            <title>{f("chartLabel")}</title>
            <line
              x1="35"
              x2="665"
              y1={y(0)}
              y2={y(0)}
              stroke="currentColor"
              opacity=".3"
            />
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              points={points}
            />
            {series.map((point, i) => (
              <circle
                key={point.label}
                cx={35 + (i / (series.length - 1 || 1)) * 630}
                cy={y(point[metric])}
                r="4"
                fill="currentColor"
              >
                <title>
                  {point.label}: {m(point[metric])}
                </title>
              </circle>
            ))}
            <text x="35" y="160" fill="currentColor" fontSize="12">
              1
            </text>
            <text x="650" y="160" fill="currentColor" fontSize="12">
              {series.length}
            </text>
          </svg>
          <button
            className="mt-3 text-sm text-brand underline"
            onClick={() => setShowTable(!showTable)}
          >
            {f(showTable ? "hideData" : "showData")}
          </button>
          {showTable && (
            <Table
              headers={[
                f(annual ? "month" : "day"),
                f("income"),
                f("expense"),
                f("balance"),
              ]}
            >
              {series.map((p) => (
                <tr key={p.label}>
                  <Cell>{p.label}</Cell>
                  <Cell>{m(p.income)}</Cell>
                  <Cell>{m(p.expense)}</Cell>
                  <Cell>{m(p.balance)}</Cell>
                </tr>
              ))}
            </Table>
          )}
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
            {f("realizedHint")}
          </p>
        </>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-300">
          {f("freeHint")}
        </p>
      )}
    </Card>
  );
}
