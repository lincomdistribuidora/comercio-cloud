import { employeeLoginPath } from "./employeeAccess.js";
import { isSellerAppPath } from "./sellerApp.js";

export function workspaceAppRole(path = "") {
  if (path === "/adm" || path.startsWith("/adm/")) return "adm";
  return isSellerAppPath(path) ? "seller" : "";
}
export function workspaceAppRequest(location) {
  const role = workspaceAppRole(location?.pathname);
  const params = new URLSearchParams(location?.search || "");
  // The canonical path wins over any query supplied by an external link.
  const pathTenant = /^\/(?:adm|vendedor)\/([a-zA-Z0-9_-]{1,150})\/?$/.exec(location?.pathname || "")?.[1];
  const tenant = pathTenant || params.get("tenant") || "";
  return role && /^[a-zA-Z0-9_-]{1,150}$/.test(tenant)
    ? { role, tenant, store: employeeLoginPath(params.get("store") || "") } : null;
}
// Selection is based exclusively on the authorized memberships returned by Firebase.
export function workspaceAppMemberships(rows, request) {
  if (!request) return rows;
  const role = request.role === "adm" ? "owner" : "seller";
  return rows.filter(row => row.id === request.tenant && row.member?.role === role);
}
export function workspaceAppIdentity(role, tenant) {
  if (!["adm", "seller"].includes(role) || !/^[a-zA-Z0-9_-]{1,150}$/.test(tenant || "")) return "";
  // Preserve the ID of the original company-specific apps across scope changes.
  return (role === "adm" ? "/adm/" : "/vendedor/") + "?tenant=" + encodeURIComponent(tenant);
}
export function workspaceAppScope(role, tenant) {
  return workspaceAppIdentity(role, tenant) ? (role === "adm" ? "/adm/" : "/vendedor/") + tenant + "/" : "";
}
export function workspaceAppUrl(role, tenant, store = "") {
  const scope = workspaceAppScope(role, tenant);
  if (!scope) return "";
  const params = new URLSearchParams({ tenant });
  if (employeeLoginPath(store)) params.set("store", employeeLoginPath(store));
  return scope + "?" + params + "#/app";
}
export function workspaceManifestUrl(role, tenant, name, store = "") {
  if (!workspaceAppUrl(role, tenant, store) || !String(name || "").trim()) return "";
  return "/workspace-manifest.webmanifest?" + new URLSearchParams({ role, tenant, name: String(name).trim().slice(0, 100), store: employeeLoginPath(store) });
}

// Migrate bookmarked /adm/?tenant=... and /vendedor/?tenant=... links without changing identity.
export function canonicalWorkspaceLocation(location) {
  const request = workspaceAppRequest(location);
  if (!request) return "";
  const params = new URLSearchParams(location.search);
  params.set("tenant", request.tenant);
  const path = workspaceAppScope(request.role, request.tenant);
  const target = path + "?" + params + (location.hash || "#/app");
  return target === location.pathname + location.search + location.hash ? "" : target;
}
