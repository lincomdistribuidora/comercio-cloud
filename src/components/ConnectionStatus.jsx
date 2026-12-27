import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { connectionState, subscribeConnection, setManualOffline } from "../application/connectionMode.js";
import { offlinePreparationStatus } from "../application/offlineWorkspace.js";
import { repository } from "../application/repository";
import { CatalogSyncStatus } from "./CatalogSyncStatus";

export function ConnectionStatus({ sync, tenantId, firebase, catalog }) {
  const { t } = useTranslation();
  const mode = useSyncExternalStore(subscribeConnection, connectionState, () => "online");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [preparation,setPreparation] = useState(null);
  const details = useRef(null);
  const [popupStyle, setPopupStyle] = useState({});
  const hasCatalog = Boolean(catalog);
  const fitPopup = useCallback(() => {
    const anchor = details.current;
    if (!anchor?.open) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(hasCatalog ? 352 : 256, Math.max(0, window.innerWidth - 24));
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    setPopupStyle({ width, left: left - rect.left, maxHeight: Math.max(80, window.innerHeight - rect.bottom - 20) });
  }, [hasCatalog]);
  useEffect(() => {
    if (!firebase) return undefined;
    const dismiss = event => {
      if (details.current?.open && !details.current.contains(event.target)) details.current.open = false;
    };
    const escape = event => {
      if (event.key !== "Escape" || !details.current?.open) return;
      details.current.open = false;
      details.current.querySelector("summary")?.focus();
    };
    fitPopup();
    window.addEventListener("resize", fitPopup);
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("resize", fitPopup);
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", escape);
    };
  }, [firebase, fitPopup]);
  useEffect(() => {
    if (!firebase || !tenantId) return undefined;
    const update = event => {
      if (event.detail?.tenant === tenantId) setPreparation(event.detail);
    };
    window.addEventListener("orbita:offline-preparation",update);
    return () => window.removeEventListener("orbita:offline-preparation",update);
  }, [tenantId, firebase]);
  if (!firebase) return null;
  async function reconnect() {
    setBusy(true); setMessage("");
    try { await repository.reconnect(tenantId); if (details.current) details.current.open = false; }
    catch { setMessage(t("connection.unreachable")); }
    finally { setBusy(false); }
  }
  async function prepare() {
    setBusy(true); setMessage("");
    try {
      const ready = await repository.prepareOffline(tenantId,true);
      setMessage(ready ? t("connection.ready") : t("connection.needOnline"));
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function showStatus(event) {
    if (!event.currentTarget.open) return;
    fitPopup();
    if (!tenantId) return;
    const uid = repository.currentUid();
    if (uid) {
      const snapshot = await offlinePreparationStatus(uid,tenantId).catch(() => null);
      if (snapshot && !preparation) setPreparation({ status:snapshot.mediaFailures ? "partial" : "ready", at:snapshot.preparedAt, mediaFailures:snapshot.mediaFailures });
    }
  }
  const Icon = mode === "online" ? Wifi : WifiOff;
  const label = mode === "manual" ? t("connection.manual") : mode === "offline" ? t("connection.offline") : t("connection.online");
  return (
    <details ref={details} className="relative shrink-0" onToggle={showStatus}>
      <summary className={"flex cursor-pointer list-none items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold " +
        (mode === "online" ? "border-emerald-700 text-emerald-500" : "border-amber-600 text-amber-500")}>
        <Icon size={15} aria-hidden="true" />{label}
      </summary>
      <div style={popupStyle} className="absolute z-50 mt-2 w-64 max-w-[calc(100vw-24px)] space-y-3 overflow-y-auto overscroll-contain rounded-xl border border-slate-500 bg-surface p-4 text-sm shadow-xl">
        {catalog && <>
          <CatalogSyncStatus key={catalog.page} sync={catalog.sync || {}} connection={mode}
            pending={catalog.pending} onRefresh={catalog.onRefresh} onSend={catalog.onSend}
            disabled={busy} onOpenQueue={catalog.onOpenQueue ? () => {
              if (details.current) details.current.open = false;
              catalog.onOpenQueue();
            } : undefined} />
          <div className="border-t border-slate-400/30" />
        </>}
        <p>{t("connection.description")}</p>
        {sync?.lastUpdatedAt && <p className="text-xs">{t("connection.updated")}: {new Date(sync.lastUpdatedAt).toLocaleString()}</p>}
        {preparation && <p role="status" className="text-xs">{t("connection.preparation")}: {t("connection." + preparation.status)} {preparation.count ?? ""} {preparation.mediaFailures ? `· ${preparation.mediaFailures} ${t("connection.mediaFailures")}` : ""}</p>}
        {message && <p role="status">{message}</p>}
        {mode !== "manual" &&
          <button type="button" disabled={busy} className="block w-full rounded-lg border p-2 disabled:opacity-50" onClick={() => {
            setManualOffline(true); setMessage(""); if (details.current) details.current.open = false;
          }}>{t("connection.workOffline")}</button>}
        {mode !== "online" &&
          <button type="button" disabled={busy || !tenantId} className="flex w-full items-center justify-center gap-2 rounded-lg border p-2" onClick={() => void reconnect()}>
            <RefreshCw size={15}/>{t("connection.retry")}
          </button>}
        {mode === "online" && <button type="button" disabled={busy || !tenantId} className="block w-full rounded-lg border p-2" onClick={() => void prepare()}>{t("connection.prepare")}</button>}
      </div>
    </details>
  );
}
