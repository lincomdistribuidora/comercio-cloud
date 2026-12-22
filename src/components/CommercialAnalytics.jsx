import { PaymentBreakdown } from "./PaymentBreakdown";
import { useTranslation } from "react-i18next";
import { commercialAnalytics } from "../domain/commercialAnalytics";
import { Card, Table, Cell } from "./ui";
import { money } from "../pages/shared";
/** Vendas por competência da empresa selecionada, incluindo histórico sem duplicar o caixa. */
export function CommercialAnalytics({ data, month, report }) {
  const { t } = useTranslation();
  const safeData = {
    ...(data || {}),
    settings: data?.settings || {},
    sales: Array.isArray(data?.sales) ? data.sales : [],
    entries: Array.isArray(data?.entries) ? data.entries : [],
  };
  const u = (k) => t("upgrade." + k);
  const a = report || commercialAnalytics(safeData, month);
  const m = (n) => money(n, safeData.settings.currency || "BRL");
  return (
    <Card title={u("commercialReport")}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {[
          ["salesTotal", m(a.total)],
          ["salesCount", a.count],
          ["averageTicket", m(a.average)],
          ["historicalSales", m(a.historical)],
          ["fixedCosts", m(a.fixed)],
          ["variableCosts", m(a.variable)],
        ].map(([label, value]) => (
          <p key={label} className="text-sm">
            {u(label)}
            <br />
            <b className="text-lg">{value}</b>
          </p>
        ))}
      </div>
      <p className="my-4 text-sm text-slate-500 dark:text-slate-300">
        {u("commercialHint")}
      </p>
      {report && <div className="my-5"><PaymentBreakdown methods={report.methods} paidMethods={report.paidMethods} costMethods={report.costMethods}
        unpaid={report.unpaid} settings={safeData.settings}/></div>}
      <Table
        headers={[t("date"), u("salesCount"), u("salesTotal")]}
        empty={!a.days.length}
      >
        {a.days.map((d) => (
          <tr key={d.day}>
            <Cell>{d.day.split("-").reverse().join("/")}</Cell>
            <Cell>{d.count}</Cell>
            <Cell>{m(d.total)}</Cell>
          </tr>
        ))}
      </Table>
    </Card>
  );
}
