import { SaleDetail } from "./SaleDetail";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS, customerSummary } from "../domain/customerAccount";
import { money } from "./shared";
/** Extrato do cliente com recebimentos e ajustes justificados, restritos ao financeiro. */
export function CustomerAccount({
  data,
  customerId,
  member,
  run,
  busy,
  onNewSale,
}) {
  const { t } = useTranslation(),
    f = (k) => t("saleFlow." + k),
    a = customerSummary(data, customerId),
    m = (n) => money(n, data.settings.currency);
  const [selectedSale, setSelectedSale] = useState("");
  const [operation, setOperation] = useState("payment"),
    [requestId, setRequest] = useState(() => crypto.randomUUID());
  async function submit(e) {
    e.preventDefault();
    const el = e.currentTarget,
      values = Object.fromEntries(new FormData(el)),
      amount = cents(values.amount);
    const payload =
      operation === "payment"
        ? { payments: [{ method: values.method, amount }] }
        : {
            amount: operation === "credit" ? amount : -amount,
            description: values.description,
          };
    if (
      await run(
        operation === "payment" ? "customerPayment" : "customerAdjustment",
        { ...payload, customerId, requestId },
      )
    ) {
      el.reset();
      setRequest(crypto.randomUUID());
    }
  }
  return (
    <div className="space-y-6">
      <Card
        title={
          f("statement") +
          " • " +
          (data.customers.find((c) => c.id === customerId)?.name || "")
        }
      >
        {can(member, "sales.create") && (
          <div className="mb-5">
            <Button onClick={() => onNewSale(customerId)}>
              {f("newSale")}
            </Button>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            ["spent", a.spent],
            ["received", a.received],
            ["debt", a.debt],
            ["availableCredit", a.credit],
          ].map(([label, n]) => (
            <p key={label}>
              {f(label)}
              <br />
              <b>{m(n)}</b>
            </p>
          ))}
        </div>
        {can(member, "finance.manage") && (
          <form onSubmit={submit} className="my-6 grid gap-4 sm:grid-cols-3">
            <Field label={f("operation")}>
              <select
                value={operation}
                onChange={(e) => {
                  setOperation(e.target.value);
                  setRequest(crypto.randomUUID());
                }}
              >
                <option value="payment">{f("receive")}</option>
                <option value="credit">{f("adjustCredit")}</option>
                <option value="debt">{f("adjustDebt")}</option>
              </select>
            </Field>
            <Field
              name="amount"
              label={f("paymentAmount")}
              type="number"
              min="0.01"
              step="0.01"
              required
            />
            {operation === "payment" ? (
              <Field label={t("sales.payment")}>
                <select name="method">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {f(m)}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field name="description" label={f("reason")} required />
            )}
            <p className="text-sm sm:col-span-3">
              {f(operation === "payment" ? "receiveHint" : "adjustHint")}
            </p>
            <Button disabled={busy}>{t("save")}</Button>
          </form>
        )}
        <h3 className="my-4 font-semibold">{f("accountHistory")}</h3>
        <Table
          headers={[t("date"), t("description"), f("change"), f("balance")]}
          empty={!a.statement.length}
        >
          {[...a.statement].reverse().map((e) => (
            <tr key={e.id}>
              <Cell>
                {new Date(e.date).toLocaleString(
                  data.settings.locale || "pt-BR",
                )}
              </Cell>
              <Cell>
                {e.saleId ? (
                  <button
                    className="text-brand underline"
                    onClick={() => setSelectedSale(e.saleId)}
                  >
                    {e.description}
                  </button>
                ) : (
                  e.description
                )}
                {e.payments?.map((p, n) => (
                  <p key={n}>
                    {f(p.method)} • {m(p.amount)}
                  </p>
                ))}
              </Cell>
              <Cell>{m(e.amount)}</Cell>
              <Cell>{m(e.balance)}</Cell>
            </tr>
          ))}
        </Table>
        <h3 className="my-4 font-semibold">{f("purchases")}</h3>
        <Table
          headers={[
            t("date"),
            t("product"),
            t("total"),
            f("due"),
            t("actions"),
          ]}
          empty={!a.sales.length}
        >
          {a.sales.map((s) => (
            <tr key={s.id}>
              <Cell>{s.date.slice(0, 10)}</Cell>
              <Cell>{s.product}</Cell>
              <Cell>{m(s.total)}</Cell>
              <Cell>{m(s.outstanding || 0)}</Cell>
              <Cell>
                <Button secondary onClick={() => setSelectedSale(s.id)}>
                  {f("viewSale")}
                </Button>
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
      {selectedSale && (
        <SaleDetail
          key={selectedSale}
          data={data}
          saleId={selectedSale}
          member={member}
          run={run}
          busy={busy}
          onClose={() => setSelectedSale("")}
          onNewSale={onNewSale}
        />
      )}
    </div>
  );
}
