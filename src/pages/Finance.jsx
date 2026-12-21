import { CashRegister } from "../components/CashRegister";
import { CommercialAnalytics } from "../components/CommercialAnalytics";
import { localDateKey } from "../domain/saleDateFilter";
import { FinanceInsights } from "../components/FinanceInsights";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can, cents, forecast } from "../domain/policy";
import { money, form } from "./shared";

const EXPENSE_PRESETS = [
  { label: "Aluguel", description: "Aluguel", category: "fixed" },
  { label: "Energia elétrica", description: "Conta de energia elétrica", category: "variable" },
  { label: "Água e esgoto", description: "Conta de água e esgoto", category: "variable" },
  { label: "Internet", description: "Internet", category: "fixed" },
  { label: "Telefone", description: "Telefone", category: "fixed" },
  { label: "Contabilidade", description: "Serviços contábeis", category: "fixed" },
  { label: "Software e sistemas", description: "Assinaturas de software e sistemas", category: "fixed" },
  { label: "Limpeza", description: "Materiais e serviços de limpeza", category: "variable" },
  { label: "Manutenção", description: "Manutenção e reparos", category: "variable" },
  { label: "Frete", description: "Fretes e entregas", category: "variable" },
  { label: "Mercadorias", description: "Compra de mercadorias", category: "variable" },
  { label: "Impostos e taxas", description: "Impostos e taxas", category: "variable" },
  { label: "Marketing", description: "Publicidade e marketing", category: "variable" },
  { label: "Material de escritório", description: "Material de escritório", category: "variable" },
];

/** Financeiro com atalhos de despesas, vínculo a fornecedores e projeção por vencimento. */
export function Finance({ data: d, member, run, busy, tenantId }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const [periodMode, setPeriodMode] = useState("month");
  const [year, setYear] = useState(localDateKey().slice(0, 4));
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("fixed");
  const [supplierId, setSupplierId] = useState("");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierPhone, setNewSupplierPhone] = useState("");
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  if (!can(member, "finance.manage")) return <Card>{t("denied")}</Card>;
  const suppliers = (d.suppliers || []).filter((supplier) => !supplier.archived);
  const entries = d.entries.filter((e) => e.due.startsWith(periodMode === "year" ? year : month));
  const paid = entries.filter((e) => e.status === "paid");
  const net = paid.reduce((s, e) => s + (e.kind === "income" ? e.amount : -e.amount), 0);
  const paidIncome = paid.filter((e) => e.kind === "income").reduce((s, e) => s + e.amount, 0);
  const fixedCosts = paid.filter((e) => e.kind === "expense" && e.category === "fixed").reduce((s, e) => s + e.amount, 0);
  const variableCosts = paid.filter((e) => e.kind === "expense" && e.category === "variable").reduce((s, e) => s + e.amount, 0);
  const projection = forecast(entries.filter((e) => e.status === "planned"), net);

  async function saveEntry(e) {
    e.preventDefault();
    const el = e.currentTarget;
    const values = form(e);
    const saved = await run("entry", {
      ...values,
      description: description.trim() || values.description,
      category,
      supplierId,
      amount: cents(values.amount),
    });
    if (saved) {
      el.reset();
      setDescription("");
      setCategory("fixed");
      setSupplierId("");
    }
  }
  async function createSupplier() {
    const name = newSupplierName.trim();
    if (!name) return;
    const saved = await run("financeSupplier", { name, phone: newSupplierPhone.trim() });
    if (saved) {
      if (saved.supplierId) setSupplierId(saved.supplierId);
      setNewSupplierName("");
      setNewSupplierPhone("");
      setShowSupplierModal(false);
    }
  }

  return (
    <div className="space-y-6">
      <CashRegister key={tenantId} tenantId={tenantId} currency={d.settings.currency} settings={d.settings} member={member} run={run} busy={busy} />
      <Card title={t("finance.new")} collapsible description="Abra para registrar uma receita ou despesa.">
        <div className="mb-5 space-y-2">
          <h3 className="text-sm font-semibold">{t("finance.expensePresets")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-300">{t("finance.expensePresetHint")}</p>
          <div className="flex flex-wrap gap-2">
            {EXPENSE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={busy}
                onClick={() => { setDescription(preset.description); setCategory(preset.category); }}
                className={`rounded-full border px-3 py-2 text-xs font-medium transition ${description === preset.description ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "border-slate-200 bg-surface hover:border-emerald-500 dark:border-slate-700"}`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={saveEntry} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field name="description" label={t("description")} value={description} onChange={(e) => setDescription(e.target.value)} required />
          <Field name="amount" label={t("total")} type="number" min="0.01" step="0.01" required />
          <Field name="due" label={t("finance.due")} type="date" defaultValue={localDateKey()} required />
          <Field label={t("finance.kind")}>
            <select name="kind" defaultValue="expense">
              <option value="expense">{t("finance.expense")}</option>
              <option value="income">{t("finance.income")}</option>
            </select>
          </Field>
          <Field label={t("finance.category")}>
            <select name="category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="fixed">{t("finance.fixed")}</option>
              <option value="variable">{t("finance.variable")}</option>
            </select>
          </Field>
          <Field label={t("finance.supplier")}>
            <select name="supplierId" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">{t("finance.noSupplier")}</option>
              {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
            </select>
          </Field>
          <Field label={t("statusLabel")}>
            <select name="status" defaultValue="planned">
              <option value="planned">{t("status.planned")}</option>
              <option value="paid">{t("status.paid")}</option>
            </select>
          </Field>
          <div className="flex items-end"><Button disabled={busy}>{t("save")}</Button></div>
        </form>
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="font-semibold">{t("finance.manageSuppliers")}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              {suppliers.length ? t("finance.supplierHint") : t("finance.firstSupplierHint")}
            </p>
          </div>
          {suppliers.length === 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowSupplierModal(true)}
              className="shrink-0 rounded-xl border border-dashed border-emerald-600 px-4 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              {t("finance.firstSupplier")}
            </button>
          ) : (
            <Button type="button" secondary disabled={busy} onClick={() => setShowSupplierModal(true)}>
              {t("finance.newSupplier")}
            </Button>
          )}
        </div>
      </Card>
      {showSupplierModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setShowSupplierModal(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="finance-supplier-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-surface p-6 shadow-2xl dark:border-slate-700"
          >
            <div className="mb-5">
              <h2 id="finance-supplier-modal-title" className="text-lg font-semibold">{t("finance.supplierModalTitle")}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">{t("finance.supplierModalHint")}</p>
            </div>
            <form onSubmit={(event) => { event.preventDefault(); createSupplier(); }} className="space-y-4">
              <Field
                label={t("finance.supplierName")}
                value={newSupplierName}
                onChange={(event) => setNewSupplierName(event.target.value)}
                placeholder={t("finance.supplierNamePlaceholder")}
                required
                autoFocus
              />
              <Field
                label={t("finance.supplierPhone")}
                value={newSupplierPhone}
                onChange={(event) => setNewSupplierPhone(event.target.value)}
                placeholder="(00) 00000-0000"
              />
              <div className="flex flex-col-reverse justify-end gap-2 pt-2 sm:flex-row">
                <Button type="button" secondary disabled={busy} onClick={() => setShowSupplierModal(false)}>
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={busy || newSupplierName.trim().length < 2}>
                  {t("finance.addSupplier")}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
      <Card title={t("finance.summary")}>
        <div className="flex flex-wrap items-center gap-6">
          <label className="text-sm">Período
            <select className="ml-2 w-auto" value={periodMode} onChange={(e) => setPeriodMode(e.target.value)}>
              <option value="month">Mensal</option><option value="year">Anual</option>
            </select>
          </label>
          {periodMode === "month"
            ? <input aria-label={t("upgrade.reportMonth")} className="max-w-48" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            : <input aria-label="Ano do relatório" className="max-w-32" type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(e.target.value)} />}
          <p>Receitas pagas: <b>{money(paidIncome, d.settings.currency)}</b></p>
          <p>Custos fixos pagos: <b>{money(fixedCosts, d.settings.currency)}</b></p>
          <p>Custos variáveis pagos: <b>{money(variableCosts, d.settings.currency)}</b></p>
          <p>Lucro líquido realizado: <b>{money(net, d.settings.currency)}</b></p>
          {periodMode === "month" && <p>{t("finance.projected")}: <b>{money(projection.at(-1)?.balance ?? net, d.settings.currency)}</b></p>}
        </div>
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">{t("finance.hint")}</p>
      </Card>
      {periodMode === "month" && <>
        <CommercialAnalytics data={d} month={month} />
        <FinanceInsights data={d} month={month} />
      </>}
      <Card title={t("finance.entries")}>
        <Table headers={[t("description"), t("finance.supplier"), t("finance.category"), t("finance.due"), t("total"), t("statusLabel"), t("actions")]} empty={!entries.length}>
          {entries.map((e) => (
            <tr key={e.id}>
              <Cell>{e.description}</Cell>
              <Cell>{e.supplierName || suppliers.find((supplier) => supplier.id === e.supplierId)?.name || "—"}</Cell>
              <Cell>{e.category === "fixed" ? t("finance.fixed") : e.category === "variable" ? t("finance.variable") : "—"}</Cell>
              <Cell>{e.due}</Cell>
              <Cell>{e.kind === "expense" ? "−" : "+"}{money(e.amount, d.settings.currency)}</Cell>
              <Cell>{t("status." + e.status)}</Cell>
              <Cell>
                {e.category === "receivable" && <span>{t("saleFlow.receiveInCustomer")}</span>}
                {e.status === "planned" && e.category !== "receivable" && <Button secondary disabled={busy} onClick={() => run("settle", { id: e.id })}>{t("finance.settle")}</Button>}
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
