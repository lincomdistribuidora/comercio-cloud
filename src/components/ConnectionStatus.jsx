import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

const VERIFY_INTERVAL_MS = 5 * 60_000;
const STALE_AFTER_MS = 5 * 60_000;

export function ConnectionStatus() {
  const [browserOnline, setBrowserOnline] = useState(() => globalThis.navigator?.onLine !== false);
  const [verifiedAt, setVerifiedAt] = useState(0);
  const [probeFailed, setProbeFailed] = useState(false);
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    let active = true;
    let lastProbeAt = 0;
    let timeoutId;

    async function verifyConnection() {
      if (globalThis.navigator?.onLine === false) {
        setBrowserOnline(false);
        setProbeFailed(false);
        return;
      }
      setBrowserOnline(true);
      lastProbeAt = Date.now();
      const controller = new AbortController();
      timeoutId = window.setTimeout(() => controller.abort(), 8_000);
      try {
        const response = await fetch(`${window.location.origin}/?orbita_connection_check=${lastProbeAt}`, {
          method: "HEAD",
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Site indisponível");
        if (active) {
          setVerifiedAt(Date.now());
          setProbeFailed(false);
        }
      } catch {
        if (active) setProbeFailed(true);
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    const onOnline = () => { setBrowserOnline(true); void verifyConnection(); };
    const onOffline = () => { setBrowserOnline(false); setProbeFailed(false); };
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastProbeAt >= VERIFY_INTERVAL_MS) void verifyConnection();
    };
    void verifyConnection();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void verifyConnection();
    }, VERIFY_INTERVAL_MS);
    const clockInterval = window.setInterval(() => setClock(Date.now()), 30_000);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.clearInterval(clockInterval);
      window.clearTimeout(timeoutId);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const offline = !browserOnline;
  const stale = !verifiedAt || clock - verifiedAt >= STALE_AFTER_MS || probeFailed;
  const label = offline ? "Sem internet" : stale ? (probeFailed ? "Conexão instável" : "Verificando conexão") : "Online";
  const Icon = offline ? WifiOff : Wifi;
  const color = offline
    ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
    : stale
      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
      : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300";

  return (
    <span role="status" aria-live="polite"
      title={offline
        ? "O navegador informou que este dispositivo está sem conexão de rede."
        : stale
          ? "A conexão com o endereço do Órbita não foi confirmada recentemente. O navegador ainda informa que há rede."
          : "Conexão com o endereço do Órbita confirmada há menos de cinco minutos."}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold sm:gap-2 sm:px-2.5 sm:text-xs ${color}`}>
      <Icon size={14} aria-hidden="true" />
      <span className="hidden md:inline">{label}</span>
      <span className="sr-only md:hidden">{label}</span>
    </span>
  );
}
