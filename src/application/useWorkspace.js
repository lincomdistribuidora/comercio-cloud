import { workspaceAppRequest, workspaceAppMemberships } from "../domain/workspaceApp.js";
import { effectiveTenantForMode } from "../domain/workspaceMode.js";
import { cashPolicyErrorMessage } from "../domain/cashPolicyFeedback.js";
import { salesSubscriptionAllowed } from "../domain/salesAccess.js";
import { sellerPageAllowed } from "../../functions/src/domain/sellerWorkspaceAccess.js";
import { employeePathFromLocation, requestedMembership } from "../domain/employeeAccess.js";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { repository } from "./repository";
import { isFirebase } from "../infrastructure/firebase";
import { recordClientError } from "../observability/clientErrors";
import { syncDevice } from "./deviceSync.js";
import { warmWorkspaceMedia } from "./warmWorkspaceMedia.js";
import { queueItems } from "./offlineSync.js";
import { projectPendingArchives } from "../domain/offlineProjection.js";
import { connectionState, subscribeConnection, markUnavailable } from "./connectionMode.js";
import { isNetworkFailure } from "./offlineSync.js";
import { readOfflinePage } from "./offlineWorkspace.js";
import { catalogQueueStatus, catalogWorkspaceForMember, isCatalogWorkspace } from "../domain/salesWorkspaceFreshness.js";
/** Orquestra sessão, seleção de estabelecimento e mutações com erro visível. */
export function useWorkspace(activePage = "overview", simulationUid = "") {
  const [user, setUser] = useState(undefined),
    [tenants, setTenants] = useState([]),
    [membershipsLoading, setMembershipsLoading] = useState(false),
    [selectedTenantId, setTenantId] = useState(""),
    [pageDataByKey, setPageDataByKey] = useState({}),
    [syncByKey, setSyncByKey] = useState({}),
    [error, setErrorState] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null),
    [readyPageKey, setReadyPageKey] = useState(""),
    [salesListenerLimits, setSalesListenerLimits] = useState({});
  const connection = useSyncExternalStore(subscribeConnection, connectionState, () => "online");
  const [queuedChanges, setQueuedChanges] = useState([]);
  const activeUserUid = useRef("");
  const requestedEmployeePath = useRef("");
  const [employeeAccessDenied, setEmployeeAccessDenied] = useState("");
  const [appRequest] = useState(() => workspaceAppRequest(window.location));
  const [workspaceAppDenied, setWorkspaceAppDenied] = useState(false);
  const pageKey = activePage || "overview";
  const setError = useCallback((message, source = "") => {
    const errorMessage = typeof message === "string" ? message : message?.message || String(message || "");
    if (errorMessage.trim()) {
      recordClientError(errorMessage, { kind: "application", page: `#/${pageKey}`, source });
    }
    setErrorState(errorMessage);
  }, [pageKey]);
  const tenantId = effectiveTenantForMode(user, tenants, selectedTenantId, simulationUid);
  const tenant = tenants.find((x) => x.id === tenantId);
  const currentPageKey = `${user?.uid || ""}:${tenantId}:${pageKey}`;
  const salesScopeKey = `${user?.uid || ""}:${tenantId}`;
  const requestedSalesLimit = ["sales", "reports"].includes(pageKey) ? 10_000 : 8;
  const retainedSalesLimit = salesListenerLimits[salesScopeKey] || 8;
  const liveSalesLimit = Math.max(requestedSalesLimit, retainedSalesLimit);
  const shouldListenSales = isFirebase && Boolean(user?.uid && tenantId) &&
    salesSubscriptionAllowed(tenant?.member, pageKey);
  const userUid = user?.uid;
  const data = projectPendingArchives(pageDataByKey[currentPageKey] || null,
    queuedChanges.filter((item) => item.uid === userUid && item.tenantId === tenantId));
  const syncStatus = syncByKey[currentPageKey] || null;
  const catalogPage = catalogWorkspaceForMember(tenant?.member, pageKey);
  const catalogPageKey = catalogPage ? `${userUid || ""}:${tenantId}:${catalogPage}` : "";
  const catalogSyncStatus = catalogPageKey ? syncByKey[catalogPageKey] || {} : null;
  const pendingCatalog = catalogQueueStatus(queuedChanges.filter(item => item.uid === userUid && item.tenantId === tenantId));
  function mergePageData(key, patch) {
    setPageDataByKey((current) => ({
      ...current,
      [key]: { ...(current[key] || {}), ...patch },
    }));
  }
  function forgetTenantPages(targetTenantId) {
    const marker = ":" + targetTenantId + ":";
    setPageDataByKey((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.includes(marker))));
    setSyncByKey((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.includes(marker))));
  }
  useEffect(() => repository.observe((nextUser) => {
    const previousUid = activeUserUid.current;
    const nextUid = nextUser?.uid || "";
    if (previousUid !== nextUid) {
      requestedEmployeePath.current = nextUid ? employeePathFromLocation(window.location) : "";
      setEmployeeAccessDenied("");
      setWorkspaceAppDenied(false);
    }
    activeUserUid.current = nextUid;
    if (previousUid !== nextUid) {
      setPageDataByKey({});
      setSyncByKey({});
      setTenants([]);
      setTenantId("");
      setReadyPageKey("");
      setSalesListenerLimits({});
    }
    if (previousUid !== nextUid) setMembershipsLoading(Boolean(nextUser));
    setUser(nextUser);
  }), []);
  async function refreshMemberships() {
    const list = workspaceAppMemberships(await repository.memberships(), appRequest);
    setWorkspaceAppDenied(Boolean(appRequest && !list.length));
    setTenants(list);
    setTenantId((old) =>
      list.some((x) => x.id === old) ? old : list[0]?.id || "",
    );
    return list;
  }
  useEffect(() => {
    let active = true;
    if (!userUid) return () => { active = false; };
    repository
      .memberships()
      .then((rows) => {
        if (!active) return;
        const list = workspaceAppMemberships(rows, appRequest);
        setTenants(list);
        setWorkspaceAppDenied(Boolean(appRequest && !list.length));
        const requested = requestedMembership(list, requestedEmployeePath.current);
        if (requestedEmployeePath.current && !requested) {
          setEmployeeAccessDenied(requestedEmployeePath.current);
          setTenants([]);
          setTenantId("");
          return;
        }
        setTenantId((old) =>
          requested?.id ||
          (list.some((x) => x.id === old) ? old : list[0]?.id || ""),
        );
      })
      .catch((e) => {
        if (active) setError(e, "memberships.load");
      })
      .finally(() => {
        if (active) setMembershipsLoading(false);
      });
    return () => { active = false; };
  }, [userUid, setError, appRequest]);
  useEffect(() => {
    if (!isFirebase || !userUid || !tenantId) return undefined;
    let active = true;
    const update = () => {
      void queueItems(userUid, tenantId).then((items) => {
        if (active) setQueuedChanges(items);
      }).catch(() => {});
    };
    update();
    window.addEventListener("orbita:queue-updated", update);
    return () => { active = false; window.removeEventListener("orbita:queue-updated", update); };
  }, [userUid, tenantId]);

  const loadedPageData = pageDataByKey[currentPageKey];
  useEffect(() => {
    if (!isFirebase || !userUid || !tenantId || !loadedPageData) return undefined;
    const timer = window.setTimeout(() => { void warmWorkspaceMedia(tenantId,userUid,loadedPageData).catch(() => {}); }, 1000);
    return () => window.clearTimeout(timer);
  }, [userUid, tenantId, loadedPageData]);

  useEffect(() => {
    if (!isFirebase || !userUid || !tenantId) return undefined;
    if (connection !== "online") return undefined;
    const flush = () => { void repository.flushAllOffline(tenantId).catch(() => {}); };
    flush();
    const timer = window.setInterval(flush, 15000);
    window.addEventListener("online", flush);
    window.addEventListener("focus", flush);
    return () => { window.clearInterval(timer); window.removeEventListener("online", flush); window.removeEventListener("focus", flush); };
  }, [userUid, tenantId, connection]);

  useEffect(() => {
    if (!isFirebase || !tenantId || connection !== "offline") return undefined;
    // A escolha manual nunca é desfeita por uma tentativa automática.
    const retry = () => {
      if (connectionState() === "offline" && navigator.onLine !== false)
        void repository.reconnect(tenantId).catch(() => {});
    };
    const timer = window.setInterval(retry,30000);
    window.addEventListener("online",retry);
    return () => { clearInterval(timer); window.removeEventListener("online",retry); };
  }, [tenantId, connection]);

  useEffect(() => {
    if (!isFirebase || !userUid || !tenantId || connection !== "online") return undefined;
    let active = true;
    const prepare = () => { void repository.prepareOffline(tenantId).then(async ready => {
      if (!ready || !active || isCatalogWorkspace(pageKey)) return;
      const prepared = await readOfflinePage(userUid,tenantId,pageKey);
      if (active && prepared) setPageDataByKey(current => ({ ...current, [currentPageKey]:prepared }));
    }).catch(error => { if (isNetworkFailure(error)) markUnavailable(); }); };
    const timer = window.setTimeout(prepare,2000);
    const interval = window.setInterval(prepare,300000);
    window.addEventListener("orbita:offline-synced",prepare);
    return () => { active = false; clearTimeout(timer); clearInterval(interval); window.removeEventListener("orbita:offline-synced",prepare); };
  }, [userUid, tenantId, connection, pageKey, currentPageKey]);

  useEffect(() => {
    if (!isFirebase || !userUid || !tenantId || tenant?.member?.role !== "owner") return undefined;
    let timer;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void syncDevice(userUid, tenantId, repository).catch((error) => {
          window.dispatchEvent(new CustomEvent("orbita:device-sync-error", { detail: { uid: userUid, tenantId, message: error.message } }));
        });
      }, 1500);
    };
    const events = ["online", "offline", "orbita:queue-updated", "orbita:offline-synced", "orbita:device-sync-settings", "orbita:media-updated"];
    for (const event of events) window.addEventListener(event, schedule);
    schedule();
    const interval = window.setInterval(schedule, 300000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      for (const event of events) window.removeEventListener(event, schedule);
    };
  }, [userUid, tenantId, tenant?.member?.role]);

  useEffect(() => {
    let active = true;
    if (!shouldListenSales || activeUserUid.current !== userUid) return () => { active = false; };
    const prefix = `${userUid}:${tenantId}:`;
    const pageKeys = {
      overview: prefix + "overview",
      reports: prefix + "reports",
      sales: prefix + "sales",
    };
    const stopSales = repository.subscribeSales(tenantId, (sales, metadata = {}) => {
      if (!active || activeUserUid.current !== userUid) return;
      if (requestedSalesLimit > retainedSalesLimit) {
        setSalesListenerLimits((current) => current[salesScopeKey] >= requestedSalesLimit
          ? current
          : { ...current, [salesScopeKey]: requestedSalesLimit });
      }
      const now = Date.now();
      setPageDataByKey((current) => {
        let changed = false;
        const next = { ...current };
        for (const [page, key] of Object.entries(pageKeys)) {
          if (!active || activeUserUid.current !== userUid || !current[key]) continue;
          next[key] = { ...current[key], sales: page === "overview" ? sales.slice(0, 8) : sales };
          changed = true;
        }
        return changed ? next : current;
      });
      setSyncByKey((current) => {
        if (!active || activeUserUid.current !== userUid) return current;
        const next = { ...current };
        for (const key of Object.values(pageKeys)) {
          if (key === pageKeys.sales) continue; // Somente uma leitura do catálogo confirma sua atualização.
          const previous = current[key] || {};
          next[key] = {
            ...previous,
            status: metadata.fromCache ? (previous.status || "cached") : "ok",
            lastUpdatedAt: now,
            checkedAt: metadata.fromCache ? previous.checkedAt || 0 : now,
            failedSince: 0,
          };
        }
        return next;
      });
    }, (error) => { if (active && activeUserUid.current === userUid) setError(error, "sales.subscribe"); }, liveSalesLimit);
    return () => {
      active = false;
      if (typeof stopSales === "function") stopSales();
    };
  }, [tenantId, userUid, shouldListenSales, liveSalesLimit, requestedSalesLimit, retainedSalesLimit, salesScopeKey, setError, connection]);

  useEffect(() => {
    let active = true;
    if (!userUid || activeUserUid.current !== userUid || !tenant ||
        !sellerPageAllowed(tenant.member, pageKey)) return () => { active = false; };
    const ownPage = key => key && (key === currentPageKey || key === catalogPageKey);
    const onWorkspaceUpdate = (event) => {
      const key = event.detail?.key;
      if (active && activeUserUid.current === userUid && ownPage(key)) mergePageData(key, event.detail.data || {});
    };
    const onWorkspaceSync = (event) => {
      const key = event.detail?.key;
      if (active && activeUserUid.current === userUid && ownPage(key)) {
        setSyncByKey((current) => ({ ...current, [key]: event.detail }));
      }
    };
    window.addEventListener("orbita:workspace-updated", onWorkspaceUpdate);
    window.addEventListener("orbita:workspace-sync", onWorkspaceSync);
    const onAccessDenied = (event) => {
      if (event.detail?.uid !== userUid || event.detail?.tenantId !== tenantId) return;
      setPageDataByKey((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${userUid}:${tenantId}:`))));
      setSyncByKey((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${userUid}:${tenantId}:`))));
      setError(event.detail.message, "workspace.access");
    };
    window.addEventListener("orbita:access-denied", onAccessDenied);
    const onOfflineSynced = (event) => {
      if (!active || event.detail?.uid !== userUid || event.detail?.tenantId !== tenantId) return;
      if (pageKey === "sales" && connectionState() === "online") {
        void repository.validateWorkspace(tenantId, tenant.member, pageKey, true).catch(() => {});
        return;
      }
      repository.read(tenantId, tenant.member, pageKey).then((partial) => {
        if (active && activeUserUid.current === userUid) mergePageData(currentPageKey, partial || {});
      }).catch(() => {});
    };
    window.addEventListener("orbita:offline-synced", onOfflineSynced);
    const validate = (force = false) => {
      if (active && userUid && activeUserUid.current === userUid && isFirebase && connectionState() === "online" && document.visibilityState === "visible")
        void repository.validateWorkspace(tenantId, tenant.member, pageKey, force === true).catch(() => {});
    };
    const validationTimer = isFirebase ? window.setInterval(validate, 30_000) : null;
    const onFocus = () => validate();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    repository.read(tenantId, tenant.member, pageKey)
      .then((partial) => {
        if (!active || activeUserUid.current !== userUid) return;
        mergePageData(currentPageKey, partial || {});
        setReadyPageKey(currentPageKey);
      })
      .catch((e) => {
        if (!active || activeUserUid.current !== userUid) return;
        setError(e, "workspace.read");
        setSyncByKey((current) => ({ ...current, [currentPageKey]: { ...(current[currentPageKey] || {}), status: "failed", failedSince: current[currentPageKey]?.failedSince || Date.now() } }));
        setReadyPageKey(currentPageKey);
      });
    return () => {
      active = false;
      window.removeEventListener("orbita:workspace-updated", onWorkspaceUpdate);
      window.removeEventListener("orbita:workspace-sync", onWorkspaceSync);
      window.removeEventListener("orbita:access-denied", onAccessDenied);
      window.removeEventListener("orbita:offline-synced", onOfflineSynced);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      if (validationTimer) window.clearInterval(validationTimer);
    };
  }, [tenantId, tenants, userUid, pageKey, tenant, currentPageKey, catalogPageKey, setError, connection]);
  /** Executa uma ação e recarrega dados somente após confirmação do backend. */
  async function run(action, payload, targetTenantId = tenantId) {
    setBusy(true);
    setError("");
    setNotice(null);
    let result, completed = false;
    try {
      result = await repository.command(targetTenantId, action, payload,
        isFirebase ? { baseRevision:targetTenantId === tenantId ? data?.revision : undefined,
          onlineOnly:action === "cashPolicy" || action === "sale" || (targetTenantId === tenantId && tenant?.member?.role !== "owner" &&
            data?.settings?.cashRegisterRequired !== false && action === "saleCancel") } : undefined);
      completed = result !== false;
      if (result?.queued) {
        setNotice({ key: "offline.queued" });
        return result;
      }
      if (result !== false) setNotice({ key: "saved" });
      if (targetTenantId === tenantId && targetTenantId) forgetTenantPages(targetTenantId);
      if (action === "cashPolicy" && targetTenantId === tenantId) {
        const fresh = await repository.fetchWorkspace(tenantId, pageKey, currentPageKey);
        mergePageData(currentPageKey, fresh || {});
        setReadyPageKey(currentPageKey);
      } else if (["archiveEstablishment", "restoreBackup", "setPlan", "onboard", "settings", "stockPolicy", "employee", "createEstablishment"].includes(action)) {
        const memberships = await refreshMemberships();
        if (targetTenantId === tenantId && memberships.some((item) => item.id === targetTenantId)) {
          const partial = await repository.read(targetTenantId, tenant.member, pageKey);
          mergePageData(currentPageKey, partial || {});
          setReadyPageKey(currentPageKey);
        }
      } else if (action === "websiteSettings" && targetTenantId === tenantId) {
        mergePageData(currentPageKey, { settings: { ...(data?.settings || {}), publicSite: payload } });
        setReadyPageKey(currentPageKey);
      } else if (targetTenantId === tenantId) {
        const partial = await repository.read(tenantId, tenant.member, pageKey);
        mergePageData(currentPageKey, partial || {});
        setReadyPageKey(currentPageKey);
      }
      return result;
    } catch (e) {
      if (!completed && action === "sale" && isFirebase && targetTenantId === tenantId &&
          e?.code === "functions/failed-precondition" && activeUserUid.current === userUid &&
          connectionState() === "online") {
        // Nunca repetir a venda automaticamente: atualizar o caixa e manter o rascunho.
        try {
          const fresh = await repository.fetchWorkspace(tenantId, pageKey, currentPageKey);
          if (fresh && activeUserUid.current === userUid) mergePageData(currentPageKey, fresh);
        } catch { /* Preserva o erro original e a venda não confirmada. */ }
      }
      if (!completed && action === "cashPolicy") {
        const message = cashPolicyErrorMessage(e, connectionState());
        setError(`${message}${e?.code ? ` [${e.code}]` : ""}`, "command.cashPolicy");
        throw e;
      }
      setError(completed ? `Operação salva. Não foi possível atualizar a tela: ${e.message}` : e.message);
      return completed ? result : false;
    } finally {
      setBusy(false);
    }
  }
  async function refreshCatalog() {
    if (!isFirebase || !catalogPage || !tenant || !userUid || activeUserUid.current !== userUid)
      throw Error("Catálogo indisponível nesta sessão.");
    const fresh = await repository.refreshCatalog(tenantId, catalogPage);
    if (activeUserUid.current !== userUid) throw Error("A sessão mudou. Tente novamente.");
    // O menu global não substitui os dados da página que estiver aberta.
    mergePageData(catalogPageKey, fresh);
    return fresh.products.filter(product => !product.archived).length;
  }
  async function sendCatalogPending() {
    if (!isFirebase || !catalogPage || tenant?.member?.role !== "owner" ||
        activeUserUid.current !== userUid || connectionState() !== "online")
      throw Error("O envio exige conexão e acesso do proprietário.");
    await repository.flushOffline(tenantId);
    if (activeUserUid.current !== userUid) throw Error("A sessão mudou. Tente novamente.");
    const items = await queueItems(userUid, tenantId);
    setQueuedChanges(current => [...current.filter(item => item.uid !== userUid || item.tenantId !== tenantId), ...items]);
    if (connectionState() === "online") await refreshCatalog();
    return catalogQueueStatus(items);
  }
  /** Atualiza sessão de trabalho sem alterar artificialmente o estabelecimento selecionado. */
  async function reload() {
    setBusy(true);
    setError("");
    try {
      if (isFirebase) {
        repository.invalidateMemberships();
        const [, fresh] = await Promise.all([
          refreshMemberships(),
          tenant ? repository.fetchWorkspace(tenantId, pageKey, currentPageKey) : Promise.resolve(null),
        ]);
        if (fresh) { mergePageData(currentPageKey, fresh); setReadyPageKey(currentPageKey); }
      } else {
        await refreshMemberships();
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return {
    user,
    connection,
    tenants,
    membershipsLoading,
    employeeAccessDenied,
    workspaceAppDenied,
    tenantId,
    selectedTenantId,
    setTenantId,
    tenant,
    data,
    syncStatus,
    catalogPage,
    catalogSyncStatus,
    refreshCatalog,
    pendingCatalog,
    sendCatalogPending,
    pageLoading: Boolean(tenant && !data?.settings && readyPageKey !== currentPageKey),
    error,
    setError,
    busy,
    run,
    reload,
    notice,
    setNotice,
  };
}


