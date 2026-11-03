import { Autocomplete } from "../components/Autocomplete";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS } from "../domain/customerAccount";
import { money, Packaging, Badge } from "./shared";
/** Consulta e alteração são modos exclusivos; toda gravação exige conferência explícita. */
export function SaleDetail({
  data,
  saleId,
  member,
  run,
  busy,
  onClose,
  onNewSale,
}) {
  const { t } = useTranslation(),
    u = (k) => t("salesUX." + k),
    f = (k) => t("saleFlow." + k),
    m = (n) => money(n, data.settings.currency),
    focusRef = useRef(null);
  const [action, setAction] = useState(null),
    [staged, setStaged] = useState(null),
    [productId, setProduct] = useState(""),
    [pack, setPack] = useState("unit"),
    [requestId, setRequest] = useState(() => crypto.randomUUID()),
    [saved, setSaved] = useState(false),
    submitting = useRef(false);
  useEffect(() => {
    focusRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [saleId, action, staged]);
  const sale = data.sales.find((s) => s.id === saleId),
    p = data.products.find((p) => p.id === productId);
  usePanelBack(
    () => {
      if (staged) {
        if (action === "approve") choose(null);
        else setStaged(null);
      } else if (action) choose(null);
      else onClose();
    },
    true,
    40,
  );
  if (!sale)
    return (
      <Card>
        {f("saleMissing")}
        <Button secondary onClick={onClose}>
          {t("close")}
        </Button>
      </Card>
    );
  const receipts = (sale.tableId ? [] : data.customerLedger || []).filter(
      (e) => e.kind === "payment" && e.saleId === sale.id,
    ),
    canAppend =
      !sale.tableId &&
      can(member, "sales.create") &&
      (data.settings.salePolicy !== "approval" || can(member, "sales.approve"));
  function choose(next) {
    setSaved(false);
    setAction(next);
    setStaged(null);
    setProduct("");
    setPack("unit");
  }
  function stage(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    setStaged(
      action === "appendSale"
        ? { productId, pack, quantity: Number(v.quantity) }
        : {
            customerId: sale.customerId,
            payments: [{ method: v.method, amount: cents(v.amount) }],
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
          action,
          action === "approve"
            ? { id: sale.id }
            : { ...staged, saleId: sale.id, requestId },
        )
      ) {
        setStaged(null);
        setAction(null);
        setSaved(true);
        setRequest(crypto.randomUUID());
      }
    } finally {
      submitting.current = false;
    }
  }
  const overview = !action;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div ref={focusRef} tabIndex={-1} className="outline-none">
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {u("purchaseNumber")} {sale.id.slice(0, 8)}
          </p>
          <h2 className="mt-1 text-xl font-semibold">
            {overview ? f("saleDetails") : u("action_" + action)}
          </h2>
          <p className="mt-2 text-sm">
            {data.customers.find((c) => c.id === sale.customerId)?.name ||
              sale.customerName ||
              t("sales.walkIn")}{" "}
            •{" "}
            {new Date(sale.date).toLocaleString(
              data.settings.locale || "pt-BR",
            )}
          </p>
        </div>
        <Button
          secondary
          disabled={busy}
          onClick={overview ? onClose : () => choose(null)}
        >
          {u(overview ? "backList" : "backDetail")}
        </Button>
      </div>
      {saved && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {u("operationSaved")}
        </p>
      )}
      {sale.tableId && (
        <Card title={t("tables.closedTitle")}>
          <p className="mb-3">
            {sale.tableNickname} • {t("tables.closedHint")}
          </p>
          {sale.allocations?.map((a) => (
            <p key={a.customerId}>
              {data.customers.find((c) => c.id === a.customerId)?.name}:{" "}
              {t("tables.assigned")}: {m(a.amount)} • {t("saleFlow.due")}:{" "}
              {m(a.outstanding)}
            </p>
          ))}
        </Card>
      )}
      {sale.historical && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {t("companyMigration.readOnly")} • {sale.legacyStatus}
        </p>
      )}
      {overview ? (
        <>
          <Card>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-6">
                <p>
                  {t("total")}: <b>{m(sale.total)}</b>
                </p>
                <p>
                  {f("due")}:{" "}
                  <b>
                    {sale.historical || sale.status === "pending"
                      ? "—"
                      : m(sale.outstanding || 0)}
                  </b>
                </p>
              </div>
              <Badge
                pending={sale.status === "pending" || sale.outstanding > 0}
              >
                {sale.historical
                  ? t("companyMigration.historical")
                  : sale.status === "pending"
                    ? t("status.pending")
                    : u(sale.outstanding > 0 ? "receivable" : "settled")}
              </Badge>
            </div>
            <Table
              headers={[
                t("product"),
                t("quantity"),
                f("unitPrice"),
                t("total"),
              ]}
              empty={!sale.items?.length}
            >
              {sale.items?.map((i, n) => (
                <tr key={n}>
                  <Cell>{i.product}</Cell>
                  <Cell>{i.quantity}</Cell>
                  <Cell>{m(i.unitPrice)}</Cell>
                  <Cell>{m(i.total)}</Cell>
                </tr>
              ))}
            </Table>
            <details className="mt-4 text-sm text-slate-500 dark:text-slate-300">
              <summary className="cursor-pointer">
                {u("allocationHelp")}
              </summary>
              <p className="mt-2">{u("allocationHint")}</p>
            </details>
            <h3 className="mb-3 mt-6 font-semibold">{f("paymentHistory")}</h3>
            {receipts.length ? (
              receipts.map((e) => (
                <div key={e.id} className="mb-3 text-sm">
                  <p className="text-slate-500 dark:text-slate-300">
                    {new Date(e.date).toLocaleString(
                      data.settings.locale || "pt-BR",
                    )}
                  </p>
                  {e.payments?.map((p, n) => (
                    <p key={n}>
                      {p.payerName ? p.payerName + " • " : ""}
                      {f(p.method)} • {m(p.amount)}
                    </p>
                  ))}
                </div>
              ))
            ) : sale.payments?.length ? (
              sale.payments.map((p, n) => (
                <p key={n}>
                  {p.payerName ? p.payerName + " • " : ""}
                  {f(p.method)} • {m(p.amount)}
                </p>
              ))
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-300">
                {u("noPayments")}
              </p>
            )}
          </Card>
          <div className="flex flex-wrap gap-3">
            {!sale.historical &&
              sale.status === "completed" &&
              sale.customerId && (
                <>
                  {can(member, "finance.manage") && (
                    <Button
                      disabled={busy}
                      onClick={() => choose("customerPayment")}
                    >
                      {u("receivePayment")}
                    </Button>
                  )}
                  {canAppend && (
                    <Button
                      secondary
                      disabled={busy}
                      onClick={() => choose("appendSale")}
                    >
                      {u("addProducts")}
                    </Button>
                  )}
                </>
              )}
            {sale.status === "pending" && can(member, "sales.approve") && (
              <Button
                disabled={busy}
                onClick={() => {
                  choose("approve");
                  setStaged({});
                }}
              >
                {t("sales.approve")}
              </Button>
            )}
            {sale.customerId &&
              !data.customers.find((c) => c.id === sale.customerId)?.archived &&
              can(member, "sales.create") && (
                <Button secondary onClick={() => onNewSale(sale.customerId)}>
                  {f("newSale")}
                </Button>
              )}
          </div>
        </>
      ) : (
        <Card title={staged ? u("reviewOperation") : u("operationData")}>
          {!staged && action === "customerPayment" && (
            <form onSubmit={stage} className="grid gap-4 sm:grid-cols-2">
              <p className="text-sm sm:col-span-2">
                {f("due")}: <b>{m(sale.outstanding || 0)}</b>
              </p>
              <Field
                name="amount"
                label={f("paymentAmount")}
                type="number"
                min="0.01"
                step="0.01"
                defaultValue={
                  sale.outstanding ? (sale.outstanding / 100).toFixed(2) : ""
                }
                required
              />
              <Field label={t("sales.payment")}>
                <select name="method">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {f(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <p className="text-sm sm:col-span-2">{f("targetPaymentHint")}</p>
              <Button disabled={busy}>{u("nextReview")}</Button>
            </form>
          )}
          {!staged && action === "appendSale" && (
            <form onSubmit={stage} className="grid gap-4 sm:grid-cols-3">
              <Field label={t("product")}>
                <Autocomplete
                  required
                  value={productId}
                  onChange={(id) => {
                    setProduct(id);
                    setPack("unit");
                  }}
                  options={data.products
                    .filter((p) => !p.archived)
                    .map((p) => ({
                      value: p.id,
                      label: p.name,
                      description: `${p.stock} ${p.unit}`,
                      searchText: [p.sku, p.barcode, p.invoiceName].join(" "),
                    }))}
                />
              </Field>
              <Packaging t={t} pack={pack} setPack={setPack} p={p} />
              <Field
                name="quantity"
                label={t("quantity")}
                type="number"
                min="1"
                step="1"
                defaultValue="1"
                required
              />
              <p className="text-sm sm:col-span-3">{f("appendHint")}</p>
              <Button disabled={busy || !p}>{u("nextReview")}</Button>
            </form>
          )}
          {staged && (
            <form onSubmit={confirm} className="space-y-5">
              {action === "customerPayment" ? (
                <>
                  <p className="text-2xl font-semibold">
                    {m(staged.payments[0].amount)} •{" "}
                    {f(staged.payments[0].method)}
                  </p>
                  <p>
                    {u("receiveForPurchase")} {sale.id.slice(0, 8)}
                  </p>
                  <p className="text-sm">{f("targetPaymentHint")}</p>
                </>
              ) : action === "appendSale" ? (
                <>
                  <p className="text-lg font-semibold">
                    {p?.name} • {staged.quantity}{" "}
                    {staged.pack === "package" ? f("packages") : f("units")}
                  </p>
                  <p>
                    {u("addedValue")}:{" "}
                    <b>
                      {m(
                        (p?.price || 0) *
                          staged.quantity *
                          (staged.pack === "package" ? p?.packSize || 0 : 1),
                      )}
                    </b>
                  </p>
                  <p className="text-sm">{f("confirmAppend")}</p>
                </>
              ) : (
                <p>
                  {u("approvalHint")} <b>{m(sale.total)}</b>
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  secondary
                  disabled={busy}
                  onClick={() => {
                    if (action === "approve") choose(null);
                    else setStaged(null);
                  }}
                >
                  {u("previous")}
                </Button>
                <Button disabled={busy}>{u("confirmOperation")}</Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
