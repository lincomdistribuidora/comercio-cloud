import { collectSyncDiagnostics } from "../application/syncDiagnostics.js";
import { repository } from "../application/repository";
import { useState, useSyncExternalStore } from "react";
import { Wrench } from "lucide-react";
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
      const uid = repository.currentUid?.();
      const sync = uid && tenantId ? await collectSyncDiagnostics(uid, tenantId) : null;
      if (uid && repository.currentUid?.() !== uid) throw Error("A sessão mudou.");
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
          ...(sync ? { sync } : {}),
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
      <p className="mt-2 text-xs text-slate-500">O relatório inclui mensagem, página, horário, navegador, stack técnico e contagens/códigos de sincronização, quando houver empresa selecionada. Não inclui campos preenchidos, tokens ou dados de sessão.</p>
      <form onSubmit={send} className="mt-3 space-y-3">
        <label className="block text-sm">O que aconteceu?{errors.length ? " (opcional)" : " (obrigatório)"}<textarea required={!errors.length} maxLength={1500} rows={3} value={description} onChange={event => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border bg-transparent p-2"/></label>
        <div className="flex gap-2"><Button disabled={busy || (!errors.length && !description.trim())}>{busy ? "Enviando…" : "Enviar relatório"}</Button><Button type="button" secondary onClick={() => setOpen(false)}>Cancelar</Button></div>
      </form>
    </section> : <button
      type="button"
      aria-label={errors.length ? `Reportar problema. ${errors.length} erro(s) detectado(s)` : "Reportar problema"}
      title="Reportar problema"
      onClick={() => { setFeedback(""); setOpen(true); }}
      className="group pointer-events-auto relative flex h-12 w-12 items-center justify-start overflow-visible rounded-full bg-brand px-3 text-white shadow-lg transition-[width] duration-200 hover:w-48 focus-visible:w-48 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <Wrench size={20} className="shrink-0" aria-hidden="true" />
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold opacity-0 transition-all duration-200 group-hover:ml-2 group-hover:max-w-40 group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:max-w-40 group-focus-visible:opacity-100">
        Reportar problema
      </span>
      {errors.length > 0 && (
        <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-surface bg-rose-600 px-1 text-[10px] font-bold leading-none text-white">
          {errors.length > 99 ? "99+" : errors.length}
        </span>
      )}
    </button>}
  </div>;
}
