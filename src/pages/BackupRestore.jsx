import { ImportCompany } from "../components/ImportCompany";
import { DataCleanup } from "../components/DataCleanup";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { backupService } from "../application/backupService";
import { usePanelBack } from "../application/usePanelBack";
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
    [media, setMedia] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [preview, setPreview] = useState(null),
    [confirmation, setConfirmation] = useState("");
  usePanelBack(
    () => {
      setPreview(null);
      setTab("export");
    },
    tab === "restore" || tab === "cleanup",
    10,
  );
  if (member.role !== "owner") return <Card>{t("denied")}</Card>;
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
  if (preview?.kind === "legacy" && !user?.platformAdmin) return <Card>{t("denied")}</Card>;
  if (preview?.kind === "legacy")
    return (
      <div className="space-y-5">
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          {f("legacyDetected")}
        </p>
        <ImportCompany
          key={tenantId}
          initialInput={preview.input}
          data={data}
          tenantName={tenantName}
          run={run}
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
                  .filter(([, v]) => Array.isArray(v))
                  .map(([key, rows]) => (
                    <tr key={key}>
                      <Cell>
                        {t("backup.collections." + key, { defaultValue: key })}
                      </Cell>
                      <Cell>{rows.length}</Cell>
                    </tr>
                  ))}
              </Table>
              <p>
                {preview.mediaIncluded
                  ? f("replaceMedia") + " " + preview.media.length
                  : f("keepMedia")}
              </p>
              <p className="text-sm">{f("credentials")}</p>
              <Field
                label={f("confirmation") + " " + tenantName}
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
              <Button
                disabled={busy || confirmation !== tenantName}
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
