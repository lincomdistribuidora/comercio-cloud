const isLocalDevelopment = ["localhost", "127.0.0.1"].includes(window.location.hostname);

async function clearLegacyLocalServiceWorker() {
  if (import.meta.env.PROD && import.meta.env.VITE_ENABLE_OFFLINE_SHELL === "true") return;
  if (!isLocalDevelopment || !("serviceWorker" in navigator)) return;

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
  await clearLegacyLocalServiceWorker();
  await import("./main.jsx");
})();

