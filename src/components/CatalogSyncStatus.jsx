import { useState } from "react";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";

const dateLabel = value => value
  ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(value))
  : "Ainda não confirmada";

export function CatalogSyncStatus({ sync = {}, connection, onRefresh, pending, onSend, onOpenQueue, disabled = false }) {
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState(null);
  const [sending, setSending] = useState(false);
  const online = connection === "online";
  const canRefresh = connection !== "manual" && globalThis.navigator?.onLine !== false;
  const failed = sync.status === "failed";
  async function refresh() {
    if (!canRefresh || disabled || refreshing || sending || !onRefresh) return;
    setRefreshing(true);
    setMessage(null);
    try {
      const count = await onRefresh();
      setMessage({ text: count + " produtos ativos recebidos do servidor." });
    } catch (error) {
      setMessage({ error: true, text: "Não foi possível atualizar o catálogo. " + (error?.message || "Tente novamente.") });
    } finally {
      setRefreshing(false);
    }
  }
  async function send() {
    if (!online || disabled || sending || refreshing || !onSend) return;
    setSending(true);
    setMessage(null);
    try {
      const result = await onSend();
      setMessage(result.pending || result.failed || result.blocked
        ? { error: true, text: "Ainda existem operações pendentes ou com falha. Consulte Backup e restauração." }
        : { text: "Nenhuma operação de produto pendente nesta fila." });
    } catch (error) {
      setMessage({ error: true, text: "Não foi possível concluir o envio. " + (error?.message || "Confira a fila.") });
    } finally { setSending(false); }
  }
  const Icon = online ? Wifi : WifiOff;
  return <section aria-label="Sincronização de produtos" className="space-y-3 rounded-xl border border-slate-400/30 bg-slate-500/5 p-3 text-xs">
    <div className="min-w-0 space-y-1">
      <p className={"flex items-center gap-1.5 font-semibold " + (online && !failed ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300")}>
        <Icon size={14} aria-hidden="true"/> {online ? (failed ? "Consulta ao catálogo falhou" : "Catálogo · online") : "Catálogo local · offline"}
      </p>
      <p>Última consulta ao servidor: <strong>{dateLabel(sync.catalogCheckedAt)}</strong></p>
      <p>Último catálogo recebido: <strong>{dateLabel(sync.catalogFetchedAt)}</strong>
        {Number.isInteger(sync.catalogCount) && <> · {sync.catalogCount} ativos</>}
      </p>
    </div>
    <button type="button" disabled={!canRefresh || disabled || refreshing || sending || !onRefresh} onClick={() => void refresh()}
      aria-label="Forçar consulta dos produtos no banco de dados" aria-busy={refreshing}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-cyan-600/60 px-3 py-2 font-semibold text-cyan-800 disabled:opacity-50 dark:text-cyan-200">
      <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} aria-hidden="true"/>
      {refreshing ? "Consultando..." : "Atualizar produtos"}
    </button>
    {pending && <div className="space-y-2 border-t border-slate-400/30 pt-3">
      <div className="space-y-1">
        <p className={pending.pending || pending.failed ? "font-semibold text-amber-700 dark:text-amber-300" : "text-slate-500 dark:text-slate-400"}>
          {pending.pending} operações de produto pendentes · {pending.failed} com falha neste dispositivo
        </p>
        {(pending.pending > 0 || pending.failed > 0) && <p>Produtos ainda não confirmados no Firebase podem aparecer apenas aqui, não no vendedor.</p>}
        {pending.blocked && <p role="alert" className="font-semibold text-amber-700 dark:text-amber-300">Uma operação com falha pode bloquear a fila. Revise antes de enviar novamente.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {onSend && pending.pending > 0 && <button type="button" disabled={!online || disabled || sending || refreshing || pending.blocked}
          onClick={() => void send()} className="min-h-10 flex-1 rounded-lg border border-cyan-600/60 px-3 font-semibold disabled:opacity-50">{sending ? "Enviando..." : "Enviar pendências"}</button>}
        {onOpenQueue && (pending.pending > 0 || pending.failed > 0 || pending.blocked) && <button type="button" onClick={onOpenQueue}
          className="min-h-10 flex-1 rounded-lg border border-slate-400/40 px-3 font-semibold">Ver fila de sincronização</button>}
      </div>
    </div>}
    {message && <p role={message.error ? "alert" : "status"} className={(message.error ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300")}>{message.text}</p>}
    {!online && <p className="text-slate-500 dark:text-slate-400">Reconecte pelo indicador de conexão para consultar o banco.</p>}
  </section>;
}
