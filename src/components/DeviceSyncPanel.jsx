import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Button, Card } from "./ui";
import { connectionState, subscribeConnection } from "../application/connectionMode.js";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";
import {
  deviceSyncStatus, folderStatus, grantSyncFolder, saveSyncPreferences,
  selectSyncFolder, syncDevice, syncPreferences,
} from "../application/deviceSync";
import { isProductReviewable, isInventoryReviewable, PRODUCT_EDIT_FIELDS } from "../../functions/src/domain/productEditConflict.js";
import { discardQueueItem, queueItems, retryQueueItem, resolveProductConflict, exportPendingQueue, planMissingProducts, recoverMissingProducts, planLegacyCatalogRecovery, recoverLegacyCatalog, resolveInventoryConflict } from "../application/offlineSync";
import { projectPendingArchives } from "../domain/offlineProjection.js";
import { collectSyncDiagnostics, syncDiagnosticCsv } from "../application/syncDiagnostics.js";
import { offlineMediaStore } from "../infrastructure/offlineMediaStore.js";

const checkedNow = () => Date.now();

export function DeviceSyncPanel({ uid, tenantId, owner }) {
  const { t } = useTranslation();
  const [view, setView] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(null);
  const [recovery,setRecovery] = useState(null);
  const [serverCount,setServerCount] = useState(null);
  const connection = useSyncExternalStore(subscribeConnection,connectionState,()=> "online");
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
    try { await task(); }
    catch (error) { setMessage(error.message); }
    finally { await refresh().catch(() => {}); setBusy(false); }
  }
  async function changePrefs(prefs) {
    await saveSyncPreferences(uid, tenantId, prefs);
    if (!prefs.cache) repository.invalidateWorkspace(tenantId);
    if (prefs.cache || prefs.folder) await syncDevice(uid, tenantId, repository);
  }
  function saveFile(content, type, extension) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url; link.download = "orbita-sincronizacao-" + new Date().toISOString().slice(0,10) + extension;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function downloadQueue() {
    saveFile(JSON.stringify(await exportPendingQueue(uid, tenantId), null, 2), "application/json", "-fila.json");
  }
  async function downloadReport() {
    const report = await collectSyncDiagnostics(uid,tenantId);
    saveFile(syncDiagnosticCsv(report,await queueItems(uid,tenantId),serverCount?.uid===uid&&serverCount.tenantId===tenantId?serverCount:null), "text/csv;charset=utf-8", ".csv");
  }
  async function checkFirebase() {
    const remote = await repository.refreshCatalog(tenantId, "products");
    if (repository.currentUid() !== uid) throw Error(t("offline.reviewMissing"));
    const projected = projectPendingArchives(remote,await queueItems(uid,tenantId));
    if (repository.currentUid() !== uid) throw Error(t("offline.reviewMissing"));
    setServerCount({ uid, tenantId, count:remote.products.filter(row=>!row.archived).length, projected:projected.products.filter(row=>!row.archived).length, at:checkedNow() });
    return remote;
  }
  async function sendQueue() {
    if (connectionState() !== "online" && navigator.onLine !== false) await repository.reconnect(tenantId);
    await repository.flushOffline(tenantId);
    const remote = owner ? await checkFirebase() : null;
    const items = await queueItems(uid,tenantId);
    if(owner&&remote&&items.some(isProductReviewable)) {
      const plan=planLegacyCatalogRecovery(items,remote.products);
      if(plan.length)setRecovery({uid,tenantId,plan,selected:[],legacy:true});
    }
    setMessage(t(items.some(item=>item.status==="failed") ? "offline.blockedQueue" : "offline.queueChecked",
      { count:items.filter(item=>item.status!=="synced").length }));
  }
  async function reviewProduct(item) {
    setReview(null);
    const remote = await checkFirebase();
    const product = remote.products.find(row => row.id === item.payload.id);
    if (!product || product.archived) throw Error(t("offline.reviewMissing"));
    setReview({ uid, tenantId, item, product, kind:"product" });
  }
  async function reviewInventory(item) {
    setReview(null);
    const remote = await checkFirebase();
    const product = remote.products.find(row=>row.id===item.payload.productId&&!row.archived);
    if (!product) throw Error(t("offline.reviewMissing"));
    setReview({ uid, tenantId, item, product, kind:"inventory" });
  }
  async function reviewMissing() {
    setRecovery(null);
    const remote = await checkFirebase();
    const plan = planMissingProducts(await queueItems(uid,tenantId),remote.products);
    setRecovery({ uid, tenantId, plan, products:remote.products, selected:[] });
  }
  async function reviewLegacy() {
    const remote=await checkFirebase();
    setRecovery({uid,tenantId,plan:planLegacyCatalogRecovery(await queueItems(uid,tenantId),remote.products),selected:[],legacy:true});
  }
  const pending = (view?.items || []).filter((item) => item.status !== "synced");
  return (
    <Card title={t("offline.title")} collapsible description={t("offline.description")}>
      <div className="space-y-4">
        <p role="status" className="text-sm font-semibold">{t("offline.connection")} · {t("connection."+connection)}</p>
        {view?.status?.error && <p role="alert" className="rounded-xl border p-3 text-sm">{view.status.error}</p>}
        {message && message !== view?.status?.error && <p role="alert" className="rounded-xl border p-3 text-sm">{message}</p>}
        <div className="rounded-xl border p-3 space-y-2">
          <p className="text-sm font-semibold">{t("offline.firebaseQueue")}</p>
          <p className="text-xs">{t("offline.autoSend")}</p>
          {owner && serverCount?.uid===uid && serverCount.tenantId===tenantId && <p className="text-sm">{t("offline.serverCount",{count:serverCount.count,projected:serverCount.projected,date:new Date(serverCount.at).toLocaleString()})}</p>}
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy||!online} onClick={()=>void perform(sendQueue)}>{t("offline.sendFirebase")}</Button>
            {owner&&<Button secondary disabled={busy||!online} onClick={()=>void perform(checkFirebase)}>{t("offline.checkFirebase")}</Button>}
            <Button secondary disabled={busy} onClick={()=>void perform(downloadReport)}>{t("offline.exportReport")}</Button>
          </div>
        </div>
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
            <Button disabled={busy || !online} onClick={() => void perform(async () => { if (connectionState() === "offline" && navigator.onLine !== false) await repository.reconnect(tenantId); await sendQueue(); await syncDevice(uid, tenantId, repository, true); })}>{t("offline.syncNow")}</Button>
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
          <div className="flex flex-wrap gap-2"><Button secondary disabled={busy} onClick={() => void perform(downloadQueue)}>{t("offline.exportQueue")}</Button>
          {owner&&<><Button secondary disabled={busy||!online} onClick={()=>void perform(reviewMissing)}>{t("offline.reviewMissingBatch")}</Button><Button secondary disabled={busy||!online} onClick={()=>void perform(reviewLegacy)}>{t("offline.reviewLegacyBatch")}</Button></>}</div>
        </div>}
        {recovery?.uid===uid&&recovery.tenantId===tenantId&&<div className="space-y-3 rounded-xl border border-amber-500 p-3">
          <p className="font-semibold">{t(recovery.legacy?"offline.reviewLegacyBatch":"offline.reviewMissingBatch")} ({recovery.plan.length})</p>
          <p className="text-sm">{t(recovery.legacy?"offline.legacyExplanation":"offline.recoveryExplanation")}</p>
          {!recovery.plan.length&&<p>{t("offline.noRecovery")}</p>}
          <div className="max-h-96 overflow-auto space-y-1">{recovery.plan.map(row=><div key={row.commandId} className="border-b p-2 text-sm"><label className="flex gap-2 items-start">
            <input type="checkbox" disabled={busy||!!row.duplicate} checked={recovery.selected.some(selected=>selected.commandId===row.commandId)} onChange={event=>setRecovery(current=>({...current,selected:event.target.checked?[...current.selected,row]:current.selected.filter(selected=>selected.commandId!==row.commandId)}))}/>
            <span>{row.name} <span className="text-xs break-all">· {row.id}</span>{row.duplicate&&<span className="block text-amber-600">{t("offline.duplicateCode",{name:row.duplicate})}</span>}</span>
          </label>
            {recovery.legacy&&<details className="ml-6 mt-1"><summary className="cursor-pointer text-xs">{t(row.kind==="create"?"offline.legacyCreate":"offline.legacyEdit")} · {t("offline.legacyOperations",{count:row.steps.length})}</summary>
              <table className="w-full table-fixed break-words text-xs"><thead><tr><th>{t("offline.reviewField")}</th><th>{t("offline.reviewServer")}</th><th>{t("offline.reviewLocal")}</th></tr></thead>
              <tbody>{PRODUCT_EDIT_FIELDS.filter(key=>Object.hasOwn(row.after,key)&&JSON.stringify(row.before?.[key]??null)!==JSON.stringify(row.after[key]??null)).map(key=><tr key={key}><th className="text-left">{key}</th><td>{JSON.stringify(row.before?.[key]??null)}</td><td>{JSON.stringify(row.after[key]??null)}</td></tr>)}</tbody></table>
              {row.steps.length>1&&<ul className="mt-2 list-inside list-disc">{row.steps.map(step=><li key={step.commandId}><details className="inline"><summary className="cursor-pointer">{step.seq} · {step.payload.name}</summary><dl className="break-words">{PRODUCT_EDIT_FIELDS.filter(key=>Object.hasOwn(step.payload,key)).map(key=><div key={key}><dt className="inline font-semibold">{key}: </dt><dd className="inline">{JSON.stringify(step.payload[key])}</dd></div>)}</dl></details></li>)}</ul>}
            </details>}
          </div>)}</div>
          <div className="flex flex-wrap gap-2">
            <Button secondary disabled={busy||!recovery.plan.some(row=>!row.duplicate)} onClick={()=>setRecovery(current=>({...current,selected:current.plan.filter(row=>!row.duplicate)}))}>{t("offline.selectRecoverable")}</Button>
            <Button disabled={busy||!online||!recovery.selected.length} onClick={()=>{if(window.confirm(t(recovery.legacy?"offline.legacyConfirm":"offline.recoverConfirm",{count:recovery.selected.length})))void perform(async()=>{
              const remote=await checkFirebase();
              if(recovery.legacy)await recoverLegacyCatalog(uid,tenantId,remote.products,recovery.selected);
              else await recoverMissingProducts(uid,tenantId,remote.products,recovery.selected);
              setRecovery(null); await sendQueue();
            });}}>{t(recovery.legacy?"offline.legacySelected":"offline.recoverSelected",{count:recovery.selected.length})}</Button>
            <Button secondary disabled={busy} onClick={()=>setRecovery(null)}>{t("offline.reviewCancel")}</Button>
          </div>
        </div>}
        {pending.length === 0 && <p className="text-sm">{t("offline.empty")}</p>}
        {pending.map((item) => (
          <div key={item.seq} className="space-y-2 rounded-xl border p-3 text-sm">
            <p>{item.action}{item.action === "product" && item.payload?.name ? " · " + item.payload.name : ""} · {new Date(item.createdAt).toLocaleString()} · {t(item.status === "failed" ? "offline.failed" : "offline.pending")}</p>
            {item.error && <p role="alert">{item.error}</p>}
            {item.status === "failed" && <div className="flex flex-wrap gap-2">
              {owner && isProductReviewable(item) && !item.payload.openingInventory ? <Button secondary disabled={busy || !online} onClick={() => void perform(() => reviewProduct(item))}>{t("offline.reviewConflict")}</Button> :
              owner && isInventoryReviewable(item) ? <Button secondary disabled={busy||!online} onClick={()=>void perform(()=>reviewInventory(item))}>{t("offline.reviewInventory")}</Button> :
              isProductReviewable(item) || isInventoryReviewable(item) ? null :
              <Button secondary disabled={busy} onClick={() => void perform(async () => { await retryQueueItem(uid, tenantId, item.seq); await repository.flushOffline(tenantId); })}>{t("offline.retry")}</Button>}
              <Button secondary disabled={busy} onClick={() => {
                if (window.confirm(t("offline.discardConfirm"))) void perform(() => discardQueueItem(uid, tenantId, item.seq));
              }}>{t("offline.discard")}</Button>
            </div>}
            {review?.uid === uid && review.tenantId === tenantId && review.item.seq === item.seq && item.status === "failed" && review.kind==="product" && <div className="rounded-xl border border-amber-500 p-3 space-y-3">
              <p className="font-semibold">{t("offline.reviewConflict")}</p>
              <p>{t("offline.reviewExplanation")}</p>
              <div className="overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>{t("offline.reviewField")}</th><th>{t("offline.reviewServer")}</th><th>{t("offline.reviewLocal")}</th></tr></thead><tbody>
                {PRODUCT_EDIT_FIELDS.filter(key => Object.hasOwn(item.payload, key)).map(key => <tr key={key} className="border-t"><td className="p-1">{key}</td><td className="p-1 break-all">{JSON.stringify(review.product[key] ?? null)}</td><td className="p-1 break-all">{JSON.stringify(item.payload[key] ?? null)}</td></tr>)}
              </tbody></table></div>
              <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => {
                if (window.confirm(t("offline.reviewConfirm"))) void perform(async () => {
                  await resolveProductConflict(uid, tenantId, item.seq, item.commandId, review.product);
                  setReview(null); await sendQueue();
                });
              }}>{t("offline.reviewApply")}</Button><Button secondary onClick={() => setReview(null)}>{t("offline.reviewCancel")}</Button></div>
            </div>}
            {review?.uid===uid&&review.tenantId===tenantId&&review.item.seq===item.seq&&item.status==="failed"&&review.kind==="inventory"&&<div className="rounded-xl border border-amber-500 p-3 space-y-2">
              <p className="font-semibold">{t("offline.reviewInventory")}</p>
              <p>{t("offline.inventoryComparison",{name:review.product.name,current:review.product.stock,expected:item.payload.expectedStock,counted:item.payload.counted})}</p>
              <div className="flex flex-wrap gap-2"><Button disabled={busy||!online} onClick={()=>{if(window.confirm(t("offline.inventoryConfirm")))void perform(async()=>{
                await resolveInventoryConflict(uid,tenantId,item.seq,item.commandId,review.product);setReview(null);await sendQueue();
              });}}>{t("offline.reviewApply")}</Button><Button secondary onClick={()=>setReview(null)}>{t("offline.reviewCancel")}</Button></div>
            </div>}
          </div>
        ))}
        {pending.length > 0 && <Button secondary disabled={busy || !online} onClick={() => void perform(sendQueue)}>{t("offline.send")}</Button>}
      </div>
    </Card>
  );
}
