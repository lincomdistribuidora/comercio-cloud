import { employeeLoginUrl, employeeWhatsAppInvitation } from "../domain/employeeAccess.js";
import { repository } from "../application/repository";
import { usePanelBack } from "../application/usePanelBack";
import { filterPermissionsForModules } from "../domain/industryCatalog";

import { isFirebase as realFirebase } from "../infrastructure/firebase";
import { isMirror } from "../infrastructure/mirrorSession.js";
const isFirebase = realFirebase || isMirror;
import { useEffect, useRef, useState } from "react";
import { X, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, Field, Card, Table, Cell } from "../components/ui";
import {
  can,
  PERMISSIONS,
  rolePermissions,
  cents,
} from "../domain/policy";
import { money, form } from "./shared";
function StorePasswordDialog({ employee, enabled, setEnabled, busy, onSave, onClose, error, t }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} aria-labelledby="store-password-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    className="m-auto w-[min(92vw,32rem)] max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-400/40 bg-surface p-5 text-ink shadow-xl backdrop:bg-black/60">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id="store-password-title" className="text-lg font-semibold">{t("storePassword.title")}</h2>
      <button type="button" disabled={busy} aria-label={t("cancel")} onClick={onClose} className="rounded-lg border border-slate-400/30 p-2 text-red-600 dark:text-red-300"><X size={20}/></button>
    </div>
    <p className="mb-3 break-words text-sm">{employee.name} · {employee.email}</p>
    <form className="space-y-4" onSubmit={onSave}>
      <label className="flex items-center gap-2"><input className="w-auto" type="checkbox" checked={enabled} disabled={busy} onChange={event => setEnabled(event.target.checked)} />{t("storePassword.enable")}</label>
      {enabled && <Field label={t("storePassword.new")} name="storePassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required disabled={busy}/>}
      <p className="text-sm">{t("storePassword.hint")}</p>
      <p className="text-xs text-amber-700 dark:text-amber-300">A senha não será incluída no link ou na mensagem de WhatsApp. Oriente o funcionário a usar a senha combinada por um canal seguro.</p>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button disabled={busy}>{busy ? t("loading") : t("save")}</Button><Button secondary type="button" disabled={busy} onClick={onClose}>{t("cancel")}</Button></div>
    </form>
  </dialog>;
}

/** Funcionário com salário administrativo e capacidades independentes do perfil inicial. */
export function Team({ data: d, member, run, busy, tenantId, onRestored }) {
  const { t } = useTranslation();
  const realEstateEnabled = (d.settings?.sectors || []).some((sector) => ["real_estate", "real_estate_agent"].includes(sector)) && (d.settings?.enabledModules || []).includes("property_management");
  const enabledModules = d.settings?.enabledModules || [];
  const employees = Array.isArray(d?.employees) ? d.employees : [];
  const transportEnabled = (d.settings?.sectors || []).includes("public_transport") && enabledModules.includes("transport");
  const vouchersEnabled = enabledModules.includes("employee_vouchers");
  const availablePermissions = PERMISSIONS.filter(
    (permission) =>
      !(isFirebase && permission === "files.manage") && (
        ["files.manage", "data.import"].includes(permission) ||
        filterPermissionsForModules([permission], enabledModules).length > 0
      ),
  );
  const [accessMessage, setAccessMessage] = useState("");
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const loginUrl = employeeLoginUrl(d.subscription?.storeAccess?.path);
  const [edit, setEdit] = useState(null),
    [role, setRole] = useState("seller"),
    [permissions, setPermissions] = useState(rolePermissions("seller"));
  async function submit(e) {
    e.preventDefault();
    const f = form(e);
    const ok = await run("employee", {
      ...f,
      uid: edit?.uid || "",
      role,
      permissions:permissions.filter(p => availablePermissions.includes(p)),
      salary: cents(f.salary),
      voucherEnabled: f.voucherEnabled === "on",
      voucherLimit: cents(f.voucherLimit || 0),
      settlementFrequency: f.settlementFrequency || "monthly",
      active: f.active === "on",
    });
    if (ok) {
      if (ok.resetEmailFailed) setAccessMessage(t("employeeAccess.resetFailed"));
      setEdit(null);
      setRole("seller");
      setPermissions(filterPermissionsForModules(rolePermissions("seller"), d.settings?.enabledModules));
    }
  }
  usePanelBack(
    () => {
      setEdit(null);
      setRole("seller");
      setPermissions(filterPermissionsForModules(rolePermissions("seller"), d.settings?.enabledModules));
    },
    !!edit,
    10,
  );
  if (!can(member, "employees.manage")) return <Card>{t("denied")}</Card>;
  return (
    <div className="space-y-6">
      {isFirebase && loginUrl && <Card title={t("employeeAccess.linkTitle")} collapsible>
        <p className="mb-3 text-sm">{t("employeeAccess.linkHint")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <a className="break-all text-brand underline" href={loginUrl}>{window.location.origin}{loginUrl}</a>
          <Button secondary type="button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.origin + loginUrl);
              setAccessMessage(t("employeeAccess.copied"));
            } catch { setAccessMessage(t("employeeAccess.copyFailed")); }
          }}>{t("employeeAccess.copy")}</Button>
        </div>
      </Card>}
      {isFirebase && member?.role === "owner" && passwordTarget && <StorePasswordDialog
        employee={passwordTarget} enabled={passwordEnabled} setEnabled={setPasswordEnabled} busy={passwordBusy} error={passwordError} t={t}
        onClose={() => setPasswordTarget(null)} onSave={async event => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          setPasswordBusy(true);
          setPasswordError("");
          setAccessMessage("");
          try {
            await repository.employeePassword(tenantId, passwordTarget.uid || passwordTarget.id, passwordEnabled, formData.get("storePassword"));
            setAccessMessage(t("storePassword.saved"));
            setPasswordTarget(null);
            await onRestored?.();
          } catch { setPasswordError(t("storePassword.failed")); }
          finally { setPasswordBusy(false); }
        }}/>}
      {accessMessage && <p role="status" className="rounded-xl border border-brand p-3 text-sm">{accessMessage}</p>}
      <Card title={t(edit ? "team.edit" : "team.new")} collapsible defaultOpen={!!edit} description="Abra para cadastrar ou editar um integrante da equipe.">
        <form key={edit?.id || "new"} onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label={t("name")}
              name="name"
              autoComplete="name"
              defaultValue={edit?.name}
              required
            />
            <Field
              label={t("email")}
              name="email"
              autoComplete="email"
              type="email"
              defaultValue={edit?.email}
              required={isFirebase && !isMirror}
              readOnly={isFirebase && !!edit && !isMirror}
            />
            {isFirebase && <Field label="WhatsApp do funcionário (opcional)" name="phone" type="tel" autoComplete="tel" defaultValue={edit?.phone || ""} maxLength={50} placeholder="+55 27 99999-9999" />}
            {!isFirebase && (
              <>
                <Field
                  label={t("loginMethods.username")}
                  name="username"
                  defaultValue={edit?.username || ""}
                  minLength={3}
                  maxLength={32}
                  autoComplete="off"
                />
                <Field
                  label={t("loginMethods.phone")}
                  name="phone"
                  autoComplete="tel"
                  defaultValue={edit?.phone || ""}
                  type="tel"
                  placeholder="+5527999999999"
                />
                <Field
                  label={t(
                    edit?.hasLocalPassword
                      ? "localAuth.resetPassword"
                      : "localAuth.initialPassword",
                  )}
                  name="password"
                  type="password"
                  minLength={8}
                  maxLength={128}
                  required={!edit?.hasLocalPassword}
                  autoComplete="new-password"
                />
              </>
            )}
            {!isFirebase && edit && !edit.hasLocalPassword && (
              <p className="rounded-xl bg-amber-50 dark:bg-amber-950 p-3 text-sm text-amber-800 dark:text-amber-200 sm:col-span-3">
                {t("team.passwordNeeded")}
              </p>
            )}
            <Field
              label={t("team.salary")}
              name="salary"
              type="number"
              min="0"
              step="0.01"
              defaultValue={edit ? edit.salary / 100 : 0}
              required
            />
            {vouchersEnabled && <>
              <label className="flex items-center gap-2 text-sm">
                <input className="w-auto" name="voucherEnabled" type="checkbox" defaultChecked={edit?.voucherEnabled === true} />
                {t("employeeVouchers.enable")}
              </label>
              <Field label={t("employeeVouchers.limit")} name="voucherLimit" type="number" min="0" step="0.01" defaultValue={edit ? (edit.voucherLimit || 0) / 100 : 0} />
              <Field label={t("employeeVouchers.frequency")}>
                <select name="settlementFrequency" defaultValue={edit?.settlementFrequency || "monthly"}>
                  <option value="daily">{t("employeeVouchers.frequencies.daily")}</option>
                  <option value="weekly">{t("employeeVouchers.frequencies.weekly")}</option>
                  <option value="biweekly">{t("employeeVouchers.frequencies.biweekly")}</option>
                  <option value="monthly">{t("employeeVouchers.frequencies.monthly")}</option>
                </select>
              </Field>
            </>}
            <Field label={t("team.role")}>
              <select
                name="role"
                autoComplete="off"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setPermissions(filterPermissionsForModules(rolePermissions(e.target.value), d.settings?.enabledModules));
                }}
              >
                <option value="seller">{t("roles.seller")}</option>
                <option value="manager">{t("roles.manager")}</option>
                {realEstateEnabled && <option value="broker">{t("roles.broker")}</option>}{transportEnabled && <><option value="planner">Planejamento · GEPLA</option><option value="scheduler">Escalante</option><option value="dispatcher">Assistente de Tráfego</option><option value="monitor">Videomonitoramento</option><option value="legal">Jurídico</option><option value="inspector">Fiscal</option><option value="maintenance">Manutenção</option><option value="driver">Motorista</option><option value="collector">Cobrador</option></>}
              </select>
            </Field>
            <Field
              label={t("team.notes")}
              name="notes"
              defaultValue={edit?.notes}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                className="w-auto"
                name="active"
                type="checkbox"
                defaultChecked={edit ? edit.active : true}
              />
              {t("team.active")}
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {availablePermissions.map((p) => (
              <label
                key={p}
                className="flex items-center gap-2 rounded-xl border border-slate-100 dark:border-slate-700 p-3 text-sm"
              >
                <input
                  className="w-auto"
                  name="permissions"
                  value={p}
                  type="checkbox"
                  checked={permissions.includes(p)}
                  onChange={(e) =>
                    setPermissions(
                      e.target.checked
                        ? [...permissions, p]
                        : permissions.filter((x) => x !== p),
                    )
                  }
                />
                {({ "transport.admin": "Administrar o tráfego e as diretorias", "transport.staff": "Gerenciar equipe e perfis operacionais", "transport.maintenance": "Manutenção da frota", "transport.plan": "Programar linhas e tipos de dia", "transport.fleet": "Gerenciar frota e tipos de veículo", "transport.shifts": "Gerenciar escalas", "transport.operations": "Operar o tráfego e ocorrências", "transport.attendance": "Gerenciar ponto de trabalho", "transport.communicate": "Publicar comunicados de transporte", "transport.video": "Gerenciar solicitações de imagens", "transport.video.request": "Solicitar imagens (somente próprias)", "transport.legal": "Gerenciar casos jurídicos" })[p] || t("permissions." + p)}
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {t(isFirebase ? "team.hint" : "team.localHint")}
          </p>
          <Button disabled={busy}>{t("save")}</Button>
          {edit && (
            <Button secondary type="button" onClick={() => setEdit(null)}>
              {t("cancel")}
            </Button>
          )}
        </form>
      </Card>
      {member?.role === "owner" && <Card title="Auditoria de operações" collapsible description="Consulte as ações registradas no estabelecimento, com responsável e data.">
        {!(d.audit || []).length ? <p className="text-sm">Nenhuma operação disponível nesta consulta.</p> :
          <div className="space-y-2">{[...(d.audit || [])].sort((a,b) => String(b.date || "").localeCompare(String(a.date || ""))).map(row => {
            const detail = row.detail || {};
            const actor = employees.find(employee => employee.uid === row.actorUid || employee.id === row.actorUid);
            const target = employees.find(employee => employee.uid === detail.targetUid || employee.id === detail.targetUid);
            return <article key={row.id} className="rounded-xl border border-slate-300 p-3 text-sm dark:border-slate-700">
              <p className="font-semibold">{row.action === "saleCancel" ? "Cancelamento de venda" : row.action === "saleEdit" ? "Edição de venda" : row.action === "employee" ? "Alteração de funcionário e acesso" : row.action === "inventoryCount" ? "Conferência de inventário" : row.action === "product" ? "Cadastro ou alteração de produto" : row.action}</p>
              <p>{row.date ? new Date(row.date).toLocaleString("pt-BR") : "Data indisponível"} · Responsável: {actor?.name || row.actorUid}</p>
              {detail.targetUid && <p>Funcionário: {target?.name || detail.targetUid} · Perfil: {detail.role} · {detail.active ? "Ativo" : "Inativo"}</p>}
              {Array.isArray(detail.permissions) && <p className="break-words">Permissões: {detail.permissions.join(", ") || "Nenhuma"}</p>}
              {detail.productId && <p>Produto: {detail.name || detail.productId}{detail.counted != null ? " · Contagem: " + detail.counted : ""}</p>}
              {detail.reason && <p>Motivo: {detail.reason}</p>}
              {detail.saleId && <p>Venda: {detail.saleId}</p>}
            </article>;
          })}</div>}
      </Card>}
      <Card title={t("nav.team")}>
        <Table
          headers={[
            t("name"),
            t("team.role"),
            t("team.salary"),
            t("employeeVouchers.limit"),
            t("statusLabel"),
            t("actions"),
          ]}
          empty={!employees.length}
        >
          {employees.map((e) => {
            const invitation = employeeWhatsAppInvitation(e, d.subscription?.storeAccess?.path, window.location.origin, d.settings?.name);
            return (
            <tr key={e.id}>
              <Cell>
                {e.name}
                <p className="text-xs text-slate-400 dark:text-slate-400">
                  {[e.email, e.username, e.phone].filter(Boolean).join(" · ")}
                </p>
              </Cell>
              <Cell>{({scheduler:"Escalante",dispatcher:"Assistente de Tráfego",monitor:"Videomonitoramento",legal:"Jurídico",inspector:"Fiscal"})[e.role] || t("roles." + e.role)}</Cell>
              <Cell>{money(e.salary, d.settings.currency)}</Cell>
              <Cell>
                {e.voucherEnabled
                  ? <>{money(e.voucherLimit || 0, d.settings.currency)}<p className="text-xs text-slate-500">{t("employeeVouchers.frequencies." + (e.settlementFrequency || "monthly"))}</p></>
                  : t("employeeVouchers.disabled")}
              </Cell>
              <Cell>
                {t(e.active ? "team.active" : "team.inactive")}
                {!isFirebase && (
                  <p
                    className={`mt-1 text-xs ${e.hasLocalPassword ? "text-brand" : "text-amber-700 dark:text-amber-300"}`}
                  >
                    {t(
                      e.hasLocalPassword
                        ? "team.accessReady"
                        : "team.passwordPending",
                    )}
                  </p>
                )}
              </Cell>
              <Cell>
                {isFirebase && member?.role === "owner" && e.email && <Button secondary type="button" onClick={() => {
                  setPasswordTarget(e);
                  setPasswordEnabled(e.storePasswordEnabled === true);
                  setAccessMessage("");
                  setPasswordError("");
                }}>{t("storePassword.title")}</Button>}
                {isFirebase && member?.role === "owner" && invitation && <a href={invitation} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-emerald-500/50 px-3 py-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><MessageCircle size={17}/> Enviar acesso pelo WhatsApp</a>}
                {isFirebase && e.email && <Button secondary type="button" onClick={async () => {
                  try {
                    await repository.resetPassword(e.email);
                    setAccessMessage(t("employeeAccess.resetSent"));
                  } catch { setAccessMessage(t("employeeAccess.resetFailed")); }
                }}>{t("employeeAccess.reset")}</Button>}
                <Button
                  secondary
                  onClick={() => {
                    setEdit(e);
                    setRole(e.role);
                    setPermissions((e.permissions || []).filter(p => availablePermissions.includes(p)));
                  }}
                >
                  {t("edit")}
                </Button>
              </Cell>
            </tr>
          ); })}
        </Table>
      </Card>
    </div>
  );
}

