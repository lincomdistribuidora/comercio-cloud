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
/** Cadastros básicos independentes para clientes e fornecedores. */
export function Contacts({ data: d, run, busy, type }) {
  const { t } = useTranslation();
  const rows = type === "customer" ? d.customers : d.suppliers;
  return (
    <div className="space-y-6">
      <Card
        title={t(
          type === "customer" ? "contacts.newCustomer" : "contacts.newSupplier",
        )}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const el = e.currentTarget;
            if (await run(type, form(e))) el.reset();
          }}
          className="grid gap-4 sm:grid-cols-3"
        >
          <Field name="name" label={t("name")} required />
          <Field name="email" label={t("email")} type="email" />
          <Field name="phone" label={t("contacts.phone")} />
          <Button disabled={busy}>{t("save")}</Button>
        </form>
      </Card>
      <Card>
        <Table
          headers={[t("name"), t("email"), t("contacts.phone")]}
          empty={!rows.length}
        >
          {rows.map((c) => (
            <tr key={c.id}>
              <Cell>{c.name}</Cell>
              <Cell>{c.email}</Cell>
              <Cell>{c.phone}</Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
