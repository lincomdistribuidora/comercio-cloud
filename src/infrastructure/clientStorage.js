const MIN_FREE_BYTES = 50 * 1024 * 1024;
const SAFETY_RESERVE_BYTES = 12 * 1024 * 1024;
const PROTECTION_KEY = "orbita:cache-protection-opt-out:v1";
let protectionOptOut = false;
try { protectionOptOut = globalThis.localStorage?.getItem(PROTECTION_KEY) === "true"; } catch { /* Sessão sem armazenamento. */ }

// O StorageManager não dispõe de um método para revogar persist(). A preferência
// é do dispositivo/origem, assim como a permissão real, e não apaga nenhum dado.
export function cacheProtectionOptedOut() {
  try {
    const saved = globalThis.localStorage?.getItem(PROTECTION_KEY);
    if (saved !== null && saved !== undefined) protectionOptOut = saved === "true";
  } catch { /* Mantém a preferência da sessão. */ }
  return protectionOptOut;
}

export function setCacheProtectionOptOut(value) {
  protectionOptOut = Boolean(value);
  try { globalThis.localStorage?.setItem(PROTECTION_KEY, String(protectionOptOut)); } catch { /* Sessão apenas. */ }
  emitStorageEvent("orbita:storage-refresh");
}

function emitStorageEvent(name, detail = {}) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(name, { detail }));
}

export async function inspectClientStorage() {
  const storage = globalThis.navigator?.storage;
  if (!storage) return { supported: false, persistentSupported: false, persisted: false, low: false, protectionOptedOut: cacheProtectionOptedOut() };
  let estimate = {};
  try { estimate = await storage.estimate?.() || {}; } catch { /* Best-effort local operation; continue with the safe fallback. */ }
  let persisted = false;
  try { persisted = await storage.persisted?.() || false; } catch { /* Best-effort local operation; continue with the safe fallback. */ }
  const usage = Number(estimate.usage) || 0;
  const quota = Number(estimate.quota) || 0;
  const available = quota > 0 ? Math.max(0, quota - usage) : null;
  const low = available !== null && (available < MIN_FREE_BYTES || usage / quota >= 0.92);
  return {
    supported: typeof storage.estimate === "function",
    persistentSupported: typeof storage.persist === "function",
    persisted,
    protectionOptedOut: cacheProtectionOptedOut(),
    usage,
    quota,
    available,
    low,
  };
}

export async function canStoreLocally(bytes = 0) {
  const status = await inspectClientStorage();
  if (!status.supported) return true;
  if (status.low || (status.available !== null && status.available < bytes + SAFETY_RESERVE_BYTES)) {
    emitStorageEvent("orbita:storage-warning", {
      reason: "low-space",
      available: status.available,
      usage: status.usage,
      quota: status.quota,
    });
    return false;
  }
  return true;
}

export async function requestPersistentStorage({ userInitiated = false } = {}) {
  if (cacheProtectionOptedOut() && !userInitiated) return false;
  if (userInitiated) setCacheProtectionOptOut(false);
  const storage = globalThis.navigator?.storage;
  if (!storage || typeof storage.persist !== "function") {
    emitStorageEvent("orbita:storage-refresh");
    return false;
  }
  let granted = false;
  try { granted = await storage.persist(); } catch { /* Best-effort local operation; continue with the safe fallback. */ }
  emitStorageEvent(granted ? "orbita:storage-refresh" : "orbita:storage-warning", {
    reason: granted ? "refreshed" : "persistence-denied",
  });
  return granted;
}

export function reportStorageProblem(reason) {
  emitStorageEvent("orbita:storage-warning", { reason });
}

export function refreshStorageStatus() {
  emitStorageEvent("orbita:storage-refresh");
}
