const STORAGE_KEY = "orbita:manual-offline:v1";
let manual = false, unavailable = false;
try { manual = globalThis.localStorage?.getItem(STORAGE_KEY) === "true"; } catch { /* armazenamento indisponível */ }
const listeners = new Set();
function notify() { for (const listener of listeners) listener(); }
export function connectionState() {
  return manual ? "manual" : globalThis.navigator?.onLine === false || unavailable ? "offline" : "online";
}
export function subscribeConnection(listener) {
  const storage = event => {
    if (event.key === STORAGE_KEY) { manual = event.newValue === "true"; notify(); }
  };
  listeners.add(listener);
  globalThis.addEventListener?.("storage", storage);
  globalThis.addEventListener?.("online", listener);
  globalThis.addEventListener?.("offline", listener);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener?.("storage", storage);
    globalThis.removeEventListener?.("online", listener);
    globalThis.removeEventListener?.("offline", listener);
  };
}
export function setManualOffline(value) {
  manual = Boolean(value);
  try { globalThis.localStorage?.setItem(STORAGE_KEY, String(manual)); } catch { /* mantém na sessão */ }
  notify();
}
export function markUnavailable(value = true) {
  if (unavailable !== value) { unavailable = value; notify(); }
}
export function withDeadline(promise, ms = 8000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(Error("O servidor não respondeu. Continue offline ou tente novamente."), { code:"functions/unavailable" })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
