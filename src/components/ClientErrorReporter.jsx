import { useState, useSyncExternalStore } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { Button } from "./ui";
import packageJson from "../../package.json";
import { clearCapturedClientErrors, getCapturedClientErrors, recordClientError, subscribeClientErrors } from "../observability/clientErrors";

const SUPPORT_EMAIL = "yuri.takeo.miyazaki@gmail.com";
const APP_VERSION = packageJson.version;

export function ClientErrorReporter({ tenantId = "", menuOpen = false }) {
  const errors = useSyncExternalStore(subscribeClientErrors, getCapturedClientErrors, getCapturedClientErrors);
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function send(event) {
    event.preventDefault();
    setBusy(true);
    setFeedback("");
    try {
      const { data } = await httpsCallable(firebase.functions, "supportTickets")({
        action: "report_error",
        tenantId,
        description: description.trim().slice(0, 1500),
        diagnostics: {
          page: errors[0]?.page || window.location.hash,
          route: window.location.hash.split("?")[0],
          appVersion: APP_VERSION,
          userAgent: navigator.userAgent,
          occurredAt: new Date().toISOString(),
          errors: errors.map(({ kind, message, stack, componentStack, source, line, column }) =>
            ({ kind, message, stack, componentStack, source, line, column })
          ),
        },
      });
      clearCapturedClientErrors();
      setDescription("");
      setOpen(false);
      setFeedback("Relatório " + data.number + " enviado ao suporte Órbita.");
    } catch (error) {
      recordClientError(error, { kind: "support-submit", page: window.location.hash });
      setFeedback(error?.message || "Não foi possível enviar o relatório. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (menuOpen) return null;

  return <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col items-end">
    {feedback && <p role="status" className="pointer-events-auto mb-2 w-full rounded-lg border border-slate-300 bg-surface p-3 text-sm shadow-lg">{feedback} <a className="ml-1 underline text-brand" href="/#/suporte">Abrir suporte</a></p>}
    {open ? <section className="pointer-events-auto w-full rounded-xl border border-amber-400 bg-surface p-4 text-ink shadow-2xl">
      <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">Reportar problema</h2><p className="mt-1 text-xs text-slate-500">{errors.length ? `${errors.length} erro(s) técnico(s) serão anexados ao chamado.` : "Nenhum erro técnico foi capturado; descreva o problema para abrir o chamado."}</p></div><button type="button" aria-label="Fechar" onClick={() => setOpen(false)}>×</button></div>
      <p className="mt-3 text-xs">Destino fixo do suporte: <strong>{SUPPORT_EMAIL}</strong></p>
      <p className="mt-2 text-xs text-slate-500">O relatório inclui mensagem, página, horário, navegador e stack técnico. Não inclui campos preenchidos, tokens ou dados de sessão.</p>
      <form onSubmit={send} className="mt-3 space-y-3">
        <label className="block text-sm">O que aconteceu?{errors.length ? " (opcional)" : " (obrigatório)"}<textarea required={!errors.length} maxLength={1500} rows={3} value={description} onChange={event => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border bg-transparent p-2"/></label>
        <div className="flex gap-2"><Button disabled={busy || (!errors.length && !description.trim())}>{busy ? "Enviando…" : "Enviar relatório"}</Button><Button type="button" secondary onClick={() => setOpen(false)}>Cancelar</Button></div>
      </form>
    </section> : <Button type="button" style={{ pointerEvents: "auto" }} onClick={() => { setFeedback(""); setOpen(true); }}>{errors.length ? `Reportar erro (${errors.length})` : "Reportar problema"}</Button>}
  </div>;
}
