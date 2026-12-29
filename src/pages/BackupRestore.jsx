import { ImportCompany } from "../components/ImportCompany";
import { DataCleanup } from "../components/DataCleanup";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { backupService } from "../application/backupService";
import { usePanelBack } from "../application/usePanelBack";
import { repository } from "../application/repository";
import { useEffect } from "react";
import { DeviceSyncPanel } from "../components/DeviceSyncPanel";
import { isFirebase } from "../infrastructure/firebase";
/** Exportação seletiva e restauração conferida, exclusivas do dono da unidade atual. */
export function BackupRestore({
  tenantId,
  tenantName,
  user,
  member,
  onRestored,
  data,
  run,
}) {
  const { t } = useTranslation(),
    f = (k) => t("backup." + k),
    [tab, setTab] = useState("export"),
    [format, setFormat] = useState("zip"),
    [json, setJSON] = useState(true),
    [csv, setCSV] = useState(true),
    [media, setMedia] = useState(!isFirebase),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [preview, setPreview] = useState(null),
    [confirmation, setConfirmation] = useState(""),
    [platformTenants, setPlatformTenants] = useState([]),
    [targetTenantId, setTargetTenantId] = useState(tenantId);
  const platformAdmin = user?.platformAdmin === true;
  useEffect(() => {
    const timer = window.setTimeout(() => setTargetTenantId(tenantId), 0);
    return () => window.clearTimeout(timer);
  }, [tenantId]);
  useEffect(() => {
    if (!platformAdmin) return;
    repository.platform().then(setPlatformTenants).catch((e) => setError(e.message));
  }, [platformAdmin]);
  usePanelBack(
    () => {
      setPreview(null);
      setTab("export");
    },
    tab === "restore" || tab === "cleanup",
    10,
  );
  if (member?.role !== "owner" && !platformAdmin)
    return <DeviceSyncPanel uid={user?.uid} tenantId={tenantId} owner={false} />;
  async function exportFile() {
    setBusy(true);
    setError("");
    try {
      const { blob, name } = await backupService.create(tenantId, {
          format,
          json,
          csv,
          includeMedia: media,
        }),
        url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(f("exported"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (preview?.kind === "legacy" && member?.role !== "owner" && !platformAdmin) return <Card>{t("denied")}</Card>;
  if (preview?.kind === "legacy")
    return (
      <div className="space-y-5">
        {platformAdmin && (
          <Card title="Destino da migração">
            <p className="mb-3 text-sm">Selecione a empresa que receberá os dados históricos. A importação só será aceita se o destino estiver vazio.</p>
            <Field label="Empresa de destino">
              <select className="w-full" value={targetTenantId} onChange={(e) => setTargetTenantId(e.target.value)}>
                {platformTenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name} · {tenant.id}</option>)}
              </select>
            </Field>
          </Card>
        )}
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          {f("legacyDetected")}
        </p>
        <ImportCompany
          key={targetTenantId}
          initialInput={preview.input}
          data={platformAdmin ? { products: [], customers: [], sales: [] } : data}
          tenantName={platformAdmin ? (platformTenants.find((x) => x.id === targetTenantId)?.name || tenantName) : tenantName}
          targetTenantId={platformAdmin ? targetTenantId : tenantId}
          run={(action, payload, target) => run(action, payload, target || tenantId)}
          busy={busy}
          onClose={() => {
            setPreview(null);
            setError("");
          }}
        />
      </div>
    );
  return (
    <div className="space-y-5">
      <DeviceSyncPanel key={user?.uid + ":" + tenantId} uid={user?.uid} tenantId={tenantId} owner={member?.role === "owner"} />
      <p>
        {f("unit")}: <b>{tenantName}</b>
      </p>
      {data.settings?.legacyMigration && <p role="status" className="rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">
        Migração do sistema antigo: {data.settings.legacyMigration.status === "completed" ? "concluída" : "em andamento — selecione o mesmo JSON em Restaurar para retomar"}.
        {" "}{data.settings.legacyMigration.cursor}/{data.settings.legacyMigration.total} documentos gravados.
        {" "}Os indicadores financeiros da visão geral consideram o histórico completo; as listas operacionais exibem registros recentes para manter o carregamento rápido.
      </p>}
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={busy}
          secondary={tab !== "export"}
          onClick={() => {
            setTab("export");
            setNotice("");
          }}
        >
          {f("export")}
        </Button>
        <Button
          disabled={busy}
          secondary={tab !== "restore"}
          onClick={() => {
            setTab("restore");
            setNotice("");
          }}
        >
          {f("restore")}
        </Button>
        <Button
          disabled={busy}
          secondary={tab !== "cleanup"}
          onClick={() => {
            setTab("cleanup");
            setNotice("");
            setError("");
          }}
        >
          Limpar dados
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-brand">
          {notice}
        </p>
      )}
      {tab === "cleanup" ? (
        <DataCleanup tenantId={tenantId} tenantName={tenantName} run={run} onComplete={onRestored} />
      ) : tab === "export" ? (
        <Card title={f("choose")}>
          <Field label={f("format")}>
            <select
              disabled={busy}
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option value="zip">ZIP</option>
              <option value="json">JSON</option>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="csv">CSV (tabelas em ZIP)</option>
            </select>
          </Field>
          {format === "zip" && (
            <div className="my-5 space-y-3">
              {[
                [json, setJSON, "json"],
                [csv, setCSV, "csv"],
                [media, setMedia, "media"],
              ].map(([checked, set, key]) => (
                <label key={key} className="flex items-center gap-3">
                  <input
                    className="h-4 w-4 shrink-0"
                    type="checkbox"
                    checked={checked}
                    disabled={busy}
                    onChange={(e) => set(e.target.checked)}
                  />
                  {f(key)}
                </label>
              ))}
            </div>
          )}
          <p className="my-5 text-sm">{f("formatHint")}</p>
          {isFirebase && <p className="mb-4 text-sm">{f("cloudCoverage")}</p>}
          <p className="mb-5 text-sm">{f("credentials")}</p>
          <Button
            disabled={busy || (format === "zip" && !json && !csv && !media)}
            onClick={exportFile}
          >
            {f("download")}
          </Button>
        </Card>
      ) : (
        <Card title={f("restoreTitle")}>
          <p className="mb-5 text-sm">{f("restoreHint")}</p>
          {isFirebase && <p role="status" className="mb-4 text-sm">{f("cloudRestoreUnavailable")}</p>}
          <Field
            label={f("file")}
            type="file"
            accept=".json,.zip"
            disabled={busy}
            onChange={async (e) => {
              setError("");
              setPreview(null);
              setConfirmation("");
              try {
                if (e.target.files[0])
                  setPreview(await backupService.preview(e.target.files[0]));
              } catch (e) {
                setError(e.message);
              }
            }}
          />
          {preview && (
            <div className="mt-5 space-y-5">
              <p>
                {f("source")}: <b>{preview.backup.source?.name || "—"}</b> •{" "}
                {new Date(preview.backup.createdAt).toLocaleString("pt-BR")}
              </p>
              <Table headers={[f("collection"), f("count")]}>
                {Object.entries(preview.backup.data)
                  .filter(([key, v]) => key !== "specializedGroups" && Array.isArray(v))
                  .map(([key, rows]) => (
                    <tr key={key}>
                      <Cell>
                        {t("backup.collections." + key, { defaultValue: key })}
                      </Cell>
                      <Cell>{rows.length}</Cell>
                    </tr>
                  ))}
                {(preview.backup.data.specializedGroups || []).map(group => <tr key={group.group}><Cell>{t("backup.specialized." + group.group)}</Cell><Cell>{group.records.length}</Cell></tr>)}
              </Table>
              <p>
                {preview.mediaIncluded
                  ? f("replaceMedia") + " " + preview.media.length
                  : f("keepMedia")}
              </p>
              <p className="text-sm">{f("credentials")}</p>
              {!isFirebase && ["firebase-manual","firebase-device"].includes(preview.backup.source?.scope) && <p role="status" className="text-sm">{f("cloudRestoreUnavailable")}</p>}
              <Field
                label={f("confirmation") + " " + tenantName}
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
              <Button
                disabled={busy || confirmation !== tenantName || isFirebase || ["firebase-manual","firebase-device"].includes(preview.backup.source?.scope)}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await backupService.restore(tenantId, preview);
                    await onRestored();
                    setPreview(null);
                    setNotice(f("restored"));
                  } catch (e) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {f("confirmRestore")}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}


