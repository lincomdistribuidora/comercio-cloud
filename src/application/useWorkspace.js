import { useEffect, useRef, useState } from "react";
import { repository } from "./repository";
import { isFirebase } from "../infrastructure/firebase";
import { recordClientError } from "../observability/clientErrors";
/** Orquestra sessão, seleção de estabelecimento e mutações com erro visível. */
export function useWorkspace(activePage = "overview") {
  const [user, setUser] = useState(undefined),
    [tenants, setTenants] = useState([]),
    [membershipsLoading, setMembershipsLoading] = useState(false),
    [tenantId, setTenantId] = useState(""),
    [pageDataByKey, setPageDataByKey] = useState({}),
    [syncByKey, setSyncByKey] = useState({}),
    [error, setErrorState] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null),
    [readyPageKey, setReadyPageKey] = useState(""),
    [salesListenerLimits, setSalesListenerLimits] = useState({});
  const activeUserUid = useRef("");
  const pageKey = activePage || "overview";
  function setError(message) {
    if (typeof message === "string" && message.trim()) {
      recordClientError(message, { kind: "application", page: `#/${pageKey}` });
    }
    setErrorState(message);
  }
  const currentPageKey = `${user?.uid || ""}:${tenantId}:${pageKey}`;
  const salesScopeKey = `${user?.uid || ""}:${tenantId}`;
  const requestedSalesLimit = ["sales", "reports"].includes(pageKey) ? 10_000 : 8;
  const retainedSalesLimit = salesListenerLimits[salesScopeKey] || 8;
  const liveSalesLimit = Math.max(requestedSalesLimit, retainedSalesLimit);
  const shouldListenSales = isFirebase && Boolean(user?.uid && tenantId) &&
    (["overview", "reports", "sales"].includes(pageKey) || retainedSalesLimit > 8);
  useEffect(() => {
    if (requestedSalesLimit <= retainedSalesLimit || !user?.uid || !tenantId) return;
    setSalesListenerLimits((current) => current[salesScopeKey] >= requestedSalesLimit
      ? current
      : { ...current, [salesScopeKey]: requestedSalesLimit });
  }, [requestedSalesLimit, retainedSalesLimit, salesScopeKey, tenantId, user?.uid]);
  const data = pageDataByKey[currentPageKey] || null;
  const syncStatus = syncByKey[currentPageKey] || null;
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
    activeUserUid.current = nextUid;
    if (previousUid !== nextUid) {
      setPageDataByKey({});
      setSyncByKey({});
      setTenants([]);
      setTenantId("");
      setReadyPageKey("");
      setSalesListenerLimits({});
    }
    setMembershipsLoading(Boolean(nextUser));
    setUser(nextUser);
  }), []);
  async function refreshMemberships() {
    const list = await repository.memberships();
    setTenants(list);
    setTenantId((old) =>
      list.some((x) => x.id === old) ? old : list[0]?.id || "",
    );
    return list;
  }
  useEffect(() => {
    let active = true;
    if (!user) {
      setMembershipsLoading(false);
      return () => { active = false; };
    }
    setMembershipsLoading(true);
    repository
      .memberships()
      .then((list) => {
        if (!active) return;
        setTenants(list);
        setTenantId((old) =>
          list.some((x) => x.id === old) ? old : list[0]?.id || "",
        );
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setMembershipsLoading(false);
      });
    return () => { active = false; };
  }, [user?.uid]);
  const tenant = tenants.find((x) => x.id === tenantId);
  useEffect(() => {
    setReadyPageKey("");
  }, [tenantId, user?.uid]);

  useEffect(() => {
    let active = true;
    if (!shouldListenSales || activeUserUid.current !== user?.uid) return () => { active = false; };
    const prefix = `${user.uid}:${tenantId}:`;
    const pageKeys = {
      overview: prefix + "overview",
      reports: prefix + "reports",
      sales: prefix + "sales",
    };
    const stopSales = repository.subscribeSales(tenantId, (sales, metadata = {}) => {
      if (!active || activeUserUid.current !== user.uid) return;
      const now = Date.now();
      setPageDataByKey((current) => {
        let changed = false;
        const next = { ...current };
        for (const [page, key] of Object.entries(pageKeys)) {
          if (!active || activeUserUid.current !== user.uid || !current[key]) continue;
          next[key] = { ...current[key], sales: page === "overview" ? sales.slice(0, 8) : sales };
          changed = true;
        }
        return changed ? next : current;
      });
      setSyncByKey((current) => {
        if (!active || activeUserUid.current !== user.uid) return current;
        const next = { ...current };
        for (const key of Object.values(pageKeys)) {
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
    }, (error) => { if (active && activeUserUid.current === user.uid) setError(error.message); }, liveSalesLimit);
    return () => {
      active = false;
      if (typeof stopSales === "function") stopSales();
    };
  }, [tenantId, user?.uid, shouldListenSales, liveSalesLimit]);

  useEffect(() => {
    let active = true;
    if (!user?.uid || activeUserUid.current !== user.uid || !tenant) {
      setReadyPageKey("");
      return () => { active = false; };
    }
    const onWorkspaceUpdate = (event) => {
      if (active && activeUserUid.current === user.uid && event.detail?.key === currentPageKey) mergePageData(currentPageKey, event.detail.data || {});
    };
    const onWorkspaceSync = (event) => {
      if (active && activeUserUid.current === user.uid && event.detail?.key === currentPageKey) {
        setSyncByKey((current) => ({ ...current, [currentPageKey]: event.detail }));
      }
    };
    window.addEventListener("orbita:workspace-updated", onWorkspaceUpdate);
    window.addEventListener("orbita:workspace-sync", onWorkspaceSync);
    const validate = () => {
      if (active && user?.uid && activeUserUid.current === user.uid && isFirebase && globalThis.navigator?.onLine !== false && document.visibilityState === "visible")
        void repository.validateWorkspace(tenantId, tenant.member, pageKey).catch(() => {});
    };
    const validationTimer = isFirebase ? window.setInterval(validate, 30_000) : null;
    window.addEventListener("focus", validate);
    repository.read(tenantId, tenant.member, pageKey)
      .then((partial) => {
        if (!active || activeUserUid.current !== user.uid) return;
        mergePageData(currentPageKey, partial || {});
        setReadyPageKey(currentPageKey);
      })
      .catch((e) => {
        if (!active || activeUserUid.current !== user.uid) return;
        setError(e.message);
        setSyncByKey((current) => ({ ...current, [currentPageKey]: { ...(current[currentPageKey] || {}), status: "failed", failedSince: current[currentPageKey]?.failedSince || Date.now() } }));
        setReadyPageKey(currentPageKey);
      });
    return () => {
      active = false;
      window.removeEventListener("orbita:workspace-updated", onWorkspaceUpdate);
      window.removeEventListener("orbita:workspace-sync", onWorkspaceSync);
      window.removeEventListener("focus", validate);
      if (validationTimer) window.clearInterval(validationTimer);
    };
  }, [tenantId, tenants, user?.uid, pageKey]);
  /** Executa uma ação e recarrega dados somente após confirmação do backend. */
  async function run(action, payload, targetTenantId = tenantId) {
    setBusy(true);
    setError("");
    setNotice(null);
    try {
      const result = await repository.command(targetTenantId, action, payload);
      if (result !== false) setNotice({ key: "saved" });
      if (targetTenantId === tenantId && targetTenantId) forgetTenantPages(targetTenantId);
      if (["archiveEstablishment", "restoreBackup", "setPlan", "onboard", "settings", "employee", "createEstablishment"].includes(action)) {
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
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  /** Atualiza sessão de trabalho sem alterar artificialmente o estabelecimento selecionado. */
  async function reload() {
    setBusy(true);
    setError("");
    try {
      if (isFirebase) {
        repository.invalidateMemberships();
        await Promise.all([
          refreshMemberships(),
          tenant ? repository.validateWorkspace(tenantId, tenant.member, pageKey, true) : Promise.resolve(),
        ]);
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
    tenants,
    membershipsLoading,
    tenantId,
    setTenantId,
    tenant,
    data,
    syncStatus,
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
