import { cashBusinessDate, cashRequired } from "../../functions/src/domain/cashPolicy.js";
import { existingSalePayments, sameSalePayments } from "../../functions/src/domain/salePaymentEdit.js";
import { paymentChoices } from "../../functions/src/domain/paymentPrices.js";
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
  sellerMode,
  tenantId,
  onSaleTrailChange,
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
    [editPayments, setEditPayments] = useState([]),
    [paymentConfirmed, setPaymentConfirmed] = useState(false),
    submitting = useRef(false);
  useEffect(() => {
    focusRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [saleId, action, staged]);
  const sale = data.sales.find((s) => s.id === saleId),
    p = data.products.find((p) => p.id === productId);
  const saleExists = !!sale, saleVersion = sale?.version || 1;
  const draftKey = `orbita:sale-edit:${tenantId}:${member.uid}:${saleId}`;
  function readDraft() {
    try { return JSON.parse(sessionStorage.getItem(draftKey) || "null"); } catch { return null; }
  }
  function clearDraft() {
    try { sessionStorage.removeItem(draftKey); } catch { /* Armazenamento indisponível. */ }
  }
  useEffect(() => {
    if (!sellerMode || !onSaleTrailChange || !saleExists) return undefined;
    const trail = [{ label:"Venda " + saleId.slice(0, 8), ...(action ? { navigate:() => { setAction(null); setStaged(null); } } : {}) }];
    if (action) trail.push({ label:action === "saleEdit" ? "Editar venda" : action === "saleCancel" ? "Cancelar venda" : "Receber pagamento",
      ...(staged ? { navigate:() => setStaged(null) } : {}) });
    if (staged) trail.push({ label:"Conferência" });
    onSaleTrailChange(trail);
    return () => onSaleTrailChange([]);
  }, [sellerMode, onSaleTrailChange, saleExists, saleId, action, staged]);
  useEffect(() => {
    if (action !== "saleEdit" || !saleExists) return;
    try { sessionStorage.setItem(draftKey, JSON.stringify({
      version:saleVersion, quantities, payments:editPayments, reason
    })); } catch { /* Armazenamento indisponível. */ }
  }, [action, saleExists, saleVersion, draftKey, quantities, editPayments, reason]);
  const paymentOptions = paymentChoices(data.products || [], data.settings);
  const originalPayments = sale ? existingSalePayments(sale) : [];
  const parsedPayments = editPayments.map(row => ({
    method:row.method, amount:Math.round(Number(row.amount) * 100), ...(row.label ? { label:row.label } : {})
  }));
  const paymentsChanged = action === "saleEdit" && !sameSalePayments(originalPayments, parsedPayments);
  const newTotal = sale ? (sale.items || []).reduce((sum, item, index) =>
    sum + item.unitPrice * (quantities[index] ?? item.quantity), 0) : 0;
  const newPaid = parsedPayments.reduce((sum, row) => sum + row.amount, 0);
  const validPayments = parsedPayments.every(row => Number.isSafeInteger(row.amount) && row.amount > 0) &&
    newPaid <= newTotal && (!!sale?.customerId || newPaid === newTotal);
  function changePayment(index, patch) {
    setEditPayments(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
    setPaymentConfirmed(false);
  }
  function choose(next) {
    setSaved(false);
    setAction(next);
    setStaged(null);
    setProduct("");
    setPack("unit");
    if (next === "saleCancel") { setReason(""); setRefundConfirmed(false); }
    if (next === "saleEdit") {
      const savedDraft = readDraft();
      const draft = savedDraft?.version === (sale?.version || 1) ? savedDraft : null;
      if (savedDraft && !draft) clearDraft();
      setQuantities(draft?.quantities || (sale?.items || []).map(item => item.quantity));
      setEditPayments(draft?.payments || existingSalePayments(sale).map(row => ({
        method:row.method, amount:(row.amount / 100).toFixed(2), ...(row.label ? { label:row.label } : {})
      })));
      setReason(draft?.reason || ""); setPaymentConfirmed(false);
    }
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
  const cashStatus = data.settings?.cashRegisterStatus;
  const cashEditAllowed = member.role === "owner" || (cashBusinessDate(sale.date) === cashBusinessDate() &&
    (!cashRequired(data.settings) || (cashStatus?.open && cashStatus.today === cashBusinessDate())));
  const refundAmount = sale.status === "completed" ? (Array.isArray(sale.payments)
    ? sale.payments.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
    : sale.payment === "credit" ? 0 : sale.total) : 0;
  function stage(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    setStaged(
      action === "saleCancel" ? { reason:reason.trim(), refundConfirmed, version:sale.version || 1 }
      : action === "saleEdit" ? { quantities, reason, version:sale.version || 1,
          ...(paymentsChanged ? { payments:parsedPayments, paymentChangeConfirmed:paymentConfirmed } : {}) } : action === "appendSale"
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
        if (action === "saleEdit") clearDraft();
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
      {sellerMode && canEdit && !cashEditAllowed && <p role="status" className="text-sm">Somente vendas do dia do caixa aberto podem ser editadas. Entre em contato com o proprietário.</p>}
      {sale.cancelPending && <p role="status">Cancelamento aguardando sincronização.</p>}
      {sale.status === "cancelled" && <Card title="Cancelamento registrado">
        <p>{formatDateTime(sale.cancelledAt)} · Responsável: {sale.cancelledBy}</p>
        <p>Motivo: {sale.cancelReason}</p>
        {sale.refundRecorded > 0 && <p>Devolução registrada: {m(sale.refundRecorded)}</p>}
      </Card>}
      {!!sale.editHistory?.length && <Card title="Histórico de edições">
        {sale.editHistory.map((entry,i) => <div key={i} className="border-b border-slate-400/30 py-2 text-sm">
          <p>{formatDateTime(entry.date)} · {entry.actorUid} · {m(entry.previousTotal)} → {m(entry.total)} {entry.reason}</p>
          {entry.previousPayments && <div className="mt-1">
            <p>Pagamentos anteriores · {entry.previousPayments.map(row => (row.label || row.method) + " " + m(row.amount)).join(" + ") || "Nenhum"}</p>
            <p>Pagamentos novos · {entry.payments.map(row => (row.label || row.method) + " " + m(row.amount)).join(" + ") || "Nenhum"}</p>
          </div>}
        </div>)}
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
            {canEdit && cashEditAllowed && !sale.pendingSync && !sale.cancelPending && <Button secondary disabled={busy} onClick={() => choose("saleEdit")}>{readDraft()?.version === (sale.version || 1) ? "Retomar edição" : "Editar venda"}</Button>}
            {canEdit && cashEditAllowed && !sale.pendingSync && !sale.cancelPending && !sale.historical && !sale.tableId && !sale.additions?.length &&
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
            <p className="text-sm">Ajuste as quantidades e os pagamentos. O histórico registra os valores anteriores, o responsável e o motivo.</p>
            <h3 className="font-semibold">Itens da venda</h3>
            {(sale.items || []).map((item, index) => <Field key={index} label={item.product} type="number" min="0" max="1000000" step="1" required
              value={quantities[index] ?? item.quantity} onChange={e => setQuantities(old => old.map((q,i) => i === index ? Number(e.target.value) : q))}/>)}
            <div className="space-y-3 rounded-xl border border-slate-400/30 p-3">
              <h3 className="font-semibold">Pagamentos da venda</h3>
              <p className="text-xs">Altere a forma ou o valor, ou remova um pagamento. O preço dos itens permanece o já acordado.</p>
              {editPayments.map((row, index) => {
                const options = [...paymentOptions];
                if (!options.some(option => option.id === row.method)) options.push({ id:row.method, label:row.label || row.method });
                return <div key={index} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <Field label="Forma de pagamento"><select value={row.method} onChange={e => {
                    const option = options.find(o => o.id === e.target.value);
                    changePayment(index, { method:e.target.value, label:option?.label || "" });
                  }}>{options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></Field>
                  <Field label="Valor recebido" type="number" min="0.01" step="0.01" required value={row.amount}
                    onChange={e => changePayment(index, { amount:e.target.value })}/>
                  <Button type="button" secondary className="text-red-600 dark:text-red-300"
                    onClick={() => { setEditPayments(rows => rows.filter((_, i) => i !== index)); setPaymentConfirmed(false); }}>Remover</Button>
                </div>;
              })}
              <Button type="button" secondary disabled={editPayments.length >= 30 || !paymentOptions.length}
                onClick={() => {
                  const amount = Math.max(0, newTotal - newPaid);
                  setEditPayments(rows => [...rows, { method:paymentOptions[0].id, amount:(amount / 100).toFixed(2), label:paymentOptions[0].label }]);
                  setPaymentConfirmed(false);
                }}>Adicionar pagamento</Button>
              <p className="text-sm">Total {m(newTotal)} · Pago {m(newPaid)} · Restante {m(newTotal - newPaid)}</p>
              {!validPayments && <p role="alert" className="text-sm text-red-600">Confira os valores. Vendas sem cliente precisam estar integralmente pagas.</p>}
              {paymentsChanged && sale.status === "completed" && <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 w-auto" checked={paymentConfirmed} onChange={e => setPaymentConfirmed(e.target.checked)}/>
                Confirmo que os estornos e novos recebimentos necessários já foram realizados nos meios de pagamento.
              </label>}
            </div>
            <Field label="Motivo da edição" value={reason} maxLength={300} required={paymentsChanged} minLength={paymentsChanged ? 3 : undefined} onChange={e => setReason(e.target.value)}/>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || !validPayments || (paymentsChanged && (reason.trim().length < 3 || (sale.status === "completed" && !paymentConfirmed)))}>Conferir edição</Button>
              <Button type="button" secondary onClick={() => { clearDraft(); setAction(null); setStaged(null); }}>Descartar rascunho</Button>
            </div>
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
              : action === "saleEdit" ? <div className="space-y-2"><p>Confirmar alteração da venda?</p>
                <p>Novo total <b>{m((sale.items || []).reduce((sum,item,i) => sum + item.unitPrice * staged.quantities[i],0))}</b></p>
                {staged.payments && <div><p>Pagamentos anteriores</p>{originalPayments.map((row, i) => <p key={i}>{row.method} · {m(row.amount)}</p>)}
                  <p>Novos pagamentos</p>{staged.payments.length ? staged.payments.map((row, i) => <p key={i}>{row.method} · {m(row.amount)}</p>) : <p>Nenhum</p>}</div>}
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

