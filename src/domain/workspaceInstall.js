import { workspaceAppRequest, workspaceAppUrl, workspaceAppIdentity, workspaceAppScope, workspaceManifestUrl } from "./workspaceApp.js";

export const DEV_INSTALL_WORKER = "/workspace-install-dev-sw.js";

export function workspaceInstallUrl(role, tenant, store) {
  const target = workspaceAppUrl(role, tenant, store);
  if (!target) return "";
  const url = new URL(target, "https://orbita.invalid");
  url.searchParams.set("install", "1");
  return url.pathname + url.search + url.hash;
}

export function workspaceInstallRequested(location, role, tenant) {
  const request = workspaceAppRequest(location);
  return request?.role === role && request.tenant === tenant &&
    new URLSearchParams(location.search).get("install") === "1";
}

export function devInstallScope(location) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return "";
  const request = workspaceAppRequest(location);
  return request ? workspaceAppScope(request.role, request.tenant) : "";
}

export function isDevInstallWorker(worker) {
  try { return Boolean(worker && new URL(worker.scriptURL).pathname === DEV_INSTALL_WORKER); }
  catch { return false; }
}

// Keep the captured browser event tied to the verified company manifest.
// Consuming it immediately prevents retrying the same one-shot native dialog.
export function matchingInstallPrompt(host, manifest) {
  const prompt = host.__orbitaInstallPrompt;
  return manifest && host.__orbitaInstallPromptManifest === manifest &&
    typeof prompt?.prompt === "function" ? prompt : null;
}
export function takeInstallPrompt(host, manifest) {
  const prompt = matchingInstallPrompt(host, manifest);
  if (prompt) {
    host.__orbitaInstallPrompt = null;
    host.__orbitaInstallPromptManifest = null;
  }
  return prompt;
}

// Chromium returns only apps it can verify. Never infer installed from absence
// of a prompt, display-mode, company name or an unrelated app's ID.
export function workspaceInstallationStatus(apps, role, tenant, name, store, origin) {
  const id = workspaceAppIdentity(role, tenant);
  const manifest = workspaceManifestUrl(role, tenant, name, store);
  const legacyRoot = role === "adm" ? "/adm/" : "/vendedor/";
  const absolute = value => {
    try { return value ? new URL(value, origin).href : ""; } catch { return ""; }
  };
  const matches = (entry, expectedId, expectedUrl) => entry?.platform === "webapp" &&
    (entry.id ? absolute(entry.id) === absolute(expectedId) : absolute(entry.url) === absolute(expectedUrl));
  const rows = Array.isArray(apps) ? apps : [];
  return {
    installed: Boolean(id && rows.some(entry => matches(entry, id, manifest))),
    legacy: rows.some(entry => matches(entry, "/", "/manifest.webmanifest") ||
      matches(entry, legacyRoot, role === "adm" ? "/adm.webmanifest" : "/seller.webmanifest")),
  };
}

export function alternativeLocalInstallUrl(location, role, tenant, store) {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return "";
  const target = workspaceInstallUrl(role, tenant, store);
  if (!target) return "";
  const url = new URL(target, location.origin);
  url.hostname = location.hostname === "localhost" ? "127.0.0.1" : "localhost";
  return url.href;
}
