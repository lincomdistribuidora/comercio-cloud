import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { usePanelBack } from "../application/usePanelBack";
import { prepareCompanyImport } from "../domain/legacyImport";
import { isFirebase } from "../infrastructure/firebase";
import { Card, Field, Button, Table, Cell } from "./ui";
/** Importa o retrato de uma única empresa antiga para a unidade explicitamente selecionada. */
export function ImportCompany({
  data,
  tenantName,
  run,
  busy,
  onClose,
  initialInput,
  targetTenantId,
}) {
  const { t } = useTranslation(),
    f = (k) => t("companyMigration." + k),
    [input, setInput] = useState(null),
    [preview, setPreview] = useState(null),
    [error, setError] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [done, setDone] = useState(false);
  useEffect(() => {
    if (!initialInput) return;
    setInput(initialInput);
    setConfirmed(false);
    setDone(false);
    try {
      setPreview(prepareCompanyImport(initialInput, data));
      setError("");
    } catch (error) {
      setError(error.message);
      setPreview(null);
    }
  }, [initialInput]);
  usePanelBack(onClose, true, 20);
  async function select(e) {
    setError("");
    setPreview(null);
    setInput(null);
    setConfirmed(false);
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) throw Error(t("migration.size"));
      const input = JSON.parse(await file.text());
      setPreview(prepareCompanyImport(input, data));
      setInput(input);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Card title={f("title")}>
      <p className="mb-3">
        {t("migration.destination")}: <b>{tenantName}</b>
      </p>
      <p className="mb-5 text-sm">{f("hint")}</p>
      {isFirebase && <p className="mb-5 text-sm">
        Migração para o Firebase: use um estabelecimento vazio e confira a prévia.
        O arquivo será importado em lotes. Se houver interrupção, selecione exatamente o mesmo JSON para retomar.
        Durante a importação, alterações comerciais ficam bloqueadas.
        Este processo importa produtos, clientes, estoque, saldos e vendas históricas; não transfere contas de acesso nem arquivos.
      </p>}
      {done ? (
        <p role="status" className="my-5 text-brand">
          {f("done")}
        </p>
      ) : (
        <>
          <Field
            label={t("migration.file")}
            disabled={busy}
            type="file"
            accept=".json,application/json"
            onChange={select}
          />
          {error && (
            <p role="alert" className="my-4 text-red-600">
              {error}
            </p>
          )}
          {preview && (
            <div className="my-5 space-y-5">
              <p>
                {t("migration.source")}: <b>{preview.projectId}</b>
              </p>
              <Table
                headers={[
                  f("collection"),
                  f("found"),
                  f("new"),
                  f("skipped"),
                  f("errors"),
                ]}
              >
                {preview.groups.map((g) => (
                  <tr key={g.type}>
                    <Cell>{t("nav." + g.type)}</Cell>
                    <Cell>{g.total}</Cell>
                    <Cell>{g.rows.length}</Cell>
                    <Cell>{g.skipped}</Cell>
                    <Cell>{g.errors.length}</Cell>
                  </tr>
                ))}
              </Table>
              <p className="text-sm">{f("history")}</p>
              {preview.errors.length > 0 && (
                <div role="alert" className="text-red-600">
                  {preview.errors.slice(0, 30).map((e, i) => (
                    <p key={i}>
                      {t("nav." + e.type)} • {e.row}: {e.message}
                    </p>
                  ))}
                  <p>{t("migration.fixErrors")}</p>
                </div>
              )}
              {preview.warnings.length > 0 && (
                <details>
                  <summary>
                    {t("migration.warnings")} ({preview.warnings.length})
                  </summary>
                  {preview.warnings.slice(0, 50).map((w, i) => (
                    <p key={i} className="text-sm">
                      {w}
                    </p>
                  ))}
                </details>
              )}
              <label className="flex items-start gap-3 text-sm">
                <input
                  className="h-4 w-4 shrink-0"
                  type="checkbox"
                  checked={confirmed}
                  disabled={busy}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                {f("confirm")}
              </label>
              <Button
                disabled={
                  busy ||
                  !confirmed ||
                  !!preview.errors.length ||
                  (!preview.ready && !isFirebase)
                }
                onClick={async () => {
                  if (await run("importCompany", { input }, targetTenantId)) {
                    setDone(true);
                  }
                }}
              >
                {t("migration.apply")}
              </Button>
              {busy && <p role="status">Importando. Aguarde a conclusão; em caso de falha, retome com o mesmo arquivo.</p>}
            </div>
          )}
        </>
      )}
      <div className="mt-5">
        <Button secondary disabled={busy} onClick={onClose}>
          {t("close")}
        </Button>
      </div>
    </Card>
  );
}
