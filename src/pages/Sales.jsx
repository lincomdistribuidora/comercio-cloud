import { usePanelBack } from "../application/usePanelBack";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can } from "../domain/policy";
import { money, Badge } from "./shared";
import { SaleDetail } from "./SaleDetail";
import { NewSale } from "./NewSale";
/** Uma tela por tarefa: consulta, criação guiada ou detalhe de uma venda. */
export function Sales(props) {
  const { data: d, member, busy, saleContext } = props,
    { t } = useTranslation(),
    u = (k) => t("salesUX." + k);
  const draftKey = `orbita-sale-draft:${props.tenantId}:${props.user?.uid || member.uid}`;
  const [hasDraft, setHasDraft] = useState(
    () => !!globalThis.sessionStorage?.getItem(draftKey),
  );
  const [view, setView] = useState(
      saleContext?.customerId && !hasDraft ? "new" : "list",
    ),
    [selected, setSelected] = useState(""),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [saved, setSaved] = useState(false);
  function start() {
    setSaved(false);
    setView("new");
  }
  function back() {
    setHasDraft(!!globalThis.sessionStorage?.getItem(draftKey));
    setView("list");
    window.scrollTo({ top: 0 });
  }
  usePanelBack(back, view !== "list", 10);
  if (view === "new")
    return (
      <NewSale
        {...props}
        draftKey={draftKey}
        onBack={back}
        onSaved={() => {
          setHasDraft(false);
          setSaved(true);
          setView("list");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  if (view === "detail")
    return <SaleDetail {...props} saleId={selected} onClose={back} />;
  const rows = d.sales.filter(
    (s) =>
      (status === "all" ||
        (s.historical
          ? "historical"
          : s.status === "pending"
            ? "pending"
            : s.outstanding > 0
              ? "receivable"
              : "settled") === status) &&
      [
        s.product,
        d.customers.find((c) => c.id === s.customerId)?.name ||
          s.customerName ||
          t("sales.walkIn"),
        s.id,
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
  );
  return (
    <div className="space-y-5">
      {saved && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {u("saved")}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{u("listTitle")}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
            {u("listHint")}
          </p>
        </div>
        {can(member, "sales.create") && (
          <Button disabled={busy} onClick={start}>
            {u(hasDraft ? "resume" : "new")}
          </Button>
        )}
      </div>
      {hasDraft && (
        <p className="text-sm text-amber-700 dark:text-amber-300">
          {u("draftHint")}
        </p>
      )}
      <Card>
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <Field
            label={u("search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            type="search"
          />
          <Field label={t("statusLabel")}>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">{u("all")}</option>
              <option value="historical">
                {t("companyMigration.historical")}
              </option>
              <option value="receivable">{u("receivable")}</option>
              <option value="settled">{u("settled")}</option>
              <option value="pending">{t("status.pending")}</option>
            </select>
          </Field>
        </div>
        <Table
          headers={[
            t("date"),
            t("customer"),
            t("total"),
            t("saleFlow.due"),
            t("statusLabel"),
            t("actions"),
          ]}
          empty={!rows.length}
        >
          {rows.map((s) => (
            <tr key={s.id}>
              <Cell>
                {new Date(s.date).toLocaleDateString(
                  d.settings.locale || "pt-BR",
                )}
              </Cell>
              <Cell>
                <p>
                  {d.customers.find((c) => c.id === s.customerId)?.name ||
                    s.customerName ||
                    t("sales.walkIn")}
                </p>
                <p className="mt-1 max-w-64 truncate text-xs text-slate-500 dark:text-slate-300">
                  {s.product}
                </p>
              </Cell>
              <Cell>{money(s.total, d.settings.currency)}</Cell>
              <Cell>
                {s.historical || s.status === "pending"
                  ? "—"
                  : money(s.outstanding || 0, d.settings.currency)}
              </Cell>
              <Cell>
                <Badge pending={s.status === "pending" || s.outstanding > 0}>
                  {s.historical
                    ? t("companyMigration.historical")
                    : s.status === "pending"
                      ? t("status.pending")
                      : u(s.outstanding > 0 ? "receivable" : "settled")}
                </Badge>
              </Cell>
              <Cell>
                <Button
                  secondary
                  onClick={() => {
                    setSelected(s.id);
                    setView("detail");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  {u("open")}
                </Button>
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
