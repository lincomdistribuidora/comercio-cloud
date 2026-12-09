import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePanelBack } from "../application/usePanelBack";
import { Autocomplete } from "../components/Autocomplete";
import { ProductPicker } from "../components/ProductPicker";
import { Button, Card, Field, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS } from "../domain/customerAccount";
import { money, Packaging } from "./shared";
import { formatDateTime } from "../domain/dateTime";
/** Uma tarefa por tela: mesas abertas são persistidas na loja, independentes do rascunho da aba. */
export function Tables({
  data,
  member,
  run,
  busy,
  tenantId,
  onClose,
  onOpenSale,
}) {
  const { t } = useTranslation(),
    f = (key) => t("tables." + key),
    m = (n) => money(n, data.settings.currency);
  const [selected, setSelected] = useState(""),
    [status, setStatus] = useState("open"),
    [action, setAction] = useState(null),
    [staged, setStaged] = useState(null),
    [requestId, setRequest] = useState(() => crypto.randomUUID()),
    [createdRequest, setCreatedRequest] = useState(""),
    [productId, setProduct] = useState(""),
    [pack, setPack] = useState("unit"),
    [customerId, setCustomer] = useState(""),
    [debts, setDebts] = useState([]),
    [enabled, setEnabled] = useState(!!data.settings.tablesEnabled),
    [error, setError] = useState("");
  const table = data.tables?.find((item) => item.id === selected),
    rows = (data.tables || []).filter(
      (item) => status === "all" || item.status === status,
    ),
    paid = table?.payments.reduce((n, payment) => n + payment.amount, 0) || 0,
    remaining = (table?.total || 0) - paid;
  const canOperate = can(member, "sales.create"),
    canClose =
      canOperate &&
      (data.settings.salePolicy !== "approval" || can(member, "sales.approve"));
  useEffect(() => {
    const created = data.tables?.find((item) => item.requestId === createdRequest);
    if (!created) return;
    const timer = window.setTimeout(() => {
      setSelected(created.id);
      setCreatedRequest("");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [createdRequest, data.tables]);
  function choose(next) {
    setAction(next);
    setStaged(null);
    setError("");
    setProduct("");
    setCustomer("");
    setDebts([]);
    setRequest(crypto.randomUUID());
  }
  function back() {
    if (staged) setStaged(null);
    else if (action) choose(null);
    else if (selected) setSelected("");
    else onClose();
  }
  usePanelBack(back, true, 25);
  async function confirm(e) {
    e.preventDefault();
    if (!table) return;
    if (
      await run(staged.command, {
        ...staged.payload,
        tableId: table.id,
        version: staged.version,
        requestId,
      })
    )
      choose(null);
  }
  function stage(command, payload) {
    setError("");
    setStaged({ command, payload, version: table.version });
  }
  const customerOptions = data.customers
    .filter((c) => !c.archived)
    .map((c) => ({
      value: c.id,
      label: c.name,
      searchText: [c.email, c.phone].join(" "),
    }));
  if (!table)
    return (
      <div className="space-y-5">
        <Button secondary onClick={onClose}>
          {f("backSales")}
        </Button>
        {can(member, "tables.configure") && (
          <Card title={f("configure")}>
            <p className="mb-3 text-sm">{f("settingHint")}</p>
            <label className="flex items-center gap-2">
              <input
                className="w-auto"
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              {f("enabled")}
            </label>
            <Button
              disabled={busy}
              onClick={() => run("tableSettings", { enabled })}
            >
              {t("save")}
            </Button>
          </Card>
        )}
        {data.settings.tablesEnabled && canOperate && (
          <Card title={f("openTable")}>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const rid = crypto.randomUUID();
                if (
                  await run("tableOpen", {
                    nickname: new FormData(e.currentTarget).get("nickname"),
                    requestId: rid,
                  })
                )
                  setCreatedRequest(rid);
              }}
            >
              <Field
                name="nickname"
                label={f("nickname")}
                required
                minLength={2}
                maxLength={80}
              />
              <Button disabled={busy}>{f("openTable")}</Button>
            </form>
          </Card>
        )}
        {!data.settings.tablesEnabled && (
          <p className="text-sm">{f("disabledHint")}</p>
        )}
        <Card title={f("title")}>
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">
            {f("listHint")}
          </p>
          <Field label={t("statusLabel")}>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["open", "closed", "cancelled", "all"].map((s) => (
                <option key={s} value={s}>
                  {f(s)}
                </option>
              ))}
            </select>
          </Field>
          <Table
            headers={[
              f("nickname"),
              t("date"),
              t("total"),
              f("received"),
              f("remaining"),
              t("actions"),
            ]}
            empty={!rows.length}
          >
            {rows.map((item) => {
              const received = item.payments.reduce((n, p) => n + p.amount, 0);
              return (
                <tr key={item.id}>
                  <Cell>{item.nickname}</Cell>
                  <Cell>
                    {formatDateTime(item.date)}
                  </Cell>
                  <Cell>{m(item.total)}</Cell>
                  <Cell>{m(received)}</Cell>
                  <Cell>{m(item.total - received)}</Cell>
                  <Cell>
                    <Button
                      secondary
                      onClick={() => {
                        setSelected(item.id);
                        choose(null);
                      }}
                    >
                      {f("viewTable")}
                    </Button>
                  </Cell>
                </tr>
              );
            })}
          </Table>
        </Card>
      </div>
    );
  if (staged)
    return (
      <Card title={f("review") + " • " + table.nickname}>
        <form onSubmit={confirm} className="space-y-4">
          {staged.command === "tableAdd" && (
            <p>
              {
                data.products.find((p) => p.id === staged.payload.productId)
                  ?.name
              }{" "}
              • {staged.payload.quantity} ×{" "}
              {staged.payload.pack === "package"
                ? data.products.find((p) => p.id === staged.payload.productId)
                    ?.packSize
                : 1}{" "}
              • {f("stockWarning")}
            </p>
          )}
          {staged.command === "tablePay" && (
            <p>
              {staged.payload.payerName} •{" "}
              {t("saleFlow." + staged.payload.payments[0].method)} •{" "}
              <b>{m(staged.payload.payments[0].amount)}</b>
            </p>
          )}
          {staged.command === "tableClose" && (
            <>
              <p>
                {t("total")}: {m(table.total)} • {f("received")}: {m(paid)} •{" "}
                {f("remaining")}: {m(remaining)}
              </p>
              {staged.payload.debts.map((debt) => (
                <p key={debt.customerId}>
                  {data.customers.find((c) => c.id === debt.customerId)?.name}:{" "}
                  <b>{m(debt.amount)}</b>
                </p>
              ))}
              <p className="text-sm">{f("closeHint")}</p>
            </>
          )}
          {staged.command === "tableCancel" && <p>{f("cancelEmpty")}</p>}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="w-auto" required />
            {f("checked")}
          </label>
          <Button type="button" secondary onClick={() => setStaged(null)}>
            {t("header.back")}
          </Button>
          <Button disabled={busy || table.version !== staged.version}>
            {f("confirm")}
          </Button>
          {table.version !== staged.version && (
            <p role="alert">{f("changed")}</p>
          )}
        </form>
      </Card>
    );
  if (action)
    return (
      <Card title={f(action) + " • " + table.nickname}>
        <Button secondary onClick={() => choose(null)}>
          {f("backTable")}
        </Button>
        {error && (
          <p role="alert" className="mt-3 text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        {action === "add" && (
          <form
            className="mt-4 grid gap-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              stage("tableAdd", {
                productId,
                quantity: Number(values.get("quantity")),
                pack,
              });
            }}
          >
            <ProductPicker
              data={data}
              tenantId={tenantId}
              value={productId}
              onChange={setProduct}
            />
            <Packaging
              t={t}
              pack={pack}
              setPack={setPack}
              p={data.products.find((p) => p.id === productId)}
            />
            <Field
              name="quantity"
              label={t("quantity")}
              type="number"
              min="1"
              step="1"
              defaultValue="1"
              required
            />
            <Button disabled={busy || !productId}>{f("review")}</Button>
          </form>
        )}
        {action === "pay" && (
          <form
            className="mt-4 grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              stage("tablePay", {
                payerName: values.get("payerName"),
                customerId,
                payments: [
                  {
                    method: values.get("method"),
                    amount: cents(values.get("amount")),
                  },
                ],
              });
            }}
          >
            <p className="sm:col-span-2">
              {f("remaining")}: <b>{m(remaining)}</b>
            </p>
            <Field
              name="payerName"
              label={f("payer")}
              required
              maxLength={120}
            />
            <Field label={f("payerCustomer")}>
              <Autocomplete
                value={customerId}
                onChange={setCustomer}
                options={customerOptions}
              />
            </Field>
            <Field label={t("sales.payment")}>
              <select name="method">
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {t("saleFlow." + method)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              name="amount"
              label={t("saleFlow.paymentAmount")}
              type="number"
              min="0.01"
              max={remaining / 100}
              step="0.01"
              required
            />
            <Button disabled={busy || remaining <= 0}>{f("review")}</Button>
          </form>
        )}
        {action === "close" && (
          <div className="mt-4 space-y-4">
            <p>
              {f("remaining")}: <b>{m(remaining)}</b>
            </p>
            <p className="text-sm">{f("debtHint")}</p>
            {remaining > debts.reduce((n, d) => n + d.amount, 0) && (
              <form
                className="grid gap-4 sm:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amount = cents(
                    new FormData(e.currentTarget).get("amount"),
                  );
                  if (debts.some((d) => d.customerId === customerId)) {
                    setError(f("duplicateDebtor"));
                    return;
                  }
                  setDebts([...debts, { customerId, amount }]);
                  setCustomer("");
                  setError("");
                }}
              >
                <Field label={f("debtor")}>
                  <Autocomplete
                    required
                    value={customerId}
                    onChange={setCustomer}
                    options={customerOptions}
                  />
                </Field>
                <Field
                  name="amount"
                  label={f("debtAmount")}
                  type="number"
                  min="0.01"
                  max={
                    (remaining - debts.reduce((n, d) => n + d.amount, 0)) / 100
                  }
                  step="0.01"
                  required
                />
                <Button disabled={busy}>{f("addDebtor")}</Button>
              </form>
            )}
            {debts.map((debt) => (
              <div
                className="flex flex-wrap items-center gap-3"
                key={debt.customerId}
              >
                <p>
                  {data.customers.find((c) => c.id === debt.customerId)?.name} •{" "}
                  {m(debt.amount)}
                </p>
                <Button
                  secondary
                  onClick={() =>
                    setDebts(
                      debts.filter((d) => d.customerId !== debt.customerId),
                    )
                  }
                >
                  {t("remove")}
                </Button>
              </div>
            ))}
            <p>
              {f("unassigned")}:{" "}
              {m(remaining - debts.reduce((n, d) => n + d.amount, 0))}
            </p>
            <Button
              disabled={
                busy || debts.reduce((n, d) => n + d.amount, 0) !== remaining
              }
              onClick={() => stage("tableClose", { debts })}
            >
              {f("reviewClose")}
            </Button>
          </div>
        )}
      </Card>
    );
  return (
    <div className="space-y-5">
      <Button secondary onClick={() => setSelected("")}>
        {f("backTables")}
      </Button>
      <Card title={table.nickname}>
        <p>
          {f(table.status)} •{" "}
          {formatDateTime(table.date)}
        </p>
        <div className="my-4 flex flex-wrap gap-6">
          <p>
            {t("total")}: <b>{m(table.total)}</b>
          </p>
          <p>
            {f("received")}: <b>{m(paid)}</b>
          </p>
          <p>
            {f(table.status === "closed" ? "remainingAtClose" : "remaining")}:{" "}
            <b>{m(remaining)}</b>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {table.status === "open" && canOperate && (
            <>
              <Button disabled={busy} onClick={() => choose("add")}>
                {f("add")}
              </Button>
              <Button
                secondary
                disabled={busy || remaining <= 0}
                onClick={() => choose("pay")}
              >
                {f("pay")}
              </Button>
              {table.items.length ? (
                <Button
                  secondary
                  disabled={busy || !canClose}
                  onClick={() => choose("close")}
                >
                  {f("close")}
                </Button>
              ) : (
                <Button secondary onClick={() => stage("tableCancel", {})}>
                  {f("cancelEmpty")}
                </Button>
              )}
              {!canClose && <p className="text-sm">{f("approvalHint")}</p>}
            </>
          )}
          {table.saleId && (
            <Button secondary onClick={() => onOpenSale(table.saleId)}>
              {t("salesUX.open")}
            </Button>
          )}
        </div>
      </Card>
      <Card title={f("served")}>
        <Table
          headers={[t("date"), t("product"), t("quantity"), t("total")]}
          empty={!table.items.length}
        >
          {table.items.map((item) => (
            <tr key={item.id}>
              <Cell>
                {formatDateTime(item.date)}
              </Cell>
              <Cell>{item.product}</Cell>
              <Cell>{item.quantity}</Cell>
              <Cell>{m(item.total)}</Cell>
            </tr>
          ))}
        </Table>
      </Card>
      <Card title={f("payments")}>
        <Table
          headers={[f("payer"), t("date"), t("sales.payment"), t("total")]}
          empty={!table.payments.length}
        >
          {table.payments.map((payment) => (
            <tr key={payment.id}>
              <Cell>{payment.payerName}</Cell>
              <Cell>
                {formatDateTime(payment.date)}
              </Cell>
              <Cell>{t("saleFlow." + payment.method)}</Cell>
              <Cell>{m(payment.amount)}</Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
