import { isMirror } from "./mirrorSession.js";
import { isSellerAppPath } from "../domain/sellerApp.js";
/** Interface de desenvolvimento: dados compartilhados, sessão HttpOnly por navegador. */
const listeners = new Set();
async function call(method, ...args) {
  const response = await fetch("/__orbita", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(isSellerAppPath(window.location.pathname) ? { "X-Orbita-Session": "seller" } : {}) },
    body: JSON.stringify({ method, args }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Servidor local indisponível.");
  return result;
}
async function notify() {
  const user = await call("session");
  listeners.forEach((callback) => callback(user));
}
export const localServerRepository = new Proxy(
  {
    observe(callback) {
      listeners.add(callback);
      call("session")
        .then(callback)
        .catch(() => callback(null));
      return () => listeners.delete(callback);
    },
  },
  {
    get(target, name) {
      if (name in target) return target[name];
      return async (...args) => {
        const result = await call(name, ...args);
        if (
          ["login", "logout", "registerOwner", "setupLocalAdmin"].includes(name)
        )
          await notify();
        return result;
      };
    },
  },
);
export const sharedLocal =
  !isMirror && import.meta.env.DEV && import.meta.env.VITE_LOCAL_SERVER !== "false";
