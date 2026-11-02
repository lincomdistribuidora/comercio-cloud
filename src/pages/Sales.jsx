import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell, Empty } from "../components/ui";
import {
  can,
  PERMISSIONS,
  rolePermissions,
  cents,
  forecast,
} from "../domain/policy";
import { money, form, Badge, Packaging } from "./shared";
/** Venda de um produto por operação, com preço oficial e baixa atômica no servidor. */
export function Sales({ data: d, member, run, busy }) {
  const { t } = useTranslation();
  const [productId, setProduct] = useState(""),
    [pack, setPack] = useState("unit"),
    [quantity, setQuantity] = useState(1);
  const p = d.products.find((x) => x.id === productId);
  return (
    <div className="space-y-6">
      {can(member, "sales.create") && (
        <Card title={t("sales.new")}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await run("sale", {
                ...form(e),
                productId,
                pack,
                quantity: Number(quantity),
                requestId: crypto.randomUUID(),
              });
            }}
            className="grid gap-4 sm:grid-cols-3"
          >
            <Field label={t("product")}>
              <select
                value={productId}
                onChange={(e) => setProduct(e.target.value)}
                required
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
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
            <Field label={t("customer")}>
              <select name="customerId">
                <option value="">{t("sales.walkIn")}</option>
                {d.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("sales.payment")}>
              <select name="payment">
                <option value="cash">{t("sales.cash")}</option>
                <option value="credit">{t("sales.credit")}</option>
              </select>
            </Field>
            <div>
              <p className="mb-2 text-xl font-semibold">
                {money(
                  (p?.price || 0) *
                    Number(quantity) *
                    (pack === "package" ? p?.packSize || 0 : 1),
                  d.settings.currency,
                )}
              </p>
              <Button disabled={busy || !p}>{t("sales.confirm")}</Button>
            </div>
          </form>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
            {t("sales.policy." + d.settings.salePolicy)}
          </p>
        </Card>
      )}
      <Card title={t("nav.sales")}>
        <Table
          headers={[
            t("date"),
            t("product"),
            t("quantity"),
            t("total"),
            t("statusLabel"),
            t("actions"),
          ]}
          empty={!d.sales.length}
        >
          {d.sales.map((s) => (
            <tr key={s.id}>
              <Cell>{s.date.slice(0, 10)}</Cell>
              <Cell>{s.product}</Cell>
              <Cell>{s.quantity}</Cell>
              <Cell>{money(s.total, d.settings.currency)}</Cell>
              <Cell>
                <Badge pending={s.status === "pending"}>
                  {t("status." + s.status)}
                </Badge>
              </Cell>
              <Cell>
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
    </div>
  );
}
