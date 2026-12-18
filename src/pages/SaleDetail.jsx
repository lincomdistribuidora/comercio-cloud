import { canEditSale } from "../../functions/src/domain/saleAccess.js";
import { Autocomplete } from "../components/Autocomplete";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS } from "../domain/customerAccount";
import { money, Packaging, Badge } from "./shared";
import { formatDateTime } from "../domain/dateTime";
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
  const [queued, setQueued] = useState(false);
  const [action, setAction] = useState(null),
    [staged, setStaged] = useState(null),
    [productId, setProduct] = useState(""),
    [pack, setPack] = useState("unit"),
    [requestId, setRequest] = useState(() => crypto.randomUUID()),
    [saved, setSaved] = useState(false),
    [quantities, setQuantities] = useState([]),
    [reason, setReason] = useState(""),
    [refundConfirmed, setRefundConfirmed] = useState(false),
    submitting = useRef(false);
  useEffect(() => {
    focusRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [saleId, action, staged]);
  const sale = data.sales.find((s) => s.id === saleId),
    p = data.products.find((p) => p.id === productId);
  function choose(next) {
    setSaved(false);
    setAction(next);
    setStaged(null);
    setProduct("");
    setPack("unit");
    if (next === "saleCancel") { setReason(""); setRefundConfirmed(false); }
    if (next === "saleEdit") { setQuantities((sale?.items || []).map(item => item.quantity)); setReason(""); }
  }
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
    canEdit = !sale.historical && !sale.tableId && ["completed","pending"].includes(sale.status) &&
      canEditSale(member, data.settings, sale, member.uid);
  const refundAmount = sale.status === "completed" ? (Array.isArray(sale.payments)
    ? sale.payments.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
    : sale.payment === "credit" ? 0 : sale.total) : 0;
  function stage(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    setStaged(
      action === "saleCancel" ? { reason:reason.trim(), refundConfirmed, version:sale.version || 1 }
      : action === "saleEdit" ? { quantities, reason, version:sale.version || 1 } : action === "appendSale"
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
      const result = await run(
          action,
          action === "approve"
            ? { id: sale.id }
            : { ...staged, saleId: sale.id, requestId },
        );
      if (result) {
        setQueued(!!result.queued);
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
            {overview ? f("saleDetails") : action === "saleEdit" ? "Editar venda" : action === "saleCancel" ? "Cancelar venda" : u("action_" + action)}
          </h2>
          <p className="mt-2 text-sm">
            {data.customers.find((c) => c.id === sale.customerId)?.name ||
              sale.customerName ||
              t("sales.walkIn")}{" "}
            •{" "}
            {formatDateTime(sale.date)}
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
          {queued ? "Operação na fila de sincronização." : u("operationSaved")}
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
      {sale.cancelPending && <p role="status">Cancelamento aguardando sincronização.</p>}
      {sale.status === "cancelled" && <Card title="Cancelamento registrado">
        <p>{formatDateTime(sale.cancelledAt)} · Responsável: {sale.cancelledBy}</p>
        <p>Motivo: {sale.cancelReason}</p>
        {sale.refundRecorded > 0 && <p>Devolução registrada: {m(sale.refundRecorded)}</p>}
      </Card>}
      {!!sale.editHistory?.length && <Card title="Histórico de edições">
        {sale.editHistory.map((entry,i) => <p key={i} className="border-b border-slate-400/30 py-2 text-sm">
          {formatDateTime(entry.date)} · {entry.actorUid} · {m(entry.previousTotal)} → {m(entry.total)} {entry.reason}
        </p>)}
      </Card>}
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
                  : sale.status === "cancelled" ? "Cancelada"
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
                  <Cell>{i.product}<p className="text-xs text-slate-500">Adicionado {i.addedAt ? formatDateTime(i.addedAt) : "—"} · Editado {i.editedAt ? formatDateTime(i.editedAt) : "—"}</p></Cell>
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
                    {formatDateTime(e.date)}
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

                </>
              )}
            {canEdit && !sale.pendingSync && !sale.cancelPending && <Button secondary disabled={busy} onClick={() => choose("saleEdit")}>Editar venda</Button>}
            {canEdit && !sale.pendingSync && !sale.cancelPending && !sale.historical && !sale.tableId && !sale.additions?.length &&
              <Button secondary disabled={busy} className="text-red-600 dark:text-red-300" onClick={() => choose("saleCancel")}>Cancelar venda</Button>}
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
          {!staged && action === "saleCancel" && <form onSubmit={stage} className="space-y-3">
            <p>O cancelamento mantém a venda no histórico e registra o responsável e o motivo. Os itens de uma venda concluída retornam ao estoque.</p>
            <Field label="Motivo do cancelamento" value={reason} minLength={3} maxLength={300} required onChange={e => setReason(e.target.value)} />
            {refundAmount > 0 && <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" required checked={refundConfirmed} onChange={e => setRefundConfirmed(e.target.checked)} className="mt-1 w-auto"/>
              Já devolvi {m(refundAmount)} ao cliente pelo meio de pagamento utilizado.
            </label>}
            {refundAmount > 0 && <p className="text-xs">Confira possíveis recebimentos posteriores com o financeiro. O Órbita registra a devolução; faça o estorno no meio de pagamento antes de confirmar.</p>}
            <Button disabled={busy || reason.trim().length < 3 || (refundAmount > 0 && !refundConfirmed)}>Conferir cancelamento</Button>
          </form>}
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
          {!staged && action === "saleEdit" && <form onSubmit={stage} className="space-y-3">
            <p className="text-sm">Ajuste as quantidades em unidades-base. Alterações serão registradas na auditoria. Valores já pagos exigem estorno para reduzir o total.</p>
            {(sale.items || []).map((item, index) => <Field key={index} label={item.product} type="number" min="0" max="1000000" step="1" required
              value={quantities[index] ?? item.quantity} onChange={e => setQuantities(old => old.map((q,i) => i === index ? Number(e.target.value) : q))}/>)}
            <Field label="Motivo da edição" value={reason} maxLength={300} onChange={e => setReason(e.target.value)}/>
            <Button disabled={busy}>Conferir edição</Button>
          </form>}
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
              {action === "saleCancel" ? <div className="space-y-2"><p>Confirmar cancelamento desta venda?</p>
                <p>Motivo: {staged.reason}</p>{refundAmount > 0 && <p>Devolução confirmada: {m(refundAmount)}</p>}</div>
              : action === "saleEdit" ? <div className="space-y-2"><p>Confirmar alteração das quantidades?</p>
                <p>Novo total <b>{m((sale.items || []).reduce((sum,item,i) => sum + item.unitPrice * staged.quantities[i],0))}</b></p>
                <p>{staged.reason}</p></div> : action === "customerPayment" ? (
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

