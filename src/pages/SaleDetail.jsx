import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS } from "../domain/customerAccount";
import { money, Packaging } from "./shared";
/** Detalhe compartilhado entre vendas e extrato; complementos preservam lançamentos anteriores. */
export function SaleDetail({
  data,
  saleId,
  member,
  run,
  busy,
  onClose,
  onNewSale,
}) {
  const detailRef = useRef(null);
  useEffect(() => {
    detailRef.current?.focus({ preventScroll: true });
    detailRef.current?.scrollIntoView({ block: "start" });
  }, [saleId]);
  const { t } = useTranslation(),
    f = (k) => t("saleFlow." + k),
    m = (n) => money(n, data.settings.currency);
  const [productId, setProduct] = useState(""),
    [pack, setPack] = useState("unit"),
    [requestId, setRequest] = useState(() => crypto.randomUUID());
  const sale = data.sales.find((s) => s.id === saleId),
    p = data.products.find((p) => p.id === productId);
  if (!sale)
    return (
      <Card>
        {f("saleMissing")}
        <Button secondary onClick={onClose}>
          {t("close")}
        </Button>
      </Card>
    );
  const receipts = (data.customerLedger || []).filter(
    (e) => e.kind === "payment" && e.saleId === sale.id,
  );
  const canAppend =
    can(member, "sales.create") &&
    (data.settings.salePolicy !== "approval" || can(member, "sales.approve"));
  /** Cada submissão bem sucedida ganha um identificador novo; repetir requisição não duplica o lançamento. */
  async function submit(e, action) {
    e.preventDefault();
    const el = e.currentTarget,
      v = Object.fromEntries(new FormData(el));
    const payload =
      action === "appendSale"
        ? { productId, pack, quantity: Number(v.quantity) }
        : {
            customerId: sale.customerId,
            payments: [{ method: v.method, amount: cents(v.amount) }],
          };
    if (await run(action, { ...payload, saleId: sale.id, requestId })) {
      el.reset();
      setRequest(crypto.randomUUID());
    }
  }
  return (
    <div ref={detailRef} tabIndex={-1} className="scroll-mt-6 outline-none">
      <Card title={f("saleDetails") + " • " + sale.id.slice(0, 8)}>
        <div className="mb-5 flex flex-wrap justify-between gap-3">
          <div>
            <p>
              {data.customers.find((c) => c.id === sale.customerId)?.name ||
                t("sales.walkIn")}
            </p>
            <p>
              {new Date(sale.date).toLocaleString(
                data.settings.locale || "pt-BR",
              )}{" "}
              • {t("status." + sale.status)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {sale.customerId && can(member, "sales.create") && (
              <Button onClick={() => onNewSale(sale.customerId)}>
                {f("newSale")}
              </Button>
            )}
            <Button secondary onClick={onClose}>
              {t("close")}
            </Button>
          </div>
        </div>
        <Table
          headers={[t("product"), t("quantity"), f("unitPrice"), t("total")]}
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
        <div className="my-5 flex flex-wrap gap-6">
          <p>
            {t("total")}: <b>{m(sale.total)}</b>
          </p>
          <p>
            {f("due")}:{" "}
            <b>
              {sale.status === "pending"
                ? f("awaiting")
                : m(sale.outstanding || 0)}
            </b>
          </p>
        </div>
        <h3 className="my-4 font-semibold">{f("paymentHistory")}</h3>
        {receipts.length
          ? receipts.map((e) => (
              <div key={e.id} className="mb-3">
                <p>
                  {new Date(e.date).toLocaleString(
                    data.settings.locale || "pt-BR",
                  )}
                </p>
                {e.payments?.map((p, n) => (
                  <p key={n}>
                    {f(p.method)} • {m(p.amount)}
                  </p>
                ))}
              </div>
            ))
          : (sale.payments || []).map((p, n) => (
              <p key={n}>
                {f(p.method)} • {m(p.amount)}
              </p>
            ))}
        {sale.status === "completed" && sale.customerId && (
          <>
            {can(member, "finance.manage") ? (
              <form
                onSubmit={(e) => submit(e, "customerPayment")}
                className="my-6 grid gap-4 sm:grid-cols-3"
              >
                <h3 className="font-semibold sm:col-span-3">
                  {f("receiveSale")}
                </h3>
                <Field
                  name="amount"
                  label={f("paymentAmount")}
                  type="number"
                  min="0.01"
                  step="0.01"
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
                <Button disabled={busy}>{f("receive")}</Button>
                <p className="text-sm sm:col-span-3">
                  {f("targetPaymentHint")}
                </p>
              </form>
            ) : (
              <p className="my-4 text-sm">{f("paymentPermissionHint")}</p>
            )}
            {canAppend ? (
              <form
                onSubmit={(e) => submit(e, "appendSale")}
                className="my-6 grid gap-4 sm:grid-cols-3"
              >
                <h3 className="font-semibold sm:col-span-3">
                  {f("continueSale")}
                </h3>
                <Field label={t("product")}>
                  <select
                    required
                    value={productId}
                    onChange={(e) => {
                      setProduct(e.target.value);
                      setPack("unit");
                    }}
                  >
                    <option value="">{t("select")}</option>
                    {data.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} • {p.stock} {p.unit}
                      </option>
                    ))}
                  </select>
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
                <label className="flex items-center gap-2 text-sm sm:col-span-3">
                  <input type="checkbox" required />
                  {f("confirmAppend")}
                </label>
                <Button disabled={busy || !p}>{f("append")}</Button>
              </form>
            ) : (
              <p className="my-4 text-sm">{f("appendPermissionHint")}</p>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
