import { SellerSaleWorkspace } from "../components/SellerSaleWorkspace";
import { SellerCalculatorTools } from "../components/SellerCalculatorTools";
import { ListFilter } from "lucide-react";
import { canViewSale } from "../../functions/src/domain/saleAccess.js";
import { Tables } from "./Tables";
import { readSaleDraft } from "../domain/saleDraft";
import { usePanelBack } from "../application/usePanelBack";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { localDateKey, saleInDateRange } from "../domain/saleDateFilter";
import { can } from "../domain/policy";
import { money, Badge } from "./shared";
import { formatDateTime } from "../domain/dateTime";
import { SaleDetail } from "./SaleDetail";
import { NewSale } from "./NewSale";
/** Uma tela por tarefa: consulta, criação guiada ou detalhe de uma venda. */
export function Sales(props) {
  const { data: d, member, busy, saleContext } = props,
    customers = Array.isArray(d?.customers) ? d.customers : [],
    products = Array.isArray(d?.products) ? d.products : [],
    settings = d?.settings || {},
    modules = new Set(Array.isArray(settings.enabledModules) ? settings.enabledModules : []),
    hasProducts = modules.has("products") && products.some((item) => !item.archived),
    hasPricedServices = modules.has("services") && (settings.barbershop?.services || []).some((item) => item.active !== false && Number.isSafeInteger(item.priceCents) && item.priceCents > 0),
    hasSaleCatalog = hasProducts || hasPricedServices,
    { t } = useTranslation(),
    u = (k) => t("salesUX." + k);
  const draftKey = `orbita-sale-draft:${props.tenantId}:${props.user?.uid || member.uid}`;
  const [hasDraft, setHasDraft] = useState(
    () => !!readSaleDraft(globalThis.sessionStorage, draftKey),
  );
  const [view, setView] = useState(
      props.sellerMode && props.sellerSection === "sale" ? "new" : saleContext?.customerId && !hasDraft && hasSaleCatalog ? "new" : "list",
    ),
    [detailOrigin, setDetailOrigin] = useState("list"),
    [selected, setSelected] = useState(""),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [saved, setSaved] = useState(false);
  const [today, setToday] = useState(() => localDateKey()),
    [period, setPeriod] = useState("day"),
    [day, setDay] = useState(null),
    [from, setFrom] = useState(() => localDateKey()),
    [to, setTo] = useState(() => localDateKey());
  // O padrão acompanha a virada do dia e o retorno à aba, sem alterar uma escolha manual.
  useEffect(() => {
    const update = () => setToday(localDateKey());
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  const dateStart = period === "day" ? (day ?? today) : from,
    dateEnd = period === "day" ? (day ?? today) : to,
    invalidPeriod = !dateStart || !dateEnd || dateStart > dateEnd,
    p = (key) => t("salesPeriod." + key);
  function start() {
    if (!hasSaleCatalog) return;
    setSaved(false);
    setView("new");
  }
  function back() {
    setHasDraft(!!readSaleDraft(globalThis.sessionStorage, draftKey));
    setView("list");
    window.scrollTo({ top: 0 });
  }
  usePanelBack(back, view !== "list", 10);
  if (props.sellerMode && props.sellerSection === "sale") return <SellerSaleWorkspace {...props} />;
  if (view === "pos" && member.role==="owner" && modules.has("sales") && can(member,"sales.create")) return <div className="space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Button secondary type="button" onClick={back}>{t("salesUX.backToSales")}</Button>
      <SellerCalculatorTools products={products} settings={settings}/>
    </header>
    <div className="seller-pos-screen seller-pos-embedded"><SellerSaleWorkspace {...props} sellerMode sellerSection="sale"/></div>
  </div>;
  if (view === "new")
    return (
      <NewSale
        {...props}
        draftKey={draftKey}
        onBack={back}
        onOpenServices={props.onOpenServices}
        onOpenSettings={props.onOpenSettings}
        onOpenProducts={props.onOpenProducts}
        onSaved={() => {
          setHasDraft(false);
          setSaved(true);
          setView("list");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  if (view === "tables")
    return (
      <Tables
        {...props}
        onClose={back}
        onOpenSale={(id) => {
          setDetailOrigin("tables");
          setSelected(id);
          setView("detail");
        }}
      />
    );
  if (view === "detail")
    return (
      <SaleDetail
        {...props}
        saleId={selected}
        onClose={() => setView(detailOrigin)}
      />
    );
  const draft = hasDraft
    ? readSaleDraft(globalThis.sessionStorage, draftKey)
    : null;
  const rows = (d.sales || []).filter(
    (s) => canViewSale(member, settings, s, member.uid) &&
      saleInDateRange(s, dateStart, dateEnd) &&
      (status === "all" ||
        (s.status === "cancelled" ? "cancelled" : s.historical
          ? "historical"
          : s.status === "pending"
            ? "pending"
            : s.outstanding > 0
              ? "receivable"
              : "settled") === status) &&
      [
        s.product,
        ...(s.items || []).map((item) => item.product),
        customers.find((c) => c.id === s.customerId)?.name ||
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
          <h2 className="text-xl font-semibold">{props.sellerMode ? "Minhas vendas" : u("listTitle")}</h2>
          {!props.sellerMode && <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
            {u("listHint")}
          </p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!props.sellerMode && member.role==="owner" && modules.has("sales") && can(member,"sales.create") &&
            <Button disabled={busy} type="button" onClick={()=>setView("pos")}>{u("openPos")}</Button>}
          {!props.sellerMode && can(member, "sales.create") && !hasDraft && hasSaleCatalog && (
            <Button secondary={member.role==="owner"} disabled={busy} onClick={start}>{u("new")}</Button>
          )}
        </div>
      </div>
      {!props.sellerMode && can(member, "sales.create") && !hasSaleCatalog && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          <p className="font-semibold">Ainda não há produtos ou serviços disponíveis para venda.</p>
          {member.role === "seller" ? <p className="mt-1">Consulte o administrador da empresa para cadastrar produtos.</p> : <>
            <p className="mt-1">Cadastre pelo menos um item no catálogo para iniciar uma venda.</p>
            {can(member, "products.write") && <Button type="button" secondary className="mt-3" onClick={props.onOpenProducts}>Cadastrar produto</Button>}
          </>}
        </div>
      )}
      {!props.sellerMode && settings.tablesEnabled === true && <Button secondary onClick={() => setView("tables")}>
        {t("tables.title")} (
        {(d.tables || []).filter((table) => table.status === "open").length})
      </Button>}
      {!props.sellerMode && draft && (
        <Card title={t("tables.draftTitle")}>
          <p className="mb-3 text-sm">{u("draftHint")}</p>
          <p>
            {customers.find((c) => c.id === draft.customerId)?.name ||
              t("sales.walkIn")}{" "}
            • {draft.items.length} {t("tables.draftItems")} •{" "}
            {t("tables.estimated")}:{" "}
            <b>
              {money(
                draft.items.reduce((n, item) => {
                  const p = products.find((p) => p.id === item.productId);
                  return (
                    n +
                    item.quantity *
                      (item.pack === "package" ? p?.packSize || 0 : 1) *
                      (p?.price || 0)
                  );
                }, 0),
                d.settings.currency,
              )}
            </b>
          </p>
          <Button secondary onClick={start}>
            {u("resume")}
          </Button>
        </Card>
      )}
      <Card title={t("cardUX.salesFilters")} icon={ListFilter} defaultOpen>
        <div className="mb-5 flex flex-wrap items-end gap-4">
          <Field label={p("mode")}>
            <select
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                if (e.target.value === "range") {
                  setFrom(day ?? today);
                  setTo(day ?? today);
                }
              }}
            >
              <option value="day">{p("day")}</option>
              <option value="range">{p("custom")}</option>
            </select>
          </Field>
          {period === "day" ? (
            <Field
              label={p("date")}
              type="date"
              value={day ?? today}
              onChange={(e) => setDay(e.target.value)}
            />
          ) : (
            <>
              <Field
                label={p("from")}
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
              />
              <Field
                label={p("to")}
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
              />
            </>
          )}
          <Button
            secondary
            onClick={() => {
              setToday(localDateKey());
              setDay(null);
              setPeriod("day");
            }}
          >
            {p("today")}
          </Button>
        </div>
        {invalidPeriod && (
          <p
            role="alert"
            className="mb-4 text-sm text-red-700 dark:text-red-400"
          >
            {p("invalid")}
          </p>
        )}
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
              <option value="cancelled">Canceladas</option>
            </select>
          </Field>
        </div>
        <p
          role="status"
          className="mb-3 text-sm text-slate-500 dark:text-slate-300"
        >
          {p("count")}: {rows.length}
        </p>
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
                {formatDateTime(s.date)}
              </Cell>
              <Cell>
                <p>
                  {customers.find((c) => c.id === s.customerId)?.name ||
                    s.customerName ||
                    t("sales.walkIn")}
                </p>
                <div className="mt-1 max-w-80 space-y-1 whitespace-normal text-xs text-slate-500 dark:text-slate-300">
                  {s.items?.length ? (
                    s.items.map((item, index) => (
                      <p key={item.id || index}>
                        {item.product} ({money(item.unitPrice, d.settings.currency, d.settings.locale || "pt-BR")} × {item.quantity} = {money(item.total, d.settings.currency, d.settings.locale || "pt-BR")})
                      </p>
                    ))
                  ) : (
                    <p>{s.product}</p>
                  )}
                </div>
              </Cell>
              <Cell>{money(s.total, d.settings.currency)}</Cell>
              <Cell>
                {s.historical || s.status === "pending" || s.status === "cancelled"
                  ? "—"
                  : money(s.outstanding || 0, d.settings.currency)}
              </Cell>
              <Cell>
                <Badge pending={s.status === "pending" || s.outstanding > 0}>
                  {s.status === "cancelled" ? "Cancelada" : s.historical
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
                    setDetailOrigin("list");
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


