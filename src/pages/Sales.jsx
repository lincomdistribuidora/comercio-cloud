import { SaleDetail } from "./SaleDetail";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can, cents } from "../domain/policy";
import { PAYMENT_METHODS, customerSummary } from "../domain/customerAccount";
import { money, Packaging, Badge } from "./shared";
/** Carrinho local com embalagens, pagamentos mistos e saldo projetado do cliente. */
export function Sales({ data: d, member, run, busy, saleContext, onNewSale }) {
  const { t } = useTranslation(),
    f = (k) => t("saleFlow." + k),
    currency = d.settings.currency;
  const [productId, setProduct] = useState(""),
    [pack, setPack] = useState("unit"),
    [quantity, setQuantity] = useState(1),
    [items, setItems] = useState([]),
    [payments, setPayments] = useState([]),
    [method, setMethod] = useState("pix"),
    [amount, setAmount] = useState(""),
    [customerId, setCustomer] = useState(saleContext?.customerId || ""),
    [debtAccepted, setDebtAccepted] = useState(false),
    [requestId, setRequest] = useState(() => crypto.randomUUID());
  const [selectedSale, setSelectedSale] = useState("");
  const p = d.products.find((p) => p.id === productId),
    total = items.reduce((n, i) => n + i.total, 0),
    paid = payments.reduce((n, p) => n + p.amount, 0),
    account = customerSummary(d, customerId),
    projected = account.balance + paid - total;
  const moneyText = (n) => money(n, currency);
  function addItem(e) {
    e.preventDefault();
    if (!p) return;
    const q = Number(quantity) * (pack === "package" ? p.packSize : 1);
    setItems([
      ...items,
      {
        key: crypto.randomUUID(),
        productId,
        pack,
        quantity: Number(quantity),
        product: p.name,
        units: q,
        total: q * p.price,
      },
    ]);
    setDebtAccepted(false);
  }
  async function submit(e) {
    e.preventDefault();
    if (
      await run("sale", {
        items: items.map(({ productId, pack, quantity }) => ({
          productId,
          pack,
          quantity,
        })),
        payments,
        customerId,
        requestId,
      })
    ) {
      setItems([]);
      setPayments([]);
      setDebtAccepted(false);
      setRequest(crypto.randomUUID());
    }
  }
  return (
    <div className="space-y-6">
      {can(member, "sales.create") && (
        <>
          <Card title={t("sales.new")}>
            <form onSubmit={addItem} className="grid gap-4 sm:grid-cols-3">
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
                  {d.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} • {p.stock} {p.unit}
                    </option>
                  ))}
                </select>
              </Field>
              <Packaging t={t} pack={pack} setPack={setPack} p={p} />
              <Field
                label={t("quantity")}
                type="number"
                min="1"
                step="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
              <Button disabled={busy || !p}>{f("addItem")}</Button>
            </form>
            <Table
              headers={[t("product"), f("units"), t("total"), t("actions")]}
              empty={!items.length}
            >
              {items.map((i) => (
                <tr key={i.key}>
                  <Cell>
                    {i.product} • {i.quantity}{" "}
                    {i.pack === "package" ? f("packages") : f("units")}
                  </Cell>
                  <Cell>{i.units}</Cell>
                  <Cell>{moneyText(i.total)}</Cell>
                  <Cell>
                    <Button
                      secondary
                      onClick={() => {
                        setItems(items.filter((x) => x.key !== i.key));
                        setDebtAccepted(false);
                      }}
                    >
                      {f("remove")}
                    </Button>
                  </Cell>
                </tr>
              ))}
            </Table>
          </Card>
          <Card title={f("checkout")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("customer")}>
                <select
                  value={customerId}
                  onChange={(e) => {
                    setCustomer(e.target.value);
                    setDebtAccepted(false);
                  }}
                >
                  <option value="">{t("sales.walkIn")}</option>
                  {d.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              {customerId && (
                <p>
                  {f("currentBalance")}: <b>{moneyText(account.balance)}</b>
                  <br />
                  {f("afterSale")}: <b>{moneyText(projected)}</b>
                </p>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPayments([
                  ...payments,
                  { key: crypto.randomUUID(), method, amount: cents(amount) },
                ]);
                setAmount("");
                setDebtAccepted(false);
              }}
              className="my-5 grid gap-4 sm:grid-cols-3"
            >
              <Field label={t("sales.payment")}>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {f(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={f("paymentAmount")}
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Button disabled={busy}>{f("addPayment")}</Button>
            </form>
            <ul className="space-y-2">
              {payments.map((p) => (
                <li
                  key={p.key}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    {f(p.method)} • {moneyText(p.amount)}
                  </span>
                  <Button
                    secondary
                    onClick={() => {
                      setPayments(payments.filter((x) => x.key !== p.key));
                      setDebtAccepted(false);
                    }}
                  >
                    {f("remove")}
                  </Button>
                </li>
              ))}
            </ul>
            <div className="my-5 grid gap-3 sm:grid-cols-3">
              <p>
                {t("total")}: <b>{moneyText(total)}</b>
              </p>
              <p>
                {f("paid")}: <b>{moneyText(paid)}</b>
              </p>
              <p>
                {f("difference")}: <b>{moneyText(paid - total)}</b>
              </p>
            </div>
            <p className="mb-4 text-sm">{f("balanceHint")}</p>
            <form onSubmit={submit}>
              {customerId && projected < 0 && total > 0 && (
                <label className="mb-4 flex items-center gap-2">
                  <input
                    type="checkbox"
                    required
                    checked={debtAccepted}
                    onChange={(e) => setDebtAccepted(e.target.checked)}
                  />
                  {f("acceptDebt")} {moneyText(-projected)}
                </label>
              )}
              <Button
                disabled={
                  busy || !items.length || (!customerId && paid !== total)
                }
              >
                {t("sales.confirm")}
              </Button>
            </form>
            <p className="mt-3 text-sm">
              {t("sales.policy." + d.settings.salePolicy)}
            </p>
          </Card>
        </>
      )}
      <Card title={t("nav.sales")}>
        <Table
          headers={[
            t("date"),
            t("customer"),
            t("product"),
            t("total"),
            f("paid"),
            f("due"),
            t("statusLabel"),
            t("actions"),
          ]}
          empty={!d.sales.length}
        >
          {d.sales.map((s) => (
            <tr key={s.id}>
              <Cell>{s.date.slice(0, 10)}</Cell>
              <Cell>
                {d.customers.find((c) => c.id === s.customerId)?.name ||
                  t("sales.walkIn")}
              </Cell>
              <Cell>
                <details>
                  <summary>{s.product}</summary>
                  {(s.items || []).map((i, n) => (
                    <p key={n}>
                      {i.quantity} × {i.product} • {moneyText(i.total)}
                    </p>
                  ))}
                  {(s.payments || []).map((p, n) => (
                    <p key={"p" + n}>
                      {f(p.method)} • {moneyText(p.amount)}
                    </p>
                  ))}
                </details>
              </Cell>
              <Cell>{moneyText(s.total)}</Cell>
              <Cell>
                {moneyText(
                  (s.payments || []).reduce((n, p) => n + p.amount, 0),
                )}
              </Cell>
              <Cell>
                {s.status === "pending"
                  ? f("awaiting")
                  : moneyText(s.outstanding || 0)}
              </Cell>
              <Cell>
                <Badge pending={s.status === "pending"}>
                  {t("status." + s.status)}
                </Badge>
              </Cell>
              <Cell>
                <Button secondary onClick={() => setSelectedSale(s.id)}>
                  {f("viewSale")}
                </Button>
                {s.status === "pending" && can(member, "sales.approve") && (
                  <Button
                    disabled={busy}
                    onClick={() => run("approve", { id: s.id })}
                  >
                    {t("sales.approve")}
                  </Button>
                )}
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
      {selectedSale && (
        <SaleDetail
          key={selectedSale}
          data={d}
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
