import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CommercialAnalytics } from "../components/CommercialAnalytics";
import { FinanceInsights } from "../components/FinanceInsights";
import { useFinancialReport } from "../components/useFinancialReport";
import { isFirebase } from "../infrastructure/firebase";
import { localDateKey } from "../domain/saleDateFilter";
import { can, cents } from "../domain/policy";
import { financeSummary } from "../domain/financeInsights";
import { paymentChoices } from "../../functions/src/domain/paymentPrices.js";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { money, form } from "./shared";

export function Finance({ data: d, member, tenantId, run, busy }) {
  const { t } = useTranslation();
  const today = localDateKey();
  const [month, setMonth] = useState(today.slice(0,7)), [year, setYear] = useState(today.slice(0,4));
  const [annual, setAnnual] = useState(false), [revision, setRevision] = useState(0);
  const [settling, setSettling] = useState("");
  const methods = paymentChoices([], d.settings);
  const [method, setMethod] = useState(methods[0]?.id || "");
  const period = annual ? year : month;
  const report = useFinancialReport(tenantId, period, null, revision + (d.revision || 0));
  const entries = isFirebase ? report.data?.entries || [] : (d.entries || []).filter(e => e.due?.startsWith(period));
  const summary = financeSummary(entries);
  const format = n => money(n, d.settings.currency);
  if (!can(member, "finance.manage")) return <Card>{t("denied")}</Card>;
  async function income(e) {
    e.preventDefault();
    const values = form(e), target = e.currentTarget;
    const ok = await run("entry", { ...values, kind:"income", category:"variable", amount:cents(values.amount),
      ...(values.status === "paid" ? { method } : {}) });
    if (ok) { target.reset(); setRevision(n => n+1); }
  }
  async function settle(id) {
    const ok = await run("settle", { id, method });
    if (ok) { setSettling(""); setRevision(n => n+1); }
  }
  return <div className="space-y-6">
    <Card title="Nova receita" collapsible description="Registre uma entrada financeira. Para gastos, use a página Despesas.">
      <form onSubmit={income} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field name="description" label="Descrição" required/>
        <Field name="amount" label="Valor" type="number" min="0.01" step="0.01" required/>
        <Field name="due" label="Vencimento" type="date" defaultValue={today} required/>
        <Field label="Situação"><select name="status" defaultValue="planned"><option value="planned">A receber</option><option value="paid">Recebida</option></select></Field>
        <Field label="Forma de pagamento"><select value={method} onChange={e => setMethod(e.target.value)}>
          {methods.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
        <div className="flex items-end"><Button disabled={busy || !method}>Registrar receita</Button></div>
      </form>
    </Card>
    <Card title="Relatório financeiro">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Período"><select value={annual ? "year" : "month"} onChange={e => setAnnual(e.target.value === "year")}>
          <option value="month">Mensal</option><option value="year">Anual</option></select></Field>
        {annual ? <Field label="Ano" type="number" min="2000" max="2100" value={year} onChange={e => setYear(e.target.value)}/>
          : <Field label="Mês" type="month" value={month} onChange={e => setMonth(e.target.value)}/>}
      </div>
      {report.error && <p role="alert">{report.error}</p>}
      {report.loading ? <p className="mt-4">Consultando relatório…</p> : !report.error && <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Entradas pagas",summary.income],["Saídas pagas",summary.expense],["Saldo realizado",summary.income-summary.expense],
          ["A pagar",summary.payable]].map(([label,value]) => <div key={label} className="rounded-xl border border-current/15 p-3">
            <p className="text-sm">{label}</p><b className="text-xl">{format(value)}</b></div>)}
      </div>}
    </Card>
    {(!isFirebase || report.data) && <>
      <CommercialAnalytics data={{ ...d, entries }} month={period} report={report.data}/>
      {!annual && <FinanceInsights data={{ ...d, entries }} month={month}/>}
    </>}
    <Card title="Lançamentos do período" collapsible>
      <Table headers={["Descrição","Vencimento","Valor","Situação","Ações"]} empty={!entries.length}>
        {entries.map(e => <tr key={e.id}><Cell>{e.description}</Cell><Cell>{e.due}</Cell>
          <Cell>{e.kind === "expense" ? "−" : "+"}{format(e.amount)}</Cell><Cell>{t("status." + e.status)}</Cell>
          <Cell>{e.status === "planned" && e.category !== "receivable" && <Button secondary disabled={busy} onClick={() => setSettling(settling === e.id ? "" : e.id)}>Baixar</Button>}
            {settling === e.id && <div className="space-y-2"><Field label="Forma"><select value={method} onChange={v => setMethod(v.target.value)}>
              {methods.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
              <Button disabled={busy || !method} onClick={() => settle(e.id)}>Confirmar baixa</Button></div>}
          </Cell></tr>)}
      </Table>
    </Card>
  </div>;
}
