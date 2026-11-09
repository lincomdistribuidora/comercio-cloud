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
export function Finance({ data: d, member, run, busy }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("fixed");
  const [supplierId, setSupplierId] = useState("");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierPhone, setNewSupplierPhone] = useState("");
  if (!can(member, "finance.manage")) return <Card>{t("denied")}</Card>;
  const suppliers = (d.suppliers || []).filter((supplier) => !supplier.archived);
  const entries = d.entries.filter((e) => e.due.startsWith(month));
  const paid = entries.filter((e) => e.status === "paid");
  const net = paid.reduce((s, e) => s + (e.kind === "income" ? e.amount : -e.amount), 0);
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
      setNewSupplierName("");
      setNewSupplierPhone("");
    }
  }

  return (
    <div className="space-y-6">
      <Card title={t("finance.new")}>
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
        <div className="mt-6 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="mb-3">
            <h3 className="font-semibold">{t("finance.manageSuppliers")}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{t("finance.supplierHint")}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <Field label={t("finance.supplierName")} value={newSupplierName} onChange={(e) => setNewSupplierName(e.target.value)} placeholder={t("finance.supplierNamePlaceholder")} />
            <Field label={t("finance.supplierPhone")} value={newSupplierPhone} onChange={(e) => setNewSupplierPhone(e.target.value)} placeholder="(00) 00000-0000" />
            <div className="flex items-end">
              <Button type="button" secondary disabled={busy || !newSupplierName.trim()} onClick={createSupplier}>{t("finance.addSupplier")}</Button>
            </div>
          </div>
        </div>
      </Card>
      <Card title={t("finance.summary")}>
        <div className="flex flex-wrap items-center gap-6">
          <input aria-label={t("upgrade.reportMonth")} className="max-w-48" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          <p>{t("finance.realized")}: <b>{money(net, d.settings.currency)}</b></p>
          <p>{t("finance.projected")}: <b>{money(projection.at(-1)?.balance ?? net, d.settings.currency)}</b></p>
        </div>
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">{t("finance.hint")}</p>
      </Card>
      <CommercialAnalytics data={d} month={month} />
      <FinanceInsights data={d} month={month} />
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
