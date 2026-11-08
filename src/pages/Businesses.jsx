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
    [editTarget, setEditTarget] = useState(null),
    [editName, setEditName] = useState(""),
    [editIndustries, setEditIndustries] = useState([]),
    [editModules, setEditModules] = useState([]),
    [editCurrency, setEditCurrency] = useState("BRL"),
    [editLocation, setEditLocation] = useState(""),
    [editSalePolicy, setEditSalePolicy] = useState("automatic"),
    [editAllowNegativeStock, setEditAllowNegativeStock] = useState(false),
    [savingEdit, setSavingEdit] = useState(false),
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
  function startEditing(row) {
    setError("");
    setEditTarget(row);
    setEditName(row.name || "");
    setEditIndustries(row.sectors?.length ? row.sectors : ["distributor"]);
    setEditModules(row.enabledModules?.length ? row.enabledModules : ["products", "sales", "stock", "customers", "finance", "website"]);
    setEditCurrency(row.currency || "BRL");
    setEditLocation(row.location || "");
    setEditSalePolicy(row.salePolicy || "automatic");
    setEditAllowNegativeStock(row.allowNegativeStock === true);
  }
  async function saveEditing(e) {
    e.preventDefault();
    if (!editTarget || !editIndustries.length || !editModules.length) {
      setError("Selecione pelo menos um segmento e um módulo disponível.");
      return;
    }
    setSavingEdit(true);
    setError("");
    try {
      await repository.command(editTarget.id, "settings", {
        name: editName,
        sectors: editIndustries,
        modules: editModules,
        currency: editCurrency,
        location: editLocation,
        website: editTarget.website || "",
        salePolicy: editSalePolicy,
        allowNegativeStock: editAllowNegativeStock,
      });
      setRows(await repository.ownedEstablishments());
      setEditTarget(null);
    } catch (e) {
      setError(e.message || "Não foi possível atualizar a empresa.");
    } finally {
      setSavingEdit(false);
    }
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
            placeholder="Insira o nome da sua Empresa"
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
      {editTarget && (
        <Card title={`Editar empresa: ${editTarget.name}`}>
          <form onSubmit={saveEditing} className="grid gap-4 sm:grid-cols-2">
            <Field label={t("name")} name="editName">
              <input value={editName} onChange={(e) => setEditName(e.target.value)} required minLength={2} maxLength={120} placeholder="Insira o nome da sua Empresa" />
            </Field>
            <Field label={t("settings.currency")}>
              <select value={editCurrency} onChange={(e) => setEditCurrency(e.target.value)}>
                <option value="BRL">BRL</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <IndustrySetupFields industries={editIndustries} onIndustriesChange={setEditIndustries} modules={editModules} onModulesChange={setEditModules} businessName={editName} />
            </div>
            <Field label={t("settings.location")} name="editLocation">
              <input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} maxLength={300} />
            </Field>
            <Field label={t("settings.policy")}>
              <select value={editSalePolicy} onChange={(e) => setEditSalePolicy(e.target.value)}>
                <option value="automatic">{t("settings.automatic")}</option>
                <option value="approval">{t("settings.approval")}</option>
              </select>
            </Field>
            <fieldset className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
              <label className="flex items-start gap-3 text-sm font-medium">
                <input className="mt-0.5 w-auto" type="checkbox" checked={editAllowNegativeStock} onChange={(e) => setEditAllowNegativeStock(e.target.checked)} />
                Permitir vendas com estoque insuficiente
              </label>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">Quando ativada, o estoque poderá ficar negativo. Essa opção não emite nota fiscal.</p>
            </fieldset>
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              <Button disabled={savingEdit || busy || !editIndustries.length || !editModules.length}>{savingEdit ? "Salvando..." : t("save")}</Button>
              <Button type="button" secondary onClick={() => setEditTarget(null)}>{t("cancel")}</Button>
            </div>
          </form>
        </Card>
      )}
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
                <div className="flex flex-wrap gap-2">
                  {!row.archived && <Button secondary onClick={() => startEditing(row)}>Editar</Button>}
                  <Button secondary onClick={() => setArchiveTarget(row)}>
                    {t(
                      row.archived
                        ? "upgrade.reactivate"
                        : "upgrade.archiveCompany",
                    )}
                  </Button>
                </div>
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
