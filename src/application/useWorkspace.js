import { useEffect, useState } from "react";
import { repository } from "./repository";
/** Orquestra sessão, seleção de estabelecimento e mutações com erro visível. */
export function useWorkspace() {
  const [user, setUser] = useState(undefined),
    [tenants, setTenants] = useState([]),
    [membershipsLoading, setMembershipsLoading] = useState(false),
    [tenantId, setTenantId] = useState(""),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null);
  useEffect(() => repository.observe((nextUser) => {
    setMembershipsLoading(Boolean(nextUser));
    setData(null);
    setTenants([]);
    setTenantId("");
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
    setData(null);
    setNotice(null);
    setError("");
    setTenants([]);
    setTenantId("");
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
    let active = true;
    setData(null);
    if (tenant)
      repository
        .read(tenantId, tenant.member)
        .then((d) => {
          if (active) setData(d);
        })
        .catch((e) => setError(e.message));
    return () => {
      active = false;
    };
  }, [tenantId, tenants]);
  /** Executa uma ação e recarrega dados somente após confirmação do backend. */
  async function run(action, payload, targetTenantId = tenantId) {
    setBusy(true);
    setError("");
    setNotice(null);
    try {
      const result = await repository.command(targetTenantId, action, payload);
      if (result !== false) setNotice({ key: "saved" });
      if (
        action === "archiveEstablishment" ||
        action === "restoreBackup" ||
        action === "setPlan" ||
        action === "onboard" ||
        action === "settings" ||
        action === "websiteSettings" ||
        action === "employee" ||
        action === "createEstablishment"
      )
        await refreshMemberships();
      else if (targetTenantId === tenantId) setData(await repository.read(tenantId, tenant.member));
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
    error,
    setError,
    busy,
    run,
    reload,
    notice,
    setNotice,
  };
}
