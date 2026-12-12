import { useEffect, useState } from "react";
import { AlertTriangle, HardDrive, ShieldCheck } from "lucide-react";
import { inspectClientStorage, requestPersistentStorage } from "../infrastructure/clientStorage";

function formatBytes(value) {
  if (!Number.isFinite(value) || value < 0) return "";
  return value >= 1024 * 1024 * 1024
    ? (value / (1024 * 1024 * 1024)).toFixed(1) + " GB"
    : Math.max(1, Math.round(value / (1024 * 1024))) + " MB";
}

function warningText(reason, available) {
  if (reason === "low-space" || reason === "quota") {
    const remaining = Number.isFinite(available) ? " Espaço estimado restante: " + formatBytes(available) + "." : "";
    return "Pouco espaço no dispositivo. Novas mídias não serão guardadas no cache local; o Órbita continua funcionando." + remaining;
  }
  if (reason === "unavailable") return "O cache local não está disponível neste navegador. O Órbita continuará buscando os dados necessários.";
  if (reason === "cache-limit" || reason === "asset-too-large") return "Esta mídia não foi guardada no cache local. O Órbita continua funcionando normalmente.";
  if (reason === "persistence-denied") return "O navegador não protegeu o cache contra limpeza automática. Os dados continuam disponíveis nesta sessão.";
  return "";
}

export function StorageStatus({ userId }) {
  const [status, setStatus] = useState(null);
  const [issue, setIssue] = useState(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const next = await inspectClientStorage();
      if (active) {
        setStatus(next);
        if (!next.low) setIssue((current) => current && ["low-space", "quota"].includes(current.reason) ? null : current);
      }
    };
    const onWarning = (event) => {
      if (active) {
        setIssue(event.detail || { reason: "unavailable" });
        void refresh();
      }
    };
    const onRefresh = () => { if (active) void refresh(); };
    void refresh();
    window.addEventListener("orbita:storage-warning", onWarning);
    window.addEventListener("orbita:storage-refresh", onRefresh);
    return () => {
      active = false;
      window.removeEventListener("orbita:storage-warning", onWarning);
      window.removeEventListener("orbita:storage-refresh", onRefresh);
    };
  }, [userId]);

  async function protectCache() {
    setRequesting(true);
    const granted = await requestPersistentStorage();
    const next = await inspectClientStorage();
    setStatus(next);
    setIssue(granted ? null : { reason: "persistence-denied" });
    setRequesting(false);
  }

  if (!status || !userId) return null;
  const low = status.low || ["low-space", "quota"].includes(issue?.reason);
  const message = low
    ? warningText(issue?.reason || "low-space", status.available)
    : issue
      ? warningText(issue.reason, issue.available)
      : "";
  const canRequest = status.persistentSupported && !status.persisted;
  const protectedCache = status.persisted;
  const Icon = low || issue ? AlertTriangle : protectedCache ? ShieldCheck : HardDrive;
  const color = low || issue
    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
    : protectedCache
      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
      : "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300";
  const title = message || (protectedCache ? "O navegador protege o cache local contra limpeza automática." : "O cache está neste dispositivo, mas o navegador ainda pode removê-lo. Use Proteger para solicitar persistência.");
  return (
    <span role="status" aria-live="polite" title={title}
      className={"inline-flex max-w-[45vw] shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold sm:gap-2 sm:px-2.5 sm:text-xs " + color}>
      <Icon size={14} aria-hidden="true" />
      <span className="truncate">{message ? low ? "Cache limitado" : "Cache temporário" : protectedCache ? "Cache protegido" : "Cache local"}</span>
      {canRequest && !low && (
        <button type="button" onClick={protectCache} disabled={requesting}
          aria-label="Solicitar que o navegador preserve o cache local"
          className="shrink-0 underline underline-offset-2 disabled:opacity-60">
          {requesting ? "…" : "Proteger"}
        </button>
      )}
    </span>
  );
}
