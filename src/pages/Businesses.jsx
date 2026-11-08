import { Autocomplete } from "../components/Autocomplete";
import { IndustrySetupFields } from "../components/IndustrySetupFields";
import { websiteSuggestions } from "../domain/industryCatalog";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Card, Field, Button, Table, Cell } from "../components/ui";
/** Proprietário administra suas empresas e filiais, com operação isolada por unidade. */
export function Businesses({ run, busy, tenantId }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState([]),
    [kind, setKind] = useState("company"),
    [error, setError] = useState(""),
    [archiveTarget, setArchiveTarget] = useState(null),
    [businessName, setBusinessName] = useState(""),
    [industries, setIndustries] = useState(["distributor"]),
    [modules, setModules] = useState(["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "menus"]);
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
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (!industries.length) { setError("Selecione pelo menos um segmento disponível."); return; }
    const result = await run("createEstablishment", {
      name: businessName,
      parentTenantId: kind === "branch" ? f.parentTenantId : null,
      sectors: industries,
      modules,
      siteSuggestions: websiteSuggestions(businessName, industries),
    });
    if (result) setRows(await repository.ownedEstablishments());
  }
  const companies = rows.filter((row) => !row.parentTenantId);
  return (
    <div className="space-y-6">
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
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
          />
          {kind === "branch" && (
            <Field label={t("businesses.parent")}>
              <Autocomplete
                name="parentTenantId"
                required
                options={companies
                  .filter((c) => !c.archived)
                  .map((c) => ({
                    value: c.id,
                    label: c.name,
                    description: c.id.slice(0, 8),
                  }))}
              />
            </Field>
          )}
          <div className="sm:col-span-3">
            <IndustrySetupFields industries={industries} onIndustriesChange={setIndustries} modules={modules} onModulesChange={setModules} businessName={businessName} />
          </div>
          <div className="flex items-end">
            <Button disabled={busy || !industries.length}>{t("save")}</Button>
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
      {archiveTarget && (
        <Card title={t("upgrade.archiveCompany")}>
          <p className="mb-3">
            {archiveTarget.name} • {archiveTarget.ownerEmail} •{" "}
            {archiveTarget.id}
          </p>
          <p className="mb-3 text-sm">{t("upgrade.archiveHint")}</p>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run("archiveEstablishment", {
                  id: archiveTarget.id,
                  confirmName: new FormData(e.currentTarget).get("confirmName"),
                  reactivate: archiveTarget.archived,
                })
              ) {
                setArchiveTarget(null);
                setRows(await repository.ownedEstablishments());
              }
            }}
          >
            <Field
              name="confirmName"
              label={t("upgrade.confirmCompany")}
              required
            />
            <Button disabled={busy}>
              {t(
                archiveTarget.archived
                  ? "upgrade.reactivate"
                  : "upgrade.archiveCompany",
              )}
            </Button>
            <Button
              type="button"
              secondary
              onClick={() => setArchiveTarget(null)}
            >
              {t("cancel")}
            </Button>
          </form>
        </Card>
      )}
      <Card title={t("businesses.list")}>
        <Table
          headers={[
            t("name"),
            t("businesses.kind"),
            t("businesses.parent"),
            t("platform.plan"),
            t("upgrade.employeeLink"),
            t("actions"),
          ]}
          empty={!rows.length}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <Cell>
                {row.name}
                <p className="text-xs">
                  {row.ownerEmail} •{" "}
                  {row.archived ? t("upgrade.archived") : row.id.slice(0, 8)}
                </p>
              </Cell>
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
              <Cell>
                <a className="text-brand underline" href={row.loginPath}>
                  {row.loginPath}
                </a>
              </Cell>
              <Cell>
                <Button secondary onClick={() => setArchiveTarget(row)}>
                  {t(
                    row.archived
                      ? "upgrade.reactivate"
                      : "upgrade.archiveCompany",
                  )}
                </Button>
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
