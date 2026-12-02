import { useEffect, useRef, useState } from "react";
import { repository } from "./repository";
import { isFirebase } from "../infrastructure/firebase";
/** Orquestra sessão, seleção de estabelecimento e mutações com erro visível. */
export function useWorkspace(activePage = "overview") {
  const [user, setUser] = useState(undefined),
    [tenants, setTenants] = useState([]),
    [membershipsLoading, setMembershipsLoading] = useState(false),
    [tenantId, setTenantId] = useState(""),
    [pageDataByKey, setPageDataByKey] = useState({}),
    [syncByKey, setSyncByKey] = useState({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null),
    [readyPageKey, setReadyPageKey] = useState("");
  const rememberedUid = useRef("");
  const pageKey = activePage || "overview";
  const currentPageKey = `${user?.uid || ""}:${tenantId}:${pageKey}`;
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
    const nextUid = nextUser?.uid || "";
    if (nextUid && rememberedUid.current && nextUid !== rememberedUid.current) {
      setPageDataByKey({});
      setSyncByKey({});
      setTenants([]);
      setTenantId("");
      setNotice(null);
      setError("");
    }
    if (nextUid) rememberedUid.current = nextUid;
    setMembershipsLoading(Boolean(nextUser));
    setUser(nextUser);
  }), []);
  async function refreshMemberships() {
    const list = typeof repository.refreshMemberships === "function"
      ? await repository.refreshMemberships()
      : await repository.memberships();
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
    const applyMemberships = (list) => {
      setTenants(list);
      setTenantId((old) =>
        list.some((x) => x.id === old) ? old : list[0]?.id || "",
      );
    };
    const onMembershipsUpdated = (event) => {
      if (active && event.detail?.uid === user.uid && Array.isArray(event.detail.data))
        applyMemberships(event.detail.data);
    };
    window.addEventListener("orbita:memberships-updated", onMembershipsUpdated);
    setMembershipsLoading(true);
    repository.memberships()
      .then((list) => { if (active) applyMemberships(list); })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setTenantId("");
        }
      })
      .finally(() => { if (active) setMembershipsLoading(false); });
    return () => {
      active = false;
      window.removeEventListener("orbita:memberships-updated", onMembershipsUpdated);
    };
  }, [user?.uid]);
  const tenant = tenants.find((x) => x.id === tenantId);
  useEffect(() => {
    setReadyPageKey("");
  }, [tenantId, user?.uid]);

  useEffect(() => {
    let active = true;
    if (!user || !tenant) {
      setReadyPageKey("");
      return () => { active = false; };
    }
    const onWorkspaceUpdate = (event) => {
      if (active && event.detail?.key === currentPageKey) mergePageData(currentPageKey, event.detail.data || {});
    };
    const onWorkspaceSync = (event) => {
      if (active && event.detail?.key === currentPageKey) {
        setSyncByKey((current) => ({ ...current, [currentPageKey]: event.detail }));
      }
    };
    window.addEventListener("orbita:workspace-updated", onWorkspaceUpdate);
    window.addEventListener("orbita:workspace-sync", onWorkspaceSync);
    const liveSalesLimit = pageKey === "overview" ? 8 : 20_000;
    const stopSales = isFirebase && ["overview", "reports", "sales"].includes(pageKey)
      ? repository.subscribeSales(tenantId, (sales, metadata = {}) => {
          if (!active) return;
          mergePageData(currentPageKey, { sales });
          setSyncByKey((current) => ({
            ...current,
            [currentPageKey]: {
              ...(current[currentPageKey] || {}),
              status: metadata.fromCache ? (current[currentPageKey]?.status || "cached") : "ok",
              lastUpdatedAt: Date.now(),
              checkedAt: metadata.fromCache ? current[currentPageKey]?.checkedAt || 0 : Date.now(),
              failedSince: 0,
            },
          }));
        }, (e) => { if (active) setError(e.message); }, liveSalesLimit)
      : null;
    const validate = () => {
      if (isFirebase && globalThis.navigator?.onLine !== false && document.visibilityState === "visible")
        void repository.validateWorkspace(tenantId, tenant.member, pageKey).catch(() => {});
    };
    const validationTimer = isFirebase ? window.setInterval(validate, 30_000) : null;
    window.addEventListener("focus", validate);
    repository.read(tenantId, tenant.member, pageKey)
      .then((partial) => {
        if (!active) return;
        mergePageData(currentPageKey, partial || {});
        setReadyPageKey(currentPageKey);
      })
      .catch((e) => {
        if (!active) return;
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
      if (typeof stopSales === "function") stopSales();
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
        repository.invalidateWorkspace(tenantId);
        repository.invalidateMemberships();
      }
      await refreshMemberships();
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
    pageLoading: Boolean(user && tenant && !data && readyPageKey !== currentPageKey),
    error,
    setError,
    busy,
    run,
    reload,
    notice,
    setNotice,
  };
}
