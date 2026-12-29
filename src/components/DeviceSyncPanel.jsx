import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Card } from "./ui";
import { connectionState } from "../application/connectionMode.js";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";
import {
  deviceSyncStatus, folderStatus, grantSyncFolder, saveSyncPreferences,
  selectSyncFolder, syncDevice, syncPreferences,
} from "../application/deviceSync";
import { isProductReviewable, PRODUCT_EDIT_FIELDS } from "../../functions/src/domain/productEditConflict.js";
import { discardQueueItem, queueItems, retryQueueItem, resolveProductConflict, exportPendingQueue } from "../application/offlineSync";
import { offlineMediaStore } from "../infrastructure/offlineMediaStore.js";

export function DeviceSyncPanel({ uid, tenantId, owner }) {
  const { t } = useTranslation();
  const [view, setView] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(null);
  const [online, setOnline] = useState(() => globalThis.navigator?.onLine !== false);
  const refresh = useCallback(async () => {
    const [items, prefs, folder, status, media] = await Promise.all([
      queueItems(uid, tenantId),
      owner ? syncPreferences(uid, tenantId) : null,
      owner ? folderStatus(uid, tenantId) : null,
      owner ? deviceSyncStatus(uid, tenantId) : null,
      offlineMediaStore.list(uid, tenantId),
    ]);
    setView({ items, prefs, folder, status, media });
    setOnline(globalThis.navigator?.onLine !== false);
  }, [uid, tenantId, owner]);
  useEffect(() => {
    if (!uid || !tenantId || !isFirebase) return undefined;
    const update = () => { void refresh().catch((error) => setMessage(error.message)); };
    const onError = (event) => {
      if (event.detail?.uid === uid && event.detail?.tenantId === tenantId) setMessage(event.detail.message);
    };
    const events = ["online", "offline", "orbita:queue-updated", "orbita:device-sync-settings", "orbita:media-updated"];
    update();
    for (const event of events) window.addEventListener(event, update);
    window.addEventListener("orbita:device-sync-error", onError);
    const timer = window.setInterval(update, 15000);
    return () => {
      clearInterval(timer);
      for (const event of events) window.removeEventListener(event, update);
      window.removeEventListener("orbita:device-sync-error", onError);
    };
  }, [uid, tenantId, refresh]);
  if (!isFirebase || !uid || !tenantId) return null;
  async function perform(task) {
    setBusy(true);
    setMessage("");
    try { await task(); await refresh(); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function changePrefs(prefs) {
    await saveSyncPreferences(uid, tenantId, prefs);
    if (!prefs.cache) repository.invalidateWorkspace(tenantId);
    if (prefs.cache || prefs.folder) await syncDevice(uid, tenantId, repository);
  }
  async function downloadQueue() {
    const backup = await exportPendingQueue(uid, tenantId);
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type:"application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = "orbita-fila-pendente-" + new Date().toISOString().slice(0,10) + ".json";
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function reviewProduct(item) {
    setReview(null);
    const remote = await repository.refreshCatalog(tenantId, "products");
    const product = remote.products.find(row => row.id === item.payload.id);
    if (!product || product.archived) throw Error(t("offline.reviewMissing"));
    setReview({ uid, tenantId, item, product });
  }
  const pending = (view?.items || []).filter((item) => item.status !== "synced");
  return (
    <Card title={t("offline.title")} collapsible description={t("offline.description")}>
      <div className="space-y-4">
        <p role="status" className="text-sm font-semibold">{t("offline.connection")} · {t(online ? "offline.online" : "offline.offline")}</p>
        {view?.status?.error && <p role="alert" className="rounded-xl border p-3 text-sm">{view.status.error}</p>}
        {message && message !== view?.status?.error && <p role="alert" className="rounded-xl border p-3 text-sm">{message}</p>}
        {owner && view?.prefs && <>
          <p className="text-sm">{t("offline.order")}</p>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={view.prefs.cache} disabled={busy} onChange={(e) => void perform(() => changePrefs({ ...view.prefs, cache: e.target.checked }))} />
            {t("offline.cache")}
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={view.prefs.folder} disabled={busy} onChange={(e) => void perform(() => changePrefs({ ...view.prefs, folder: e.target.checked }))} />
            {t("offline.folder")}
          </label>
          <div className="flex flex-wrap gap-2">
            <Button secondary disabled={busy} onClick={() => void perform(async () => {
              await selectSyncFolder(uid, tenantId);
              await syncDevice(uid, tenantId, repository, true);
            })}>{t("offline.chooseFolder")}</Button>
            {view.folder?.name && view.folder.permission !== "granted" &&
              <Button secondary disabled={busy} onClick={() => void perform(() => grantSyncFolder(uid, tenantId))}>{t("offline.grant")}</Button>}
            <Button disabled={busy || !online} onClick={() => void perform(async () => { if (connectionState() === "offline" && navigator.onLine !== false) await repository.reconnect(tenantId); await syncDevice(uid, tenantId, repository, true); })}>{t("offline.syncNow")}</Button>
          </div>
          <p className="text-xs">{t("offline.folder")}: {view.folder?.name || "—"} · {t("offline.last")}: {view.status?.at ? new Date(view.status.at).toLocaleString() : "—"}</p>
          <p className="text-xs">{t("offline.scope")}</p>
        </>}
        {(view?.media || []).filter(item => item.status !== "saved").map(item => (
          <p key={item.id} role={item.failed ? "alert" : "status"} className="rounded-xl border p-3 text-sm">
            {t("offline.mediaPending")} · {item.name || item.id} · {item.error || t("offline.pending")}
          </p>
        ))}
        {(view?.media || []).some(item => item.status !== "saved") &&
          <Button secondary disabled={busy || !online} onClick={() => void perform(() => repository.flushOffline(tenantId))}>{t("offline.send")}</Button>}
        <h3 className="font-semibold">{t("offline.queue")} ({pending.length})</h3>
        {pending.length > 0 && <div className="rounded-xl border border-amber-500/50 p-3 space-y-2">
          <p className="text-sm">{t("offline.preserveQueue")}</p>
          <Button secondary disabled={busy} onClick={() => void perform(downloadQueue)}>{t("offline.exportQueue")}</Button>
        </div>}
        {pending.length === 0 && <p className="text-sm">{t("offline.empty")}</p>}
        {pending.map((item) => (
          <div key={item.seq} className="space-y-2 rounded-xl border p-3 text-sm">
            <p>{item.action}{item.action === "product" && item.payload?.name ? " · " + item.payload.name : ""} · {new Date(item.createdAt).toLocaleString()} · {t(item.status === "failed" ? "offline.failed" : "offline.pending")}</p>
            {item.error && <p role="alert">{item.error}</p>}
            {item.status === "failed" && <div className="flex flex-wrap gap-2">
              {isProductReviewable(item) ? <Button secondary disabled={busy || !online} onClick={() => void perform(() => reviewProduct(item))}>{t("offline.reviewConflict")}</Button> :
              <Button secondary disabled={busy} onClick={() => void perform(async () => { await retryQueueItem(uid, tenantId, item.seq); await repository.flushOffline(tenantId); })}>{t("offline.retry")}</Button>}
              <Button secondary disabled={busy} onClick={() => {
                if (window.confirm(t("offline.discardConfirm"))) void perform(() => discardQueueItem(uid, tenantId, item.seq));
              }}>{t("offline.discard")}</Button>
            </div>}
            {review?.uid === uid && review.tenantId === tenantId && review.item.seq === item.seq && item.status === "failed" && <div className="rounded-xl border border-amber-500 p-3 space-y-3">
              <p className="font-semibold">{t("offline.reviewConflict")}</p>
              <p>{t("offline.reviewExplanation")}</p>
              <div className="overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>{t("offline.reviewField")}</th><th>{t("offline.reviewServer")}</th><th>{t("offline.reviewLocal")}</th></tr></thead><tbody>
                {PRODUCT_EDIT_FIELDS.filter(key => Object.hasOwn(item.payload, key)).map(key => <tr key={key} className="border-t"><td className="p-1">{key}</td><td className="p-1 break-all">{JSON.stringify(review.product[key] ?? null)}</td><td className="p-1 break-all">{JSON.stringify(item.payload[key] ?? null)}</td></tr>)}
              </tbody></table></div>
              <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => {
                if (window.confirm(t("offline.reviewConfirm"))) void perform(async () => {
                  await resolveProductConflict(uid, tenantId, item.seq, item.commandId, review.product);
                  setReview(null); await repository.flushOffline(tenantId);
                });
              }}>{t("offline.reviewApply")}</Button><Button secondary onClick={() => setReview(null)}>{t("offline.reviewCancel")}</Button></div>
            </div>}
          </div>
        ))}
        {pending.length > 0 && <Button secondary disabled={busy || !online} onClick={() => void perform(() => repository.flushOffline(tenantId))}>{t("offline.send")}</Button>}
      </div>
    </Card>
  );
}
