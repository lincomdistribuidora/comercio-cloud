import { ImportCompany } from "../components/ImportCompany";
import { can } from "../domain/policy";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Card, Field, Button, Table, Cell } from "../components/ui";
/** Proprietário administra suas empresas e filiais, com operação isolada por unidade. */
export function Businesses({ member, run, busy, tenantId, data, tenantName }) {
  const { t } = useTranslation();
  const [importing, setImporting] = useState(false);
  const [rows, setRows] = useState([]),
    [kind, setKind] = useState("company"),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    repository
      .ownedEstablishments()
      .then((rows) => {
        if (active) setRows(rows);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [tenantId]);
  if (member.role !== "owner") return <Card>{t("denied")}</Card>;
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const result = await run("createEstablishment", {
      name: f.name,
      parentTenantId: kind === "branch" ? f.parentTenantId : null,
    });
    if (result) setRows(await repository.ownedEstablishments());
  }
  if (importing)
    return (
      <ImportCompany
        data={data}
        tenantName={tenantName}
        run={run}
        busy={busy}
        onClose={() => setImporting(false)}
      />
    );
  const companies = rows.filter((row) => !row.parentTenantId);
  return (
    <div className="space-y-6">
      {can(member, "data.import") && (
        <Card title={t("companyMigration.title")}>
          <p className="mb-4 text-sm">
            {t("companyMigration.destinationHint", { name: tenantName })}
          </p>
          <Button onClick={() => setImporting(true)}>
            {t("companyMigration.title")}
          </Button>
        </Card>
      )}
      <Card title={t("businesses.new")}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
          <Field label={t("businesses.kind")}>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="company">{t("businesses.company")}</option>
              <option value="branch">{t("businesses.branch")}</option>
            </select>
          </Field>
          <Field
            label={t("name")}
            name="name"
            required
            minLength={2}
            maxLength={120}
          />
          {kind === "branch" && (
            <Field label={t("businesses.parent")}>
              <select name="parentTenantId" required>
                <option value="">{t("select")}</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="flex items-end">
            <Button disabled={busy}>{t("save")}</Button>
          </div>
        </form>
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
          {t("businesses.hint")}
        </p>
        {error && (
          <p role="alert" className="mt-3 text-red-600">
            {error}
          </p>
        )}
      </Card>
      <Card title={t("businesses.list")}>
        <Table
          headers={[
            t("name"),
            t("businesses.kind"),
            t("businesses.parent"),
            t("platform.plan"),
          ]}
          empty={!rows.length}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <Cell>{row.name}</Cell>
              <Cell>
                {t(
                  row.parentTenantId
                    ? "businesses.branch"
                    : "businesses.company",
                )}
              </Cell>
              <Cell>
                {rows.find((parent) => parent.id === row.parentTenantId)
                  ?.name || "—"}
              </Cell>
              <Cell>{t("plans." + row.plan)}</Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
