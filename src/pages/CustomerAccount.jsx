import { usePanelBack } from "../application/usePanelBack";
import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS, customerSummary } from "../domain/customerAccount";
import { money } from "./shared";
import { SaleDetail } from "./SaleDetail";
/** Conta do cliente: consulta por abas; recebimentos e ajustes em etapas separadas. */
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
    u = (k) => t("salesUX." + k),
    a = customerSummary(data, customerId),
    m = (n) => money(n, data.settings.currency);
  const [selected, setSelected] = useState(""),
    [tab, setTab] = useState("purchases"),
    [action, setAction] = useState(null),
    [staged, setStaged] = useState(null),
    [requestId, setRequest] = useState(() => crypto.randomUUID()),
    submitting = useRef(false);
  const name = data.customers.find((c) => c.id === customerId)?.name || "";
  function choose(next) {
    setAction(next);
    setStaged(null);
  }
  function stage(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)),
      amount = cents(v.amount);
    setStaged(
      action === "payment"
        ? { payments: [{ method: v.method, amount }] }
        : {
            amount: action === "credit" ? amount : -amount,
            description: v.description,
          },
    );
  }
  async function confirm(e) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    try {
      if (
        await run(
          action === "payment" ? "customerPayment" : "customerAdjustment",
          { ...staged, customerId, requestId },
        )
      ) {
        choose(null);
        setRequest(crypto.randomUUID());
      }
    } finally {
      submitting.current = false;
    }
  }
  usePanelBack(
    () => {
      if (staged) setStaged(null);
      else if (action) choose(null);
      else setSelected("");
    },
    !!(selected || action),
    30,
  );
  if (selected)
    return (
      <SaleDetail
        key={selected}
        data={data}
        saleId={selected}
        member={member}
        run={run}
        busy={busy}
        onClose={() => setSelected("")}
        onNewSale={onNewSale}
      />
    );
  if (action)
    return (
      <Card
        title={
          (action === "payment" ? f("receive") : u("adjustAccount")) +
          " • " +
          name
        }
      >
        <Button secondary disabled={busy} onClick={() => choose(null)}>
          {u("backAccount")}
        </Button>
        {!staged ? (
          <form onSubmit={stage} className="mt-5 grid gap-4 sm:grid-cols-2">
            {action !== "payment" && (
              <Field label={f("operation")}>
                <select value={action} onChange={(e) => choose(e.target.value)}>
                  <option value="credit">{f("adjustCredit")}</option>
                  <option value="debt">{f("adjustDebt")}</option>
                </select>
              </Field>
            )}
            <Field
              name="amount"
              label={f("paymentAmount")}
              type="number"
              min="0.01"
              step="0.01"
              required
            />
            {action === "payment" ? (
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
            <p className="text-sm sm:col-span-2">
              {f(action === "payment" ? "receiveHint" : "adjustHint")}
            </p>
            <Button>{u("nextReview")}</Button>
          </form>
        ) : (
          <form onSubmit={confirm} className="mt-5 space-y-5">
            <h3 className="font-semibold">{u("reviewOperation")}</h3>
            <p className="text-2xl font-semibold">
              {m(staged.payments?.[0].amount ?? staged.amount)}
            </p>
            <p>
              {staged.payments
                ? f(staged.payments[0].method)
                : staged.description}
            </p>
            <p>
              {u("balanceAfter")}:{" "}
              <b>
                {m(a.balance + (staged.payments?.[0].amount ?? staged.amount))}
              </b>
            </p>
            <div className="flex gap-3">
              <Button
                type="button"
                secondary
                disabled={busy}
                onClick={() => setStaged(null)}
              >
                {u("previous")}
              </Button>
              <Button disabled={busy}>{u("confirmOperation")}</Button>
            </div>
          </form>
        )}
      </Card>
    );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{name}</h2>
        <div className="flex flex-wrap gap-3">
          {can(member, "finance.manage") && (
            <Button onClick={() => choose("payment")}>
              {u("receivePayment")}
            </Button>
          )}
          {can(member, "sales.create") &&
            !data.customers.find((c) => c.id === customerId)?.archived && (
              <Button secondary onClick={() => onNewSale(customerId)}>
                {f("newSale")}
              </Button>
            )}
        </div>
      </div>
      <Card>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {[
            ["spent", a.spent],
            ["received", a.received],
            ["debt", a.debt],
            ["availableCredit", a.credit],
          ].map(([label, n]) => (
            <p
              key={label}
              className="text-sm text-slate-500 dark:text-slate-300"
            >
              {f(label)}
              <br />
              <b className="mt-1 inline-block text-lg text-ink">{m(n)}</b>
            </p>
          ))}
        </div>
      </Card>
      <Card>
        <div
          className="mb-5 flex flex-wrap gap-3"
          role="group"
          aria-label={u("customerViews")}
        >
          <Button
            secondary={tab !== "purchases"}
            aria-pressed={tab === "purchases"}
            onClick={() => setTab("purchases")}
          >
            {f("purchases")}
          </Button>
          <Button
            secondary={tab !== "history"}
            aria-pressed={tab === "history"}
            onClick={() => setTab("history")}
          >
            {f("accountHistory")}
          </Button>
        </div>
        {tab === "purchases" ? (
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
                <Cell>
                  {new Date(s.date).toLocaleDateString(
                    data.settings.locale || "pt-BR",
                  )}
                </Cell>
                <Cell>{s.product}</Cell>
                <Cell>{m(s.total)}</Cell>
                <Cell>{s.historical ? "—" : m(s.outstanding || 0)}</Cell>
                <Cell>
                  <Button
                    secondary
                    onClick={() => {
                      setSelected(s.id);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    {u("open")}
                  </Button>
                </Cell>
              </tr>
            ))}
          </Table>
        ) : (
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
                      onClick={() => {
                        setSelected(e.saleId);
                        window.scrollTo({ top: 0 });
                      }}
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
        )}
      </Card>
      {can(member, "finance.manage") && (
        <details className="text-sm text-slate-500 dark:text-slate-300">
          <summary className="cursor-pointer">{u("accountOptions")}</summary>
          <p className="my-3">{f("adjustHint")}</p>
          <Button secondary onClick={() => choose("credit")}>
            {u("adjustAccount")}
          </Button>
        </details>
      )}
    </div>
  );
}
