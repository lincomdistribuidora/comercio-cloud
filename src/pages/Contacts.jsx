import { ManageItem } from "../components/ManageItem";
import { usePanelBack } from "../application/usePanelBack";
import { useMemo, useState } from "react";
import { useClock } from "../application/useClock";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can } from "../domain/policy";
import { customerSummary } from "../domain/customerAccount";
import { money, form } from "./shared";
import { CustomerAccount } from "./CustomerAccount";
import { BrokerCustomerWorkspace } from "../components/BrokerCustomerWorkspace";
import { buildWhatsAppUrl, FIRST_CONTACT_TEMPLATE } from "../domain/customerRelationship";

const EMPTY_LIST = Object.freeze([]);

const BROKER_STAGES = ["new", "contacted", "qualified", "visit_scheduled", "proposal", "converted", "inactive"];
const dateValue = (value) => {
  if (!value) return 0;
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};
const lastCustomerActivity = (customer) => {
  const interactions = customer.interactions || [];
  const latest = interactions.reduce((max, item) => Math.max(max, dateValue(item.date)), 0);
  return latest || dateValue(customer.updatedAt) || dateValue(customer.createdAt);
};

/** Lista, cadastro e conta do cliente nunca exibem formulários simultaneamente. */
export function Contacts({ data: d, run, busy, type, member, onNewSale, tenantId }) {
  const [showArchived, setShowArchived] = useState(false);
  const { t } = useTranslation();
  const [selected, setSelected] = useState("");
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const settings = d?.settings || {};
  const customerList = Array.isArray(d?.customers) ? d.customers : EMPTY_LIST;
  const supplierList = Array.isArray(d?.suppliers) ? d.suppliers : EMPTY_LIST;
  const safeData = {
    ...(d || {}),
    settings,
    customers: customerList,
    suppliers: supplierList,
    sales: Array.isArray(d?.sales) ? d.sales : EMPTY_LIST,
    customerLedger: Array.isArray(d?.customerLedger) ? d.customerLedger : EMPTY_LIST,
  };
  const alertPreferenceKey = "orbita:broker-alert-days:" + tenantId + ":" + (member?.uid || "user");
  const [alertDays, setAlertDays] = useState(() => Number(window.localStorage.getItem(alertPreferenceKey)) || 7);
  const industries = Array.isArray(settings.sectors)
    ? settings.sectors
    : settings.sector === "distributor"
      ? ["distributor"]
      : settings.sector ? [settings.sector] : [];
  const isBrokerWorkspace = industries.some((sector) => ["real_estate", "real_estate_agent"].includes(sector));
  const selectedCustomer = customerList.find((customer) => customer.id === selected);
  const customers = customerList.filter((customer) => !customer.archived);
  const now = useClock();
  const staleCustomers = customers.filter((customer) => {
    if (["converted", "inactive"].includes(customer.stage)) return false;
    const last = lastCustomerActivity(customer);
    return !last || now - last >= alertDays * 24 * 60 * 60 * 1000;
  });
  const stageCounts = BROKER_STAGES.reduce((result, stage) => {
    result[stage] = customers.filter((customer) => (customer.stage || "new") === stage).length;
    return result;
  }, {});
  const rows = useMemo(() => (type === "customer" ? customerList : supplierList)
    .filter((customer) => showArchived || !customer.archived)
    .filter((customer) => !isBrokerWorkspace || stageFilter === "all" || stageFilter === "attention" || (customer.stage || "new") === stageFilter)
    .filter((customer) => [customer.name, customer.email, customer.phone].join(" ").toLocaleLowerCase().includes(search.toLocaleLowerCase())),
  [type, customerList, supplierList, showArchived, isBrokerWorkspace, stageFilter, search]);

  usePanelBack(() => {
    if (creating) setCreating(false);
    else setSelected("");
  }, creating || !!selected, 10);

  if (type === "customer" && selected) return (
    <div className="space-y-5">
      <Button secondary onClick={() => setSelected("")}>{t("salesUX.backCustomers")}</Button>
      {isBrokerWorkspace ? (
        selectedCustomer ? <BrokerCustomerWorkspace customer={selectedCustomer} tenantId={tenantId} member={member} run={run} busy={busy} /> : <Card>{t("empty")}</Card>
      ) : (
        <CustomerAccount data={d} customerId={selected} member={member} run={run} busy={busy} onNewSale={onNewSale} />
      )}
    </div>
  );

  if (creating) return (
    <Card defaultOpen title={t(type === "customer" ? "contacts.newCustomer" : "contacts.newSupplier")}>
      <form onSubmit={async (event) => {
        event.preventDefault();
        if (await run(type, form(event))) setCreating(false);
      }} className="grid gap-4 sm:grid-cols-3">
        <Field name="name" label={t("name")} required />
        <Field name="email" label={t("email")} type="email" />
        <Field name="phone" label={t("contacts.phone")} />
        <div className="flex gap-3 sm:col-span-3">
          <Button secondary type="button" disabled={busy} onClick={() => setCreating(false)}>{t("close")}</Button>
          <Button disabled={busy}>{t("save")}</Button>
        </div>
      </form>
    </Card>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t(type === "customer" ? "nav.customers" : "nav.suppliers")}</h2>
        {can(member, "sales.create") && <Button onClick={() => setCreating(true)}>{t(type === "customer" ? "contacts.newCustomer" : "contacts.newSupplier")}</Button>}
      </div>

      {isBrokerWorkspace && type === "customer" && (
        <>
          <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
            {[
              ["Clientes na carteira", customers.length],
              ["Novos contatos", stageCounts.new],
              ["Em atendimento", stageCounts.contacted + stageCounts.qualified + stageCounts.visit_scheduled + stageCounts.proposal],
              ["Convertidos", stageCounts.converted],
            ].map(([label, value]) => (
              <Card key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></Card>
            ))}
          </div>
          <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-semibold text-amber-700 dark:text-amber-300">Alertas de acompanhamento</p><p className="mt-1 text-sm text-slate-500">{staleCustomers.length ? staleCustomers.length + " cliente(s) sem interação registrada nos últimos " + alertDays + " dias. Revise a carteira para evitar oportunidades esquecidas." : "Nenhum cliente ultrapassou o prazo configurado de " + alertDays + " dias sem interação."}</p></div>
                <label className="text-sm">Alertar após <select className="ml-2 rounded-lg border p-2" name="alertDays" autoComplete="off" value={alertDays} onChange={(event) => { const value = Number(event.target.value); setAlertDays(value); window.localStorage.setItem(alertPreferenceKey, String(value)); }}><option value={3}>3 dias</option><option value={7}>7 dias</option><option value={14}>14 dias</option><option value={30}>30 dias</option></select></label>
                <Button secondary onClick={() => setStageFilter("attention")}>Ver oportunidades</Button>
              </div>
              {stageFilter === "attention" && <p className="mt-3 text-sm">A lista abaixo está filtrada para clientes que precisam de atenção.</p>}
          </Card>
        </>
      )}

      {member?.role === "owner" && (
        <label className="flex items-center gap-3 text-sm">
          <input className="h-4 w-4" name="showArchived" type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
          {t("management.showArchived")}
        </label>
      )}

      <Card>
        <div className="mb-5 grid gap-3 md:grid-cols-2">
          <Field label={t("salesUX.searchContact")} name="contactSearch" autoComplete="off"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
          {isBrokerWorkspace && type === "customer" && (
            <Field label="Filtrar por etapa">
              <select name="stageFilter" autoComplete="off" value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}>
                <option value="all">Todas as etapas</option>
                <option value="attention">Precisa de atenção (7 dias sem retorno)</option>
                {BROKER_STAGES.map((stage) => <option key={stage} value={stage}>{t("brokerCustomers.stages." + stage)}</option>)}
              </select>
            </Field>
          )}
        </div>
        <Table headers={[
          t("name"),
          ...(!isBrokerWorkspace ? [t("email")] : []),
          t("contacts.phone"),
          ...(type === "customer" ? (isBrokerWorkspace ? [t("brokerCustomers.stage"), "Último contato", t("actions")] : [t("saleFlow.balance"), t("actions")]) : [t("actions")]),
        ]} empty={!rows.length}>
          {rows.filter((customer) => stageFilter !== "attention" || (isBrokerWorkspace && !["converted", "inactive"].includes(customer.stage) && (!lastCustomerActivity(customer) || now - lastCustomerActivity(customer) >= alertDays * 24 * 60 * 60 * 1000))).map((customer) => (
            <tr key={customer.id}>
              <Cell>{customer.name}</Cell>
              {!isBrokerWorkspace && <Cell>{customer.email}</Cell>}
              <Cell>{customer.phone}</Cell>
              {type === "supplier" && <Cell><ManageItem item={customer} collection="suppliers" member={member} run={run} busy={busy} /></Cell>}
              {type === "customer" && (isBrokerWorkspace ? (
                <>
                  <Cell>{t("brokerCustomers.stages." + (customer.stage || "new"))}</Cell>
                  <Cell>{lastCustomerActivity(customer) ? new Date(lastCustomerActivity(customer)).toLocaleDateString("pt-BR") : "Sem registro"}</Cell>
                  <Cell><div className="flex flex-wrap gap-2">
                    <Button secondary onClick={() => setSelected(customer.id)}>Acompanhar</Button>
                    {buildWhatsAppUrl(customer.phone, "") && <Button onClick={() => {
                      const hasStarted = (customer.stage || "new") !== "new" || customer.interactions?.some((item) => item.channel === "whatsapp");
                      const url = buildWhatsAppUrl(customer.phone, hasStarted ? "" : FIRST_CONTACT_TEMPLATE({ name: customer.name }));
                      if (url) window.open(url, "_blank", "noopener,noreferrer");
                    }}>{(customer.stage || "new") === "new" && !customer.interactions?.some((item) => item.channel === "whatsapp") ? t("brokerCustomers.firstMessage") : t("brokerCustomers.openWhatsApp")}</Button>}
                    <ManageItem item={customer} collection="customers" member={member} run={run} busy={busy} />
                  </div></Cell>
                </>
              ) : (
                <>
                  <Cell>{money(customerSummary(safeData, customer.id).balance, settings.currency)}</Cell>
                  <Cell><div className="flex gap-2">
                    <Button secondary onClick={() => setSelected(customer.id)}>{t("saleFlow.statement")}</Button>
                    {can(member, "customers.manage") && !customer.archived && <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="w-auto" checked={customer.allowSellerSelection === true} disabled={busy}
                        onChange={event => run("customerSaleAccess", {customerId:customer.id, allowed:event.target.checked})} />
                      Permitir seleção no PDV do vendedor
                    </label>}
                    <ManageItem item={customer} collection="customers" member={member} run={run} busy={busy} />
                    {can(member, "sales.create") && !customer.archived && <Button secondary onClick={() => onNewSale(customer.id)}>{t("saleFlow.newSale")}</Button>}
                  </div></Cell>
                </>
              ))}
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

