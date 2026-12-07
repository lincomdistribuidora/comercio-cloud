import { canStoreLocally, reportStorageProblem, refreshStorageStatus } from "./clientStorage";

const DB_NAME = "orbita-media-cache-v1";
const STORE_NAME = "blobs";
const MAX_CACHE_BYTES = 120 * 1024 * 1024;
let dbPromise = null;

function openDb() {
  if (!("indexedDB" in globalThis)) {
    reportStorageProblem("unavailable");
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => {
        reportStorageProblem("unavailable");
        resolve(null);
      };
    });
  }
  return dbPromise;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Falha no cache local."));
  });
}

async function removeKeys(db, keys) {
  if (!keys.length) return;
  await new Promise((resolve) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    keys.forEach((key) => store.delete(key));
    transaction.oncomplete = transaction.onerror = transaction.onabort = () => resolve();
  });
}

async function pruneToFit(db, incomingBytes, exceptKey) {
  const entries = await requestResult(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll());
  let total = entries.reduce((sum, entry) => sum + (Number(entry.bytes) || 0), 0);
  const remove = [];
  const oldestFirst = entries
    .filter((entry) => entry.key !== exceptKey)
    .sort((a, b) => (a.lastAccessedAt || a.cachedAt || 0) - (b.lastAccessedAt || b.cachedAt || 0));
  for (const entry of oldestFirst) {
    if (total + incomingBytes <= MAX_CACHE_BYTES) break;
    remove.push(entry.key);
    total -= Number(entry.bytes) || 0;
  }
  await removeKeys(db, remove);
  return total + incomingBytes <= MAX_CACHE_BYTES;
}

export const mediaCache = {
  makeKey(tenantId, id, category, isPublic = false, uid = "anonymous") {
    const scope = isPublic ? "public" : (uid || "anonymous");
    return JSON.stringify([scope, tenantId, isPublic ? "public" : "private", category, id]);
  },
  async get(key) {
    try {
      const db = await openDb();
      if (!db) return null;
      const entry = await requestResult(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key));
      if (!entry?.blob) return null;
      entry.lastAccessedAt = Date.now();
      try { void db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put(entry); } catch { /* Best-effort local operation; continue with the safe fallback. */ }
      return entry.blob;
    } catch {
      reportStorageProblem("unavailable");
      return null;
    }
  },
  async put(key, tenantId, blob) {
    if (!(blob instanceof Blob) || blob.size > MAX_CACHE_BYTES) {
      reportStorageProblem("asset-too-large");
      return false;
    }
    if (!(await canStoreLocally(blob.size))) return false;
    try {
      const db = await openDb();
      if (!db) return false;
      const fits = await pruneToFit(db, blob.size, key);
      if (!fits) {
        reportStorageProblem("cache-limit");
        return false;
      }
      const now = Date.now();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put({
          key,
          tenantId,
          blob,
          bytes: blob.size,
          cachedAt: now,
          lastAccessedAt: now,
        });
        transaction.oncomplete = () => resolve();
        transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error("Falha ao salvar mídia no dispositivo."));
      });
      refreshStorageStatus();
      return true;
    } catch {
      reportStorageProblem("quota");
      return false;
    }
  },
  async removeObject(tenantId, id, category, isPublic = false) {
    try {
      const db = await openDb();
      if (!db) return;
      const entries = await requestResult(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll());
      const keys = entries.filter((entry) => {
        try {
          const [scope, cachedTenant, visibility, cachedCategory, cachedId] = JSON.parse(entry.key);
          return cachedTenant === tenantId && visibility === (isPublic ? "public" : "private") &&
            cachedCategory === category && cachedId === id && (isPublic ? scope === "public" : scope !== "public");
        } catch { return false; }
      }).map((entry) => entry.key);
      await removeKeys(db, keys);
      refreshStorageStatus();
    } catch { /* Best-effort local operation; continue with the safe fallback. */ }
  },
  async removeTenant(tenantId) {
    try {
      const db = await openDb();
      if (!db) return;
      const entries = await requestResult(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll());
      await removeKeys(db, entries.filter((entry) => entry.tenantId === tenantId).map((entry) => entry.key));
      refreshStorageStatus();
    } catch { /* Best-effort local operation; continue with the safe fallback. */ }
  },
};
