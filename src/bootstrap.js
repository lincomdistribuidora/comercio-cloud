import { isMirror } from "./infrastructure/mirrorSession.js";
import { isSellerAppPath } from "./domain/sellerApp.js";
import { employeeLoginPath } from "./domain/employeeAccess.js";

if (!isMirror && isSellerAppPath(window.location.pathname)) {
  const path = employeeLoginPath(window.location.hash);
  if (path) localStorage.setItem("orbita:seller-login-path", path);
  else if (!window.location.hash) {
    const saved = employeeLoginPath(localStorage.getItem("orbita:seller-login-path"));
    window.location.hash = saved || "/login";
  }
}

const isLocalDevelopment = ["localhost", "127.0.0.1"].includes(window.location.hostname);

async function clearLegacyLocalServiceWorker() {
  if (import.meta.env.PROD && import.meta.env.VITE_ENABLE_OFFLINE_SHELL === "true") return;
  if (isMirror || !isLocalDevelopment || !("serviceWorker" in navigator)) return;

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const isControlled = Boolean(navigator.serviceWorker.controller);
    if (!registrations.length && !isControlled) return;

    await Promise.all(registrations.map((registration) => registration.unregister()));
    if ("caches" in window) {
      await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
    }

    const cleanupKey = `orbita:dev-worker-cleaned:v2:${window.location.origin}`;
    if (sessionStorage.getItem(cleanupKey) !== "1") {
      sessionStorage.setItem(cleanupKey, "1");
      window.location.reload();
      return;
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


