import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { fileService } from "../application/fileService";
import { can } from "../domain/policy.js";
import { Card, Button, Field, Table, Cell } from "../components/ui";
/** Arquivos de desenvolvimento: blobs no IndexedDB, separados por estabelecimento. */
export function Files({ tenantId, member }) {
  const { t } = useTranslation();
  const [rowsState, setRowsState] = useState({ tenantId, rows: [] }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const rows = rowsState.tenantId === tenantId ? rowsState.rows : [];
  async function refresh() {
    setRowsState({ tenantId, rows: await fileService.list(tenantId) });
  }
  useEffect(() => {
    let active = true;
    fileService
      .list(tenantId)
      .then((rows) => {
        if (active) setRowsState({ tenantId, rows });
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [tenantId]);
  async function upload(e) {
    e.preventDefault();
    const el = e.currentTarget,
      file = new FormData(el).get("file");
    setBusy(true);
    setError("");
    try {
      await fileService.upload(tenantId, file);
      await refresh();
      el.reset();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function download(row) {
    try {
      const blob = await fileService.download(tenantId, row.id);
      if (!blob) throw new Error(t("files.missing"));
      const url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = row.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message);
    }
  }
  async function remove(row) {
    if (!confirm(t("files.confirmDelete"))) return;
    setBusy(true);
    try {
      await fileService.remove(tenantId, row.id);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!can(member, "files.manage")) return <Card>{t("denied")}</Card>;
  return (
    <div className="space-y-6">
      <Card title={t("files.title")}>
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">
          {t("files.hint")}
        </p>
        <form className="flex flex-wrap items-end gap-4" onSubmit={upload}>
          <Field
            name="file"
            type="file"
            label={t("files.choose")}
            accept="image/png,image/jpeg,image/webp,application/pdf,text/plain"
            required
          />
          <Button disabled={busy}>{t("files.upload")}</Button>
        </form>
        {error && (
          <p
            role="alert"
            className="mt-4 text-sm text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}
      </Card>
      <Card title={t("files.list")}>
        <Table
          headers={[t("name"), t("files.size"), t("date"), t("actions")]}
          empty={!rows.length}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <Cell>{row.name}</Cell>
              <Cell>{(row.size / 1024).toFixed(1)} KB</Cell>
              <Cell>{new Date(row.date).toLocaleDateString("pt-BR")}</Cell>
              <Cell>
                <div className="flex gap-2">
                  <Button
                    secondary
                    disabled={busy}
                    onClick={() => download(row)}
                  >
                    {t("files.download")}
                  </Button>
                  <Button secondary disabled={busy} onClick={() => remove(row)}>
                    {t("files.delete")}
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
