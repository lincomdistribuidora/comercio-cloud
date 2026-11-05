import { Autocomplete } from "../components/Autocomplete";
import { PlanCatalog } from "../components/PlanCatalog";
import { PLANS } from "../domain/plans";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { isFirebase } from "../infrastructure/firebase";
/** Painel global do operador: não confunde propriedade da loja com administração da plataforma. */
export function Platform({ user, run, busy }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState([]),
    [error, setError] = useState("");
  async function reload() {
    try {
      setRows(await repository.platform());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (user.platformAdmin) reload();
  }, [user.uid]);
  if (!user.platformAdmin) return <Card>{t("denied")}</Card>;
  return (
    <div className="space-y-6">
      <a href="/planos" className="block text-brand">Configurar planos e valores</a>
      <Card title={t("platform.title")}>
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">
          {t("platform.hint")}
        </p>
        <p className="mb-4 text-sm">
          <b>{t("email")}:</b> {user.email}
        </p>
        <Button secondary onClick={reload}>
          {t("refresh")}
        </Button>
        {error && (
          <p role="alert" className="mt-4 text-red-600">
            {error}
          </p>
        )}
      </Card>
      {!isFirebase && (
        <Card title={t("platform.newStore")}>
          <form
            className="flex flex-wrap items-end gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const name = new FormData(e.currentTarget).get("name");
              if (await run("onboard", { name })) reload();
            }}
          >
            <Field
              name="name"
              label={t("settings.name")}
              required
              minLength={2}
            />
            <Button disabled={busy}>{t("onboard.create")}</Button>
          </form>
        </Card>
      )}
      <Card title={t("subscriptions.title")}>
        <p className="mb-5 text-sm">{t("subscriptions.localNotice")}</p>
        <PlanCatalog />
        {!isFirebase && (
          <form
            className="mt-6 grid gap-4 sm:grid-cols-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              if (await run("setPlan", values)) reload();
            }}
          >
            <Field label={t("subscriptions.account")}>
              <Autocomplete
                name="tenantId"
                required
                options={rows.map((row) => ({
                  value: row.id,
                  label: row.name,
                  description: row.id.slice(0, 8),
                }))}
              />
            </Field>
            <Field label={t("platform.plan")}>
              <select name="plan">
                {Object.keys(PLANS).map((id) => (
                  <option key={id} value={id}>
                    {t("plans." + id)}
                  </option>
                ))}
              </select>
            </Field>
            <Button disabled={busy}>{t("subscriptions.applyTest")}</Button>
          </form>
        )}
        <p className="mt-4 text-sm">{t("subscriptions.scope")}</p>
        <p className="mt-3 text-sm">{t("subscriptions.aiNotice")}</p>
      </Card>
      <Card title={t("platform.stores")}>
        <Table
          headers={[
            t("settings.name"),
            t("platform.plan"),
            t("nav.team"),
            t("usage.commands"),
            t("usage.writes"),
          ]}
          empty={!rows.length}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <Cell>{row.name}</Cell>
              <Cell>{t("plans." + row.plan)}</Cell>
              <Cell>{row.employees ?? "—"}</Cell>
              <Cell>{row.commands || 0}</Cell>
              <Cell>{row.writes || 0}</Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
