import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Button, Table, Cell } from "../components/ui";
import { connectLegacyExporter } from "../infrastructure/legacyExportClient";
import { legacyExportConfig, legacyExportError } from "../domain/legacyExport";
/** Tela temporária de leitura do legado; autenticação e dados jamais são incluídos em logs. */
export function LegacyExport({ member, user }) {
  const { t } = useTranslation(),
    f = (k) => t("legacyExport." + k),
    [session, setSession] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [progress, setProgress] = useState({}),
    [result, setResult] = useState(null),
    [notice, setNotice] = useState("");
  const connection = useRef(null),
    controller = useRef(null),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
      connection.current?.close().catch(() => {});
    };
  }, []);
  let configError = "";
  try {
    legacyExportConfig(import.meta.env, window.location.hostname);
  } catch (e) {
    configError = e.message;
  }
  if (!user?.platformAdmin || member.role !== "owner") return <Card>{t("denied")}</Card>;
  async function login(e) {
    e.preventDefault();
    const form = e.currentTarget,
      email = new FormData(form).get("email"),
      password = new FormData(form).get("password");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const client = connection.current || connectLegacyExporter();
      connection.current = client;
      const user = await client.login(email, password);
      form.reset();
      if (alive.current) setSession(user);
    } catch (e) {
      if (alive.current) setError(legacyExportError(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function disconnect() {
    controller.current?.abort();
    setBusy(true);
    setError("");
    try {
      await connection.current?.close();
      connection.current = null;
      setSession(null);
      setResult(null);
      setProgress({});
    } catch (e) {
      setError(legacyExportError(e));
    } finally {
      setBusy(false);
    }
  }
  async function exportData() {
    setError("");
    setNotice("");
    setResult(null);
    setProgress({});
    setBusy(true);
    const abort = new AbortController();
    controller.current = abort;
    try {
      const output = await connection.current.export({
        signal: abort.signal,
        onProgress: ({ collection, count }) => {
          if (alive.current)
            setProgress((p) => ({ ...p, [collection]: count }));
        },
      });
      const blob = new Blob([JSON.stringify(output, null, 2)], {
        type: "application/json",
      });
      if (blob.size > 8 * 1024 * 1024)
        throw Error(
          "O arquivo completo excede 8 MB, limite do importador Firebase. Nenhum arquivo parcial foi disponibilizado; reduza a origem ou adapte os limites antes de migrar.",
        );
      if (alive.current) setResult({ output, blob });
    } catch (e) {
      if (alive.current) setError(legacyExportError(e));
    } finally {
      controller.current = null;
      if (alive.current) setBusy(false);
    }
  }
  function download() {
    const url = URL.createObjectURL(result.blob),
      a = document.createElement("a");
    a.href = url;
    a.download =
      "empresa-completa-" +
      new Date().toISOString().replaceAll(":", "-").slice(0, 19) +
      ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(f("downloaded"));
  }
  return (
    <div className="space-y-5">
      <Card title={f("title")}>
        <p className="mb-3">
          {f("source")}: <b>distribuidora-play-boy</b>
        </p>
        <p className="text-sm">{f("hint")}</p>
        <p className="mt-3 text-sm">{f("cutover")}</p>
      </Card>
      {(configError || error) && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {configError || error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-brand">
          {notice}
        </p>
      )}
      {!session ? (
        <Card title={f("login")}>
          <p className="mb-5 text-sm">{f("loginHint")}</p>
          <form onSubmit={login} className="grid gap-4 sm:grid-cols-2">
            <Field
              name="email"
              label={f("email")}
              type="email"
              autoComplete="off"
              required
            />
            <Field
              name="password"
              label={f("password")}
              type="password"
              autoComplete="off"
              required
            />
            <Button disabled={busy || !!configError}>{f("connect")}</Button>
          </form>
        </Card>
      ) : (
        <Card title={f("ready")}>
          <p className="mb-5">
            {f("connected")}: <b>{session.email}</b>
          </p>
          <div className="mb-5 flex flex-wrap gap-3">
            <Button disabled={busy || !!configError} onClick={exportData}>
              {f("read")}
            </Button>
            <Button secondary disabled={busy} onClick={disconnect}>
              {f("disconnect")}
            </Button>
          </div>
          {busy && (
            <>
              <p role="status" className="my-3">
                {f("reading")}
              </p>
              <Button secondary onClick={() => controller.current?.abort()}>
                {t("cancel")}
              </Button>
            </>
          )}
          {Object.keys(progress).length > 0 && (
            <Table headers={[f("collection"), f("count")]}>
              {["produtos", "clientes", "vendas"].map((key) => (
                <tr key={key}>
                  <Cell>{f(key)}</Cell>
                  <Cell>{progress[key] ?? "—"}</Cell>
                </tr>
              ))}
            </Table>
          )}
          {result && (
            <div className="mt-5 space-y-4">
              <p>{f("complete")}</p>
              <Button onClick={download}>{f("download")}</Button>
              <p className="text-sm">{f("importHint")}</p>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
