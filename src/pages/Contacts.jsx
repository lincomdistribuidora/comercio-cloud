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
    [search, setSearch] = useState("");
  const industries = d.settings.sectors || (d.settings.sector === "distributor" ? ["distributor"] : [d.settings.sector]);
  const isBrokerWorkspace = industries.some((sector) => ["real_estate", "real_estate_agent"].includes(sector));
  const selectedCustomer = d.customers.find((customer) => customer.id === selected);
  const rows = (type === "customer" ? d.customers : d.suppliers)
    .filter((c) => showArchived || !c.archived)
    .filter((c) =>
      [c.name, c.email, c.phone]
        .join(" ")
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
    );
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
      <Card>
        <div className="mb-5">
          <Field
            label={t("salesUX.searchContact")}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
                          {buildWhatsAppUrl(c.phone, FIRST_CONTACT_TEMPLATE({ name: c.name })) && (
                            <Button onClick={() => {
                              const hasWhatsApp = c.interactions?.some((item) => item.channel === "whatsapp");
                              const url = buildWhatsAppUrl(c.phone, hasWhatsApp ? "" : FIRST_CONTACT_TEMPLATE({ name: c.name }));
                              if (url) window.open(url, "_blank", "noopener,noreferrer");
                            }}>{c.interactions?.some((item) => item.channel === "whatsapp") ? t("brokerCustomers.openWhatsApp") : t("brokerCustomers.firstMessage")}</Button>
                          )}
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
