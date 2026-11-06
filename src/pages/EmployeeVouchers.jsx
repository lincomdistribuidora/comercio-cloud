import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell, Empty } from "../components/ui";
import { cents } from "../domain/policy";
import { money, form } from "./shared";
import { formatDateTime } from "../domain/dateTime";

/** Extrato de vales do funcionário; o backend valida limite, identidade e saldo. */
export function EmployeeVouchers({ data: d, member, run, busy }) {
  const { t } = useTranslation();
  const isOwner = member.role === "owner";
  const employees = d.employees || [];
  const [targetUid, setTargetUid] = useState(isOwner ? "" : member.uid);
  const [kind, setKind] = useState("voucher");
  const target = isOwner
    ? employees.find((e) => e.uid === targetUid)
    : member;
  const ledger = (d.employeeLedger || [])
    .filter((entry) => entry.employeeUid === (isOwner ? target?.uid : member.uid))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const balance = ledger.reduce(
    (sum, entry) => sum + (entry.kind === "voucher" ? entry.amount : -entry.amount),
    0,
  );
  const limit = target?.voucherLimit || 0;
  const available = Math.max(0, limit - balance);
  const frequency = target?.settlementFrequency || "monthly";

  if (!isOwner && !member.voucherEnabled) return <Card>{t("denied")}</Card>;

  async function submit(e) {
    e.preventDefault();
    const element = e.currentTarget;
    const values = form(e);
    const amount = cents(values.amount);
    if (amount <= 0) return;
    const action = kind === "payment" ? "employeeVoucherPayment" : "employeeVoucher";
    const ok = await run(action, {
      employeeUid: isOwner ? targetUid : member.uid,
      description: values.description,
      amount,
      requestId: crypto.randomUUID(),
    });
    if (ok) element.reset();
  }

  return (
    <div className="space-y-6">
      {isOwner && (
        <Card title={t("employeeVouchers.teamBalances")}>
          {!employees.length ? (
            <Empty>{t("employeeVouchers.noEmployees")}</Empty>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {employees.map((employee) => {
                const entries = (d.employeeLedger || []).filter(
                  (entry) => entry.employeeUid === employee.uid,
                );
                const amount = entries.reduce(
                  (sum, entry) => sum + (entry.kind === "voucher" ? entry.amount : -entry.amount),
                  0,
                );
                return (
                  <button
                    type="button"
                    key={employee.uid}
                    onClick={() => setTargetUid(employee.uid)}
                    className={`rounded-xl border p-4 text-left ${targetUid === employee.uid ? "border-brand bg-emerald-50 dark:bg-emerald-950" : "border-slate-200 dark:border-slate-700"}`}
                  >
                    <b>{employee.name}</b>{employee.active === false && <span className="ml-2 text-xs text-slate-500">({t("employeeVouchers.inactive")})</span>}
                    <p className="mt-2 text-sm">{t("employeeVouchers.balance")}: {money(amount, d.settings.currency)}</p>
                    <p className="text-xs text-slate-500">{t("employeeVouchers.limit")}: {money(employee.voucherLimit || 0, d.settings.currency)}</p>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <Card title={t("employeeVouchers.title")}>
        {isOwner && (
          <Field label={t("employeeVouchers.employee")}>
            <select value={targetUid} onChange={(e) => setTargetUid(e.target.value)}>
              <option value="">{t("employeeVouchers.selectEmployee")}</option>
              {employees.map((employee) => (
                <option key={employee.uid} value={employee.uid}>{employee.name}</option>
              ))}
            </select>
          </Field>
        )}
        {target && (
          <>
            <div className="my-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-mist p-4">
                <p className="text-xs text-slate-500">{t("employeeVouchers.limit")}</p>
                <b>{money(limit, d.settings.currency)}</b>
              </div>
              <div className="rounded-xl bg-mist p-4">
                <p className="text-xs text-slate-500">{t("employeeVouchers.balance")}</p>
                <b>{money(balance, d.settings.currency)}</b>
              </div>
              <div className="rounded-xl bg-mist p-4">
                <p className="text-xs text-slate-500">{t("employeeVouchers.available")}</p>
                <b>{money(available, d.settings.currency)}</b>
              </div>
            </div>
            <p className="mb-4 text-sm text-slate-500">
              {t("employeeVouchers.frequency")}: {t("employeeVouchers.frequencies." + frequency)}
            </p>
            {isOwner && (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
                <Field label={t("employeeVouchers.operation")}>
                  <select value={kind} onChange={(e) => setKind(e.target.value)}>
                    <option value="voucher" disabled={!target.voucherEnabled || target.active === false}>{t("employeeVouchers.newVoucher")}</option>
                    <option value="payment">{t("employeeVouchers.registerPayment")}</option>
                  </select>
                </Field>
                <Field name="description" label={t("employeeVouchers.description")} required maxLength={160} />
                <Field name="amount" label={t("employeeVouchers.amount")} type="number" min="0.01" step="0.01" required />
                <Button disabled={busy || (kind === "voucher" && !target.voucherEnabled) || (kind === "payment" && balance <= 0)}>{t("employeeVouchers.save")}</Button>
              </form>
            )}
            {!isOwner && member.voucherEnabled && (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <Field name="description" label={t("employeeVouchers.description")} required maxLength={160} />
                <Field name="amount" label={t("employeeVouchers.amount")} type="number" min="0.01" step="0.01" required />
                <Button disabled={busy || available <= 0}>{t("employeeVouchers.requestVoucher")}</Button>
              </form>
            )}
            {!target.voucherEnabled && isOwner && (
              <p className="text-sm text-slate-500">{t("employeeVouchers.disabled")}</p>
            )}
            {!isOwner && !member.voucherEnabled && (
              <p className="text-sm text-slate-500">{t("employeeVouchers.disabled")}</p>
            )}
          </>
        )}
      </Card>

      <Card title={t("employeeVouchers.history")}>
        {!target ? (
          <Empty>{t("employeeVouchers.selectEmployee")}</Empty>
        ) : (
          <Table headers={[t("employeeVouchers.date"), t("employeeVouchers.operation"), t("employeeVouchers.description"), t("employeeVouchers.amount"), t("employeeVouchers.actor")]} empty={!ledger.length}>
            {ledger.map((entry) => (
              <tr key={entry.id}>
                <Cell>{formatDateTime(entry.date)}</Cell>
                <Cell>{t("employeeVouchers.kinds." + entry.kind)}</Cell>
                <Cell>{entry.description}</Cell>
                <Cell>
                  <span className={entry.kind === "voucher" ? "text-red-600" : "text-emerald-600"}>
                    {entry.kind === "voucher" ? "+" : "−"}{money(entry.amount, d.settings.currency)}
                  </span>
                </Cell>
                <Cell>{entry.actorName || (entry.actorUid === member.uid ? member.name : t("employeeVouchers.owner"))}</Cell>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
