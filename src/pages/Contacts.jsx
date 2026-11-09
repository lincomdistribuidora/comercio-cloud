import { ManageItem } from "../components/ManageItem";
import { usePanelBack } from "../application/usePanelBack";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import { can } from "../domain/policy";
import { customerSummary } from "../domain/customerAccount";
import { money, form } from "./shared";
import { CustomerAccount } from "./CustomerAccount";
import { BrokerCustomerWorkspace } from "../components/BrokerCustomerWorkspace";
import { buildWhatsAppUrl, FIRST_CONTACT_TEMPLATE } from "../domain/customerRelationship";
/** Lista, cadastro e conta do cliente nunca exibem formulários simultaneamente. */
export function Contacts({
  data: d,
  run,
  busy,
  type,
  member,
  onNewSale,
  tenantName,
  tenantId,
}) {
  const [showArchived, setShowArchived] = useState(false);
  const { t } = useTranslation(),
    [selected, setSelected] = useState(""),
    [creating, setCreating] = useState(false),
    [search, setSearch] = useState(""),
    [stageFilter, setStageFilter] = useState("all"),
    [followUpFilter, setFollowUpFilter] = useState("all");
  const industries = d.settings.sectors || (d.settings.sector === "distributor" ? ["distributor"] : [d.settings.sector]);
  const isBrokerWorkspace = industries.some((sector) => ["real_estate", "real_estate_agent"].includes(sector));
  const selectedCustomer = d.customers.find((customer) => customer.id === selected);
  const allRows = (type === "customer" ? d.customers : d.suppliers)
    .filter((c) => showArchived || !c.archived);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const brokerStats = isBrokerWorkspace ? {
    total: allRows.length,
    new: allRows.filter((c) => (c.stage || "new") === "new").length,
    active: allRows.filter((c) => ["contacted", "qualified", "visit_scheduled", "proposal"].includes(c.stage)).length,
    converted: allRows.filter((c) => c.stage === "converted").length,
    conversionRate: allRows.length ? Math.round((allRows.filter((c) => c.stage === "converted").length / allRows.length) * 100) : 0,
    due: allRows.filter((c) => c.followUp?.due && c.followUp.due <= today).length,
  } : null;
  const rows = allRows
    .filter((c) =>
      [c.name, c.email, c.phone]
        .join(" ")
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
    )
    .filter((c) => !isBrokerWorkspace || stageFilter === "all" || (c.stage || "new") === stageFilter)
    .filter((c) => !isBrokerWorkspace || followUpFilter === "all" ||
      (followUpFilter === "scheduled" && !!c.followUp?.due) ||
      (followUpFilter === "due" && !!c.followUp?.due && c.followUp.due <= today) ||
      (followUpFilter === "none" && !c.followUp?.due));
  const followUpAlerts = isBrokerWorkspace
    ? allRows.filter((c) => c.followUp?.due && c.followUp.due <= today).sort((a, b) => a.followUp.due.localeCompare(b.followUp.due)).slice(0, 5)
    : [];
  usePanelBack(
    () => {
      if (creating) setCreating(false);
      else setSelected("");
    },
    creating || !!selected,
    10,
  );
  if (type === "customer" && selected)
    return (
      <div className="space-y-5">
        <Button secondary onClick={() => setSelected("")}>
          {t("salesUX.backCustomers")}
        </Button>
        {isBrokerWorkspace ? (
          selectedCustomer ? (
            <BrokerCustomerWorkspace
              customer={selectedCustomer}
              tenantId={tenantId}
              member={member}
              run={run}
              busy={busy}
            />
          ) : <Card>{t("empty")}</Card>
        ) : (
          <CustomerAccount
            data={d}
            customerId={selected}
            member={member}
            run={run}
            busy={busy}
            onNewSale={onNewSale}
          />
        )}
      </div>
    );
  if (creating)
    return (
      <Card
        title={t(
          type === "customer" ? "contacts.newCustomer" : "contacts.newSupplier",
        )}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run(type, form(e))) setCreating(false);
          }}
          className="grid gap-4 sm:grid-cols-3"
        >
          <Field name="name" label={t("name")} required />
          <Field name="email" label={t("email")} type="email" />
          <Field name="phone" label={t("contacts.phone")} />
          <div className="flex gap-3 sm:col-span-3">
            <Button
              secondary
              type="button"
              disabled={busy}
              onClick={() => setCreating(false)}
            >
              {t("close")}
            </Button>
            <Button disabled={busy}>{t("save")}</Button>
          </div>
        </form>
      </Card>
    );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">
          {t(type === "customer" ? "nav.customers" : "nav.suppliers")}
        </h2>
        {can(member, "sales.create") && (
          <Button onClick={() => setCreating(true)}>
            {t(
              type === "customer"
                ? "contacts.newCustomer"
                : "contacts.newSupplier",
            )}
          </Button>
        )}
      </div>
      {member.role === "owner" && (
        <label className="flex items-center gap-3 text-sm">
          <input
            className="h-4 w-4"
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {t("management.showArchived")}
        </label>
      )}
      {isBrokerWorkspace && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {[
              [t("brokerCustomers.indicators.total"), brokerStats.total],
              [t("brokerCustomers.indicators.new"), brokerStats.new],
              [t("brokerCustomers.indicators.active"), brokerStats.active],
              [t("brokerCustomers.indicators.converted"), brokerStats.converted],
              [t("brokerCustomers.indicators.conversionRate"), brokerStats.conversionRate + "%"],
              [t("brokerCustomers.indicators.followUps"), brokerStats.due],
            ].map(([label, value]) => (
              <Card key={label}>
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
              </Card>
            ))}
          </div>
          {followUpAlerts.length > 0 && (
            <Card title={t("brokerCustomers.alertsTitle")}>
              <p className="mb-3 text-sm text-slate-600">{t("brokerCustomers.alertsHint")}</p>
              <ul className="space-y-2">
                {followUpAlerts.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                    <span><b>{c.name}</b> — {new Date(c.followUp.due + "T12:00:00").toLocaleDateString("pt-BR")}{c.followUp.note ? " · " + c.followUp.note : ""}</span>
                    <Button secondary onClick={() => setSelected(c.id)}>{t("brokerCustomers.openFollowUp")}</Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
      <Card>
        <div className="mb-5 grid gap-3 md:grid-cols-3">
          <Field
            label={t("salesUX.searchContact")}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {isBrokerWorkspace && (
            <>
              <Field label={t("brokerCustomers.filterStage")}>
                <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
                  <option value="all">{t("brokerCustomers.allStages")}</option>
                  {["new", "contacted", "qualified", "visit_scheduled", "proposal", "converted", "inactive"].map((stage) => <option key={stage} value={stage}>{t("brokerCustomers.stages." + stage)}</option>)}
                </select>
              </Field>
              <Field label={t("brokerCustomers.filterFollowUp")}>
                <select className="min-h-11 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 dark:border-slate-700" value={followUpFilter} onChange={(e) => setFollowUpFilter(e.target.value)}>
                  <option value="all">{t("brokerCustomers.allFollowUps")}</option>
                  <option value="due">{t("brokerCustomers.dueFollowUps")}</option>
                  <option value="scheduled">{t("brokerCustomers.scheduledFollowUps")}</option>
                  <option value="none">{t("brokerCustomers.noFollowUp")}</option>
                </select>
              </Field>
            </>
          )}
        </div>
        <Table
          headers={[
            t("name"),
            ...(!isBrokerWorkspace ? [t("email")] : []),
            t("contacts.phone"),
            ...(type === "customer"
              ? (isBrokerWorkspace
                  ? [t("brokerCustomers.stage"), t("actions")]
                  : [t("saleFlow.balance"), t("actions")])
              : [t("actions")]),
          ]}
          empty={!rows.length}
        >
          {rows.map((c) => (
            <tr key={c.id}>
              <Cell>{c.name}</Cell>
              {!isBrokerWorkspace && <Cell>{c.email}</Cell>}
              <Cell>{c.phone}</Cell>
              {type === "supplier" && (
                <Cell>
                  <ManageItem
                    item={c}
                    collection="suppliers"
                    member={member}
                    run={run}
                    busy={busy}
                  />
                </Cell>
              )}
              {type === "customer" && (
                <>
                  {isBrokerWorkspace ? (
                    <>
                      <Cell>{t("brokerCustomers.stages." + (c.stage || "new"))}</Cell>
                      <Cell>
                        <div className="flex flex-wrap gap-2">
                          <Button secondary onClick={() => setSelected(c.id)}>Acompanhar</Button>
                          {(() => {
                            const hasWhatsApp = c.interactions?.some((item) => item.channel === "whatsapp");
                            const url = hasWhatsApp
                              ? buildWhatsAppUrl(c.phone, "")
                              : (c.stage || "new") === "new"
                                ? buildWhatsAppUrl(c.phone, FIRST_CONTACT_TEMPLATE({ name: c.name }))
                                : "";
                            return url ? (
                              <Button onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>
                                {hasWhatsApp ? t("brokerCustomers.openWhatsApp") : t("brokerCustomers.firstMessage")}
                              </Button>
                            ) : null;
                          })()}
                          <ManageItem item={c} collection="customers" member={member} run={run} busy={busy} />
                        </div>
                      </Cell>
                    </>
                  ) : (
                    <>
                      <Cell>{money(customerSummary(d, c.id).balance, d.settings.currency)}</Cell>
                      <Cell>
                        <div className="flex gap-2">
                          <Button secondary onClick={() => setSelected(c.id)}>{t("saleFlow.statement")}</Button>
                          <ManageItem item={c} collection="customers" member={member} run={run} busy={busy} />
                          {can(member, "sales.create") && !c.archived && (
                            <Button secondary onClick={() => onNewSale(c.id)}>{t("saleFlow.newSale")}</Button>
                          )}
                        </div>
                      </Cell>
                    </>
                  )}
                </>
              )}
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
