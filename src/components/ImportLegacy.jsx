import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Button, Table, Cell } from "./ui";
import { prepareLegacyImport } from "../domain/legacyImport";
import { money } from "../pages/shared";
import { usePanelBack } from "../application/usePanelBack";
/** Seleção → prévia → confirmação, sempre restrita à unidade atualmente aberta. */
export function ImportLegacy({ data, type, run, busy, onClose, tenantName }) {
  const { t } = useTranslation(),
    f = (k, values) => t("migration." + k, values),
    [input, setInput] = useState(null),
    [preview, setPreview] = useState(null),
    [error, setError] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [done, setDone] = useState(false);
  usePanelBack(onClose, true, 20);
  async function select(e) {
    setError("");
    setInput(null);
    setPreview(null);
    setConfirmed(false);
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) throw Error(f("size"));
      const parsed = JSON.parse(await file.text());
      setPreview(prepareLegacyImport(parsed, type, data[type]));
      setInput(parsed);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Card title={f("title")}>
      <p className="mb-4 text-sm">
        {f("destination")}: <b>{tenantName}</b> • {t("nav." + type)}
      </p>
      <p className="mb-5 text-sm">{f("hint")}</p>
      {!done ? (
        <>
          <Field
            label={f("file")}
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
            <div className="my-5 space-y-4">
              <p>
                {f("counts", {
                  total: preview.total,
                  ready: preview.rows.length,
                  skipped: preview.skipped,
                  errors: preview.errors.length,
                })}
              </p>
              <p>
                {f("source")}: {preview.projectId}
              </p>
              {preview.errors.length > 0 && (
                <div role="alert" className="text-red-600">
                  {preview.errors.slice(0, 20).map((e, n) => (
                    <p key={n}>
                      {e.row}: {e.message}
                    </p>
                  ))}
                  <p>{f("fixErrors")}</p>
                </div>
              )}
              {preview.warnings.length > 0 && (
                <details>
                  <summary>
                    {f("warnings")} ({preview.warnings.length})
                  </summary>
                  {preview.warnings.slice(0, 30).map((w, i) => (
                    <p key={i} className="text-sm">
                      {w}
                    </p>
                  ))}
                </details>
              )}
              <Table
                headers={[
                  t("name"),
                  type === "products" ? t("nav.stock") : f("balance"),
                  type === "products" ? t("products.price") : t("email"),
                ]}
                empty={!preview.rows.length}
              >
                {preview.rows.slice(0, 30).map((r, i) => (
                  <tr key={i}>
                    <Cell>{r.name}</Cell>
                    <Cell>
                      {type === "products"
                        ? r.stock
                        : money(r.openingBalance, data.settings.currency)}
                    </Cell>
                    <Cell>
                      {type === "products"
                        ? money(r.price, data.settings.currency)
                        : r.email}
                    </Cell>
                  </tr>
                ))}
              </Table>
              <p className="text-xs">{f("previewLimit")}</p>
              <label className="flex items-start gap-3 text-sm">
                <input
                  className="h-4 w-4 shrink-0"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                {f("confirm")}
              </label>
              <Button
                disabled={
                  busy ||
                  !confirmed ||
                  !!preview.errors.length ||
                  !preview.rows.length
                }
                onClick={async () => {
                  if (await run("importLegacy", { type, input })) {
                    setDone(true);
                  }
                }}
              >
                {f("apply")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <p role="status" className="my-5 text-brand">
          {f("done")}
        </p>
      )}
      <div className="mt-5">
        <Button secondary disabled={busy} onClick={onClose}>
          {t("close")}
        </Button>
      </div>
    </Card>
  );
}
