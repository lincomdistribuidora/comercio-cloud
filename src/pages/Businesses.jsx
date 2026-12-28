import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { employeeLoginUrl } from "../domain/employeeAccess.js";
import { Autocomplete } from "../components/Autocomplete";
import { IndustrySetupFields } from "../components/IndustrySetupFields";
import { websiteSuggestions, normalizeIndustries, effectiveModulesForSettings, transportProfileForName } from "../domain/industryCatalog";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Card, Field, Button, Table, Cell } from "../components/ui";

/** Proprietário administra suas empresas e filiais, com operação isolada por unidade. */
export function Businesses({ run, busy, tenantId, onMembershipChanged }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState("company");
  const [error, setError] = useState("");
  const [applicationNotice, setApplicationNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editName, setEditName] = useState("");
  const [editIndustries, setEditIndustries] = useState([]);
  const [editModules, setEditModules] = useState([]);
  const [editTransportProfile, setEditTransportProfile] = useState({ customerType: "operator", country: "Brasil", state: "Espírito Santo", city: "", organizationName: "" });
  const [editCurrency, setEditCurrency] = useState("BRL");
  const [editLocation, setEditLocation] = useState("");
  const [editSalePolicy, setEditSalePolicy] = useState("automatic");
  const [editSponsorEligible, setEditSponsorEligible] = useState(false);
  const [editPromoteOnOrbita, setEditPromoteOnOrbita] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [industries, setIndustries] = useState([]);
  const [modules, setModules] = useState([]);
  const [transportProfile, setTransportProfile] = useState({ customerType: "", country: "Brasil", state: "Espírito Santo", city: "", organizationName: "" });
  const [showCreate, setShowCreate] = useState(false);
  const [promoteOnOrbita, setPromoteOnOrbita] = useState(false);
  const sponsorEligible = rows.some((row) => row.sponsorEligible === true);
  const rowsRequest = useRef(null);

  async function refreshRows(force = false) {
    if (rowsRequest.current) return rowsRequest.current;
    const request = repository.ownedEstablishments(force).then((owned) => {
      setRows(owned);
      return owned;
    }).finally(() => {
      if (rowsRequest.current === request) rowsRequest.current = null;
    });
    rowsRequest.current = request;
    return request;
  }

  useEffect(() => {
    let active = true;
    const load = () => refreshRows(false).catch((e) => { if (active) setError(e.message); });
    const onOwnedUpdate = (event) => { if (active && event.detail?.data) setRows(event.detail.data); };
    window.addEventListener("orbita:owned-updated", onOwnedUpdate);
    void refreshRows(false).catch((e) => { if (active) setError(e.message); });
    const refreshTimer = window.setInterval(load, 5 * 60_000);
    // A elegibilidade é calculada no servidor a partir dos pagamentos confirmados.
    // Atualiza ao voltar da tela de patrocínio/outra aba, sem exigir novo login.
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener("orbita:queue-updated", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("pageshow", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("pageshow", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("orbita:owned-updated", onOwnedUpdate);
      window.removeEventListener("orbita:queue-updated", refreshWhenVisible);
      window.clearInterval(refreshTimer);
    };
  }, [tenantId]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!industries.length || !modules.some(id=>id!=="transport")) {
      setError("Selecione pelo menos um segmento e um módulo disponível.");
      return;
    }
    if (industries.includes("public_transport") && isFirebase) {
      const parentTenantId = kind === "branch" ? new FormData(e.currentTarget).get("parentTenantId") : null;
      setSubmitting(true);
      try {
        await httpsCallable(firebase.functions, "transportEnrollment")({action:"submit", name:businessName.trim(), profile:transportProfileForName(transportProfile,businessName), moduleSelectionVersion:2, modules, parentTenantId});
        setApplicationNotice("Solicitação de transporte enviada. Os módulos serão liberados após aprovação da Órbita.");
        setBusinessName(""); setKind("company"); setPromoteOnOrbita(false); setIndustries([]); setModules([]); setTransportProfile({customerType:"",country:"Brasil",state:"Espírito Santo",city:"",organizationName:""}); setShowCreate(false);
      } catch (cause) { setError(cause.message); }
      finally { setSubmitting(false); }
      return;
    }
    const result = await run("createEstablishment", {
      name: businessName,
      parentTenantId: kind === "branch"
        ? new FormData(e.currentTarget).get("parentTenantId")
        : null,
      sectors: industries,
      moduleSelectionVersion:2, modules: industries.includes("public_transport") ? [...new Set(["transport", ...modules])] : modules,
      siteSuggestions: websiteSuggestions(businessName, industries),
      promoteOnOrbita,
      ...(industries.includes("public_transport") ? { transportProfile:transportProfileForName(transportProfile,businessName) } : {}),
    });
    if (result === false) return;
    try {
      await refreshRows(true);
      setBusinessName("");
      setIndustries([]); setModules([]); setKind("company"); setPromoteOnOrbita(false);
      setShowCreate(false);
    } catch (refreshError) {
      setError(refreshError.message || "Empresa cadastrada, mas não foi possível atualizar a lista.");
    }
  }

  async function startEditing(row) {
    setShowCreate(false);
    setError("");
    try {
      const latestRows = await refreshRows(false);
      row = latestRows.find((item) => item.id === row.id) || row;
    } catch (e) {
      setError(e.message || "Não foi possível atualizar a elegibilidade do patrocínio.");
      return;
    }
    setEditTarget(row);
    setEditName(row.name || "");
    const safeIndustries = normalizeIndustries(row.sectors?.length ? row.sectors : ["distributor"]);
    const selectedIndustries = safeIndustries.length ? safeIndustries : ["distributor"];
    const safeModules = effectiveModulesForSettings({...row, sectors:selectedIndustries});
    setEditIndustries(selectedIndustries);
    setEditModules(safeModules);
    setEditTransportProfile(row.transportProfile || { customerType: "operator", country: "Brasil", state: "Espírito Santo", city: "", organizationName: "" });
    setEditCurrency(row.currency || "BRL");
    setEditLocation(row.location || "");
    setEditSalePolicy(row.salePolicy || "automatic");
    setEditSponsorEligible(row.sponsorEligible === true);
    setEditPromoteOnOrbita(row.sponsorPromotionEnabled === true);
  }

  async function saveEditing(e) {
    e.preventDefault();
    if (!editTarget || !editIndustries.length || !editModules.length) {
      setError("Selecione pelo menos um segmento e um módulo disponível.");
      return;
    }
    if (editPromoteOnOrbita && !editTarget.logoId) {
      setError("Antes de divulgar sua empresa, cadastre e salve a logo dela nas configurações da empresa. Depois volte aqui para ativar a divulgação.");
      return;
    }
    setSavingEdit(true);
    setError("");
    try {
      const result = await run("settings", {
        name: editName.trim(),
        sectors: editIndustries,
        moduleSelectionVersion:2, modules: editModules,
        currency: editCurrency,
        location: editLocation,
        website: editTarget.website || "",
        salePolicy: editSalePolicy,
        promoteOnOrbita: editPromoteOnOrbita,
        transportProfile: transportProfileForName(editTransportProfile,editName),
      }, editTarget.id);
      if (result === false) return;
      const updatedRows = await refreshRows(true);
      const updated = updatedRows.find((row) => row.id === editTarget.id);
      if (!updated) {
        setError("As alterações foram enviadas, mas a empresa não apareceu na lista atualizada. Atualize os dados e confira o cadastro.");
      } else if (updated.sponsorPromotionEnabled !== editPromoteOnOrbita) {
        setError("A empresa foi atualizada, mas a divulgação não foi confirmada pelo servidor. Confira se o patrocínio continua ativo e se a logo está cadastrada; a opção foi mantida aberta para você corrigir.");
      } else {
        setEditTarget(null);
      }
    } catch (e) {
      setError(e.message || "Não foi possível atualizar a empresa.");
    } finally {
      setSavingEdit(false);
    }
  }

  const companies = rows.filter((row) => !row.parentTenantId);

  return (
    <div className="space-y-6">
      {applicationNotice && <p role="status" className="rounded-xl border border-emerald-400 p-3 text-sm">{applicationNotice} <button type="button" className="underline" onClick={() => { setApplicationNotice(""); void onMembershipChanged?.(); void refreshRows(true); }}>Atualizar empresas</button></p>}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {!editTarget && (
        <>
      <div className="flex justify-end">
        <Button type="button" onClick={async () => {
          if (!showCreate) {
            try { await refreshRows(false); }
            catch (e) { setError(e.message || "Não foi possível atualizar a elegibilidade do patrocínio."); return; }
          }
          setShowCreate((open) => !open);
        }}>
          {showCreate ? "Fechar cadastro" : "Cadastrar empresa ou filial"}
        </Button>
      </div>

      {showCreate && (
        <Card defaultOpen title={t("businesses.new")}>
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
                  options={companies.filter((company) => !company.archived).map((company) => ({
                    value: company.id,
                    label: company.name,
                    description: company.id.slice(0, 8),
                  }))}
                />
              </Field>
            )}
            <div className="sm:col-span-3">
              <IndustrySetupFields industries={industries} onIndustriesChange={setIndustries} modules={modules} onModulesChange={setModules} businessName={businessName} showSitePreview={false} showInstagramGuidance={false} transportProfile={transportProfile} onTransportProfileChange={setTransportProfile} />
            </div>
            <fieldset className="sm:col-span-3 rounded-xl border border-cyan-200/40 bg-cyan-50/60 p-4 dark:border-cyan-800 dark:bg-cyan-950/20"><label className="flex items-start gap-3 text-sm font-semibold"><input className="mt-0.5 w-auto" type="checkbox" checked={promoteOnOrbita} disabled={!sponsorEligible || industries.includes("public_transport")} onChange={(e) => setPromoteOnOrbita(e.target.checked)} />Divulgar esta empresa no carrossel da Órbita</label><p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{sponsorEligible ? "Patrocínio ativo: a divulgação poderá ser ativada depois que a logo for cadastrada nas configurações da empresa. A opção começa desmarcada." : "Disponível somente para patrocinadores ativos. A opção começa desmarcada."}</p></fieldset>
            <div className="flex items-end">
              <Button disabled={busy || submitting || !industries.length || !modules.some(id=>id!=="transport")}>
                {busy || submitting ? "Enviando..." : industries.includes("public_transport") ? "Solicitar acesso" : t("save")}
              </Button>
            </div>
          </form>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
            {t("businesses.hint")}
          </p>
        </Card>
      )}
        </>
      )}

      {!editTarget && (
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
                {t(row.parentTenantId ? "businesses.branch" : "businesses.company")}
              </Cell>
              <Cell>
                {rows.find((parent) => parent.id === row.parentTenantId)?.name || "—"}
              </Cell>
              <Cell>{t("plans." + row.plan)}</Cell>
              <Cell>
                <a className="text-brand underline" href={employeeLoginUrl(row.loginPath)}>
                  {row.loginPath}
                </a>
              </Cell>
              <Cell>
                <div className="flex flex-wrap gap-2">
                  {!row.archived && (
                    <Button secondary onClick={() => startEditing(row)}>
                      Editar
                    </Button>
                  )}
                  <Button secondary onClick={() => setArchiveTarget(row)}>
                    {t(row.archived ? "upgrade.reactivate" : "upgrade.archiveCompany")}
                  </Button>
                </div>
              </Cell>
            </tr>
          ))}
        </Table>
      </Card>
      )}

      {editTarget && (
        <>
          <div className="flex justify-start">
            <Button type="button" secondary onClick={() => setEditTarget(null)}>Voltar para empresas</Button>
          </div>
        <Card defaultOpen title={`Editar empresa: ${editTarget.name}`}>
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
              <IndustrySetupFields industries={editIndustries} onIndustriesChange={setEditIndustries} modules={editModules} onModulesChange={setEditModules} businessName={editName} lockTransportType lockTransportSegment transportProfile={editTransportProfile} onTransportProfileChange={setEditTransportProfile} />
            </div>
            <Field label={t("settings.location")} name="editLocation">
              <input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} maxLength={300} />
            </Field>
            {editModules.includes("sales") && (
              <Field label={t("settings.policy")}>
                <select value={editSalePolicy} onChange={(e) => setEditSalePolicy(e.target.value)}>
                  <option value="automatic">{t("settings.automatic")}</option>
                  <option value="approval">{t("settings.approval")}</option>
                </select>
              </Field>
            )}
            <fieldset className="sm:col-span-2 rounded-xl border border-cyan-200/40 bg-cyan-50/60 p-4 dark:border-cyan-800 dark:bg-cyan-950/20"><label className="flex items-start gap-3 text-sm font-semibold"><input className="mt-0.5 w-auto" type="checkbox" checked={editPromoteOnOrbita} disabled={!editSponsorEligible && !editPromoteOnOrbita} onChange={(e) => { if (e.target.checked && !editSponsorEligible) return; setEditPromoteOnOrbita(e.target.checked); }} />Divulgar esta empresa no carrossel da Órbita</label><p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{editSponsorEligible ? "Patrocínio ativo: você pode ativar ou desativar a divulgação quando quiser. Cadastre uma logo para a empresa aparecer no carrossel." : "Disponível somente para patrocinadores ativos. A opção permanece desmarcada por padrão."}</p></fieldset>
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              <Button disabled={savingEdit || busy || !editIndustries.length || !editModules.length}>
                {savingEdit || busy ? "Salvando..." : t("save")}
              </Button>
                          </div>
          </form>
        </Card>
        </>
      )}
      {!editTarget && archiveTarget && (
        <Card title={t("upgrade.archiveCompany")}>
          <p className="mb-3">
            {archiveTarget.name} • {archiveTarget.ownerEmail} • {archiveTarget.id}
          </p>
          <p className="mb-3 text-sm">{t("upgrade.archiveHint")}</p>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const result = await run("archiveEstablishment", {
                id: archiveTarget.id,
                confirmName: new FormData(e.currentTarget).get("confirmName"),
                reactivate: archiveTarget.archived,
              });
              if (result !== false) {
                setArchiveTarget(null);
                try {
                  await refreshRows(true);
                } catch (refreshError) {
                  setError(refreshError.message);
                }
              }
            }}
          >
            <Field name="confirmName" label={t("upgrade.confirmCompany")} required />
            <Button disabled={busy || submitting}>
              {t(archiveTarget.archived ? "upgrade.reactivate" : "upgrade.archiveCompany")}
            </Button>
            <Button type="button" secondary onClick={() => setArchiveTarget(null)}>
              {t("cancel")}
            </Button>
          </form>
        </Card>
      )}


    </div>
  );
}

