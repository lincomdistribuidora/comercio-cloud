import { employeeLoginPath } from "./employeeAccess.js";
import { isSellerAppPath } from "./sellerApp.js";

export function workspaceAppRole(path = "") {
  if (path === "/adm" || path.startsWith("/adm/")) return "adm";
  return isSellerAppPath(path) ? "seller" : "";
}
export function workspaceAppRequest(location) {
  const role = workspaceAppRole(location?.pathname);
  const params = new URLSearchParams(location?.search || "");
  const tenant = params.get("tenant") || "";
  return role && /^[a-zA-Z0-9_-]{1,150}$/.test(tenant)
    ? { role, tenant, store: employeeLoginPath(params.get("store") || "") } : null;
}
// Selection is based exclusively on the authorized memberships returned by Firebase.
export function workspaceAppMemberships(rows, request) {
  if (!request) return rows;
  const role = request.role === "adm" ? "owner" : "seller";
  return rows.filter(row => row.id === request.tenant && row.member?.role === role);
}
export function workspaceAppUrl(role, tenant, store = "") {
  if (!["adm", "seller"].includes(role) || !/^[a-zA-Z0-9_-]{1,150}$/.test(tenant || "")) return "";
  const params = new URLSearchParams({ tenant });
  if (employeeLoginPath(store)) params.set("store", employeeLoginPath(store));
  return (role === "adm" ? "/adm/" : "/vendedor/") + "?" + params + "#/app";
}
export function workspaceManifestUrl(role, tenant, name, store = "") {
  if (!workspaceAppUrl(role, tenant, store) || !String(name || "").trim()) return "";
  return "/workspace-manifest.webmanifest?" + new URLSearchParams({ role, tenant, name: String(name).trim().slice(0, 100), store: employeeLoginPath(store) });
}
