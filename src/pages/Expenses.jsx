import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ReceiptText, Plus, Wallet } from "lucide-react";
import { Button, Card, Field, Table, Cell } from "../components/ui";
import { useFinancialReport } from "../components/useFinancialReport";
import { isFirebase } from "../infrastructure/firebase";
import { localDateKey } from "../domain/saleDateFilter";
import { can, cents } from "../domain/policy";
import { paymentChoices } from "../../functions/src/domain/paymentPrices.js";
import { money, form } from "./shared";

const presets = [
  ["Aluguel","fixed"], ["Energia elétrica","variable"], ["Água e esgoto","variable"],
  ["Internet","fixed"], ["Telefone","fixed"], ["Contabilidade","fixed"], ["Frete","variable"],
  ["Mercadorias","variable"], ["Impostos e taxas","variable"], ["Manutenção","variable"]
];
export function Expenses({ data, member, tenantId, run, busy }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(localDateKey().slice(0,7)), [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0), [description, setDescription] = useState("");
  const [category, setCategory] = useState("fixed"), [status, setStatus] = useState("planned");
  const methods = paymentChoices([], data.settings);
  const [method, setMethod] = useState(methods[0]?.id || "");
  const [settling, setSettling] = useState("");
  const [supplierName, setSupplierName] = useState(""), [supplierPhone, setSupplierPhone] = useState("");
  const report = useFinancialReport(tenantId, month, page, revision);
  const suppliers = (data.suppliers || []).filter(s => !s.archived);
  const fallback = (data.entries || []).filter(e => e.kind === "expense" && e.due?.startsWith(month));
  const rows = isFirebase ? report.data?.expenses || [] : fallback;
  const pages = isFirebase ? report.data?.pages || 1 : 1;
  const format = n => money(n, data.settings.currency);
  if (!can(member, "finance.manage")) return <Card>{t("denied")}</Card>;
  async function save(e) {
    e.preventDefault();
    const values = form(e);
    const ok = await run("entry", { ...values, description, category, status, kind:"expense",
      amount:cents(values.amount), ...(status === "paid" ? { method } : {}) });
    if (ok) { e.target.reset(); setDescription(""); setCategory("fixed"); setStatus("planned"); setRevision(n => n+1); }
  }
  async function settle(id) {
    const ok = await run("settle", { id, method });
    if (ok) { setSettling(""); setRevision(n => n+1); }
  }
  return <div className="space-y-5">
    <Card title="Nova despesa" icon={Plus} collapsible description="Registre um gasto fixo ou variável.">
      <div className="mb-4 flex flex-wrap gap-2">{presets.map(([name, type]) =>
        <button key={name} type="button" className="rounded-full border border-current/20 px-3 py-1.5 text-sm hover:bg-current/5"
          onClick={() => { setDescription(name); setCategory(type); }}>{name}</button>)}</div>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Descrição" value={description} onChange={e => setDescription(e.target.value)} required/>
        <Field name="amount" label="Valor" type="number" min="0.01" step="0.01" required/>
        <Field name="due" label="Vencimento" type="date" defaultValue={localDateKey()} required/>
        <Field label="Categoria"><select value={category} onChange={e => setCategory(e.target.value)}>
          <option value="fixed">Fixa</option><option value="variable">Variável</option></select></Field>
        <Field name="supplierId" label="Fornecedor"><select name="supplierId" defaultValue="">
          <option value="">Sem fornecedor</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Situação"><select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="planned">A pagar</option><option value="paid">Paga</option></select></Field>
        {status === "paid" && <Field label="Forma de pagamento"><select value={method} onChange={e => setMethod(e.target.value)}>
          {methods.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>}
        <div className="flex items-end"><Button disabled={busy || (status === "paid" && !method)}><ReceiptText size={17}/> Registrar despesa</Button></div>
      </form>
    </Card>
    <Card title="Fornecedor" collapsible description="Cadastre um fornecedor para associar às despesas.">
      <form className="grid gap-3 sm:grid-cols-3" onSubmit={async e => {
        e.preventDefault();
        const ok = await run("financeSupplier", { name:supplierName, phone:supplierPhone });
        if (ok) { setSupplierName(""); setSupplierPhone(""); }
      }}>
        <Field label="Nome" required value={supplierName} onChange={e => setSupplierName(e.target.value)}/>
        <Field label="Telefone" value={supplierPhone} onChange={e => setSupplierPhone(e.target.value)}/>
        <div className="flex items-end"><Button disabled={busy || supplierName.trim().length < 2}>Cadastrar fornecedor</Button></div>
      </form>
    </Card>
    <Card title="Acompanhar despesas" icon={ReceiptText}>
      <div className="mb-4 max-w-xs"><Field label="Mês"><input type="month" value={month} onChange={e => { setMonth(e.target.value); setPage(1); }}/></Field></div>
      {report.error && <p role="alert">{report.error}</p>}
      {report.loading && <p>Consultando despesas…</p>}
      <Table headers={["Descrição","Vencimento","Valor","Situação","Ações"]} empty={!rows.length}>
        {rows.map(e => <tr key={e.id}><Cell>{e.description}</Cell><Cell>{e.due}</Cell><Cell>{format(e.amount)}</Cell>
          <Cell>{t("status." + e.status)}</Cell><Cell>{e.status === "planned" && <Button type="button" secondary disabled={busy}
            onClick={() => setSettling(settling === e.id ? "" : e.id)}>Registrar pagamento</Button>}
            {settling === e.id && <div className="mt-2 space-y-2"><Field label="Forma"><select value={method} onChange={v => setMethod(v.target.value)}>
              {methods.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
              <Button type="button" disabled={busy || !method} onClick={() => settle(e.id)}><Wallet size={16}/> Confirmar pagamento</Button></div>}
          </Cell></tr>)}
      </Table>
      {pages > 1 && <div className="mt-3 flex items-center gap-3"><Button secondary disabled={page <= 1} onClick={() => setPage(p => p-1)}>Anterior</Button>
        <span>{page} / {pages}</span><Button secondary disabled={page >= pages} onClick={() => setPage(p => p+1)}>Próxima</Button></div>}
    </Card>
  </div>;
}
