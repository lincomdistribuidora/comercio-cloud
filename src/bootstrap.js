import { isMirror } from "./infrastructure/mirrorSession.js";
import { isSellerAppPath } from "./domain/sellerApp.js";
import { employeeLoginPath } from "./domain/employeeAccess.js";
import { canonicalWorkspaceLocation } from "./domain/workspaceApp.js";
import { isDevInstallWorker } from "./domain/workspaceInstall.js";

const canonical = !isMirror && canonicalWorkspaceLocation(window.location);
if (canonical) window.history.replaceState(window.history.state, "", canonical);

if (!isMirror && isSellerAppPath(window.location.pathname)) {
  const path = employeeLoginPath(window.location.hash);
  if (path) localStorage.setItem("orbita:seller-login-path", path);
  else if (!window.location.hash) {
    const saved = employeeLoginPath(localStorage.getItem("orbita:seller-login-path"));
    window.location.hash = saved || "/login";
  }
}

const isLocalDevelopment = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

async function clearLegacyLocalServiceWorker() {
  if (isMirror || !isLocalDevelopment || !("serviceWorker" in navigator)) return;
  const preserveOffline = import.meta.env.PROD && (import.meta.env.VITE_USE_EMULATORS !== "true" || import.meta.env.VITE_ENABLE_OFFLINE_SHELL === "true");
  const preserveDevInstaller = import.meta.env.DEV;
  // Dev's scoped install-only worker never serves cached modules. Conversely,
  // a compiled preview must remove it so its root offline worker can take over.
  const shouldRemove = worker => isDevInstallWorker(worker) ? !preserveDevInstaller : new URL(worker.scriptURL).pathname === "/sw.js" && !preserveOffline;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const stale = registrations.filter(registration =>
      [registration.active, registration.waiting, registration.installing].some(worker => worker && shouldRemove(worker)));
    const controller = navigator.serviceWorker.controller;
    const staleController = controller && shouldRemove(controller);
    const cleanupKey = `orbita:dev-worker-cleaned:v3:${window.location.origin}:${preserveOffline ? "offline" : preserveDevInstaller ? "dev" : "preview"}`;
    if (!stale.length && !staleController) { sessionStorage.removeItem(cleanupKey); return; }

    await Promise.all(stale.map(registration => registration.unregister()));
    if (!preserveOffline && "caches" in window) {
      // Never remove unrelated application/cache data.
      await Promise.all((await caches.keys()).filter(name => name.startsWith("orbita-app-shell-")).map(name => caches.delete(name)));
    }

    if (staleController) {
      if (sessionStorage.getItem(cleanupKey) !== "1") {
        sessionStorage.setItem(cleanupKey, "1");
        window.location.reload();
      }
    }
  } catch {
    // O aplicativo continua iniciando se a limpeza não estiver disponível.
  }
}

(async () => {
  if (isMirror) { document.getElementById("root").textContent="Retorne ao espelho pela administração."; return; }
  await clearLegacyLocalServiceWorker();
  await import("./main.jsx");
})();


