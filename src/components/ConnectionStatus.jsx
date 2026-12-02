import { useEffect, useState } from "react";
import { AlertTriangle, LoaderCircle, Wifi, WifiOff } from "lucide-react";

const WARNING_AFTER_MS = 30_000;
const CLOCK_REFRESH_MS = 5_000;

function clockLabel(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

/** Status da conectividade e da última atualização do contexto atualmente aberto. */
export function ConnectionStatus({ sync, contextLabel = "esta página" }) {
  const [browserOnline, setBrowserOnline] = useState(() => globalThis.navigator?.onLine !== false);
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    const timer = window.setInterval(() => setClock(Date.now()), CLOCK_REFRESH_MS);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const offline = !browserOnline;
  const failedFor = sync?.failedSince ? Math.max(0, clock - sync.failedSince) : 0;
  const verificationDelayed = sync?.status === "failed" && failedFor >= WARNING_AFTER_MS;
  const updatedAt = clockLabel(sync?.lastUpdatedAt);
  const label = offline
    ? "Sem internet"
    : verificationDelayed
      ? "Falha ao atualizar"
      : updatedAt
        ? "Atualizado " + updatedAt
        : sync?.status === "failed"
          ? "Verificando dados"
          : "Carregando contexto";
  const Icon = offline ? WifiOff : verificationDelayed ? AlertTriangle : sync?.status === "failed" && !updatedAt ? LoaderCircle : Wifi;
  const color = offline
    ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
    : verificationDelayed
      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
      : sync?.status === "failed"
        ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300";
  const title = offline
    ? "Este dispositivo está sem conexão de rede."
    : verificationDelayed
      ? "O Órbita não consegue confirmar atualizações de " + contextLabel + " há mais de 30 segundos. Últimos dados disponíveis: " + (updatedAt || "nenhum dado carregado") + "."
      : updatedAt
        ? "Última atualização de " + contextLabel + ": " + updatedAt + (sync?.status === "failed" ? ". Tentando verificar novamente." : ".")
        : "Carregando os dados de " + contextLabel + ".";

  return (
    <span role="status" aria-live="polite" title={title}
      className={"inline-flex max-w-[45vw] shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold sm:gap-2 sm:px-2.5 sm:text-xs " + color}>
      <Icon size={14} aria-hidden="true" className={sync?.status === "failed" && !updatedAt && !offline ? "animate-spin" : ""} />
      <span className="truncate">{label}</span>
    </span>
  );
}
