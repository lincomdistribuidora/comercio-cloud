import { isPlatformOperator } from "../../functions/src/domain/platformOperator.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  getIdTokenResult,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithPopup,
  sendEmailVerification,
} from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { firebase } from "./firebase";
import { canStoreLocally, reportStorageProblem, refreshStorageStatus } from "./clientStorage";
import { syncStore } from "./syncStore.js";
import { flushQueue, isNetworkFailure, isQueueable, queueCommand } from "../application/offlineSync.js";
import { BACKUP_COLLECTIONS, makeBackup } from "../domain/backup.js";
import { readDeviceBackup, syncPreferences } from "../application/deviceSync.js";
import { flushMedia, isMediaNetworkFailure } from "./firebaseMediaStore.js";

const MEMBERSHIPS_CACHE_TTL_MS = 15_000;
const INSTAGRAM_STATUS_CACHE_TTL_MS = 5 * 60_000;
const WORKSPACE_REVALIDATE_MS = 5 * 60_000;
const WORKSPACE_RETRY_MS = 30_000;
const OWNED_REVALIDATE_MS = 5 * 60_000;
const CACHE_DB_NAME = "orbita-local-data-v1", CACHE_STORE = "records";
const workspaceCache = new Map(), workspaceInflight = new Map(), validationInflight = new Map();
const membershipsCache = new Map(), membershipsInflight = new Map();
const instagramStatusCache = new Map(), instagramStatusInflight = new Map();
const instagramCacheKey = (tenantId) => `${firebase.auth.currentUser?.uid || "anonymous"}:${tenantId}`;
const ownedCache = new Map(), ownedInflight = new Map();
const workspaceEpoch = new Map();
let observedUid = null, cacheDbPromise = null;
function trimMap(map, limit = 36) { while (map.size > limit) map.delete(map.keys().next().value); }
function openCacheDb() {
  if (!("indexedDB" in globalThis)) return Promise.resolve(null);
  if (!cacheDbPromise) cacheDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(CACHE_DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(CACHE_STORE)) req.result.createObjectStore(CACHE_STORE, { keyPath: "key" }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = () => { reportStorageProblem("unavailable"); resolve(null); };
    } catch { reportStorageProblem("unavailable"); resolve(null); }
  });
  return cacheDbPromise;
}
async function persistentGet(key) {
  try {
    const db = await openCacheDb(); if (!db) return null;
    return await new Promise((resolve) => {
      const req = db.transaction(CACHE_STORE, "readonly").objectStore(CACHE_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { reportStorageProblem("unavailable"); return null; }
}
async function persistentPut(entry) {
  let bytes;
  try { bytes = new TextEncoder().encode(JSON.stringify(entry.data ?? null)).byteLength; } catch { bytes = 0; }
  if (!(await canStoreLocally(bytes))) return false;
  try {
    const db = await openCacheDb();
    if (!db) { reportStorageProblem("unavailable"); return false; }
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(CACHE_STORE, "readwrite");
      transaction.objectStore(CACHE_STORE).put(entry);
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error("Falha no cache local."));
    });
    refreshStorageStatus();
    return true;
  } catch {
    reportStorageProblem("quota");
    return false;
  }
}
async function persistentDelete(predicate) {
  try {
    const db = await openCacheDb(); if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(CACHE_STORE, "readwrite"), req = tx.objectStore(CACHE_STORE).openCursor();
      req.onsuccess = () => { const cur = req.result; if (!cur) return; if (predicate(cur.value.key)) cur.delete(); cur.continue(); };
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  } catch { reportStorageProblem("unavailable"); }
}
function emit(name, detail) { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(name, { detail })); }
function invalidateWorkspace(tenantId = "") {
  const uid = firebase.auth.currentUser?.uid || "anonymous";
  if (!tenantId) {
    workspaceCache.clear(); workspaceInflight.clear(); workspaceEpoch.clear(); validationInflight.clear();
    ownedCache.clear(); ownedInflight.clear();
    return;
  }
  workspaceEpoch.set(tenantId, (workspaceEpoch.get(tenantId) || 0) + 1);
  const marker = `:${tenantId}:`;
  for (const key of workspaceCache.keys()) if (key.includes(marker)) workspaceCache.delete(key);
  for (const key of workspaceInflight.keys()) if (key.includes(marker)) workspaceInflight.delete(key);
  const prefix = `workspace:${uid}:${tenantId}:`;
  void persistentDelete((key) => key.startsWith(prefix));
}
function invalidateMemberships() { membershipsCache.clear(); membershipsInflight.clear(); }
function invalidateAfterWrite(tenantId) { invalidateWorkspace(tenantId); invalidateMemberships(); }
export const firebaseRepository = {
  currentUid() { return firebase.auth.currentUser?.uid || ""; },
  async assertOwner(tenantId) {
    const rows = await this.memberships();
    if (!rows.some((row) => row.id === tenantId && row.member?.role === "owner"))
      throw Error("Apenas o proprietário pode gerenciar o backup.");
  },
  async backupInfo(tenantId) {
    return (await httpsCallable(firebase.functions, "tenantData")({ tenantId, action: "backupInfo" })).data;
  },
  async exportBackup(tenantId) {
    if (globalThis.navigator?.onLine === false) throw Error("Conecte-se para gerar um novo backup do Firebase.");
    const call = httpsCallable(firebase.functions, "tenantData", { timeout: 120000 });
    const info = async () => (await call({ tenantId, action: "backupInfo" })).data;
    const first = await info();
    const data = { settings: first.settings };
    for (const collection of BACKUP_COLLECTIONS) {
      const rows = [];
      let cursor = null;
      do {
        const page = (await call({ tenantId, action: "backupPage", collection, cursor })).data;
        rows.push(...page.records);
        if (rows.length > 20000) throw Error("A coleção excede o limite de 20.000 registros do backup.");
        cursor = page.nextCursor;
      } while (cursor);
      data[collection] = rows;
    }
    if ((await info()).revision !== first.revision)
      throw Error("Os dados mudaram durante o backup. Tente novamente.");
    return makeBackup(data, first);
  },
  /** Assina mudanças de sessão autenticadas pelo Firebase Auth. */
  observe(cb) {
    return onAuthStateChanged(firebase.auth, async (user) => {
      const nextUid = user?.uid || null;
      if (observedUid !== nextUid) observedUid = nextUid;
      if (!user) {
        cb(null);
        return;
      }
      try {
        const token = await getIdTokenResult(user);
        cb({
          uid: user.uid,
          name: user.displayName || "",
          email: user.email,
          photoURL: user.photoURL || "",
          platformAdmin: isPlatformOperator(token.claims),
        });
      } catch {
        cb({
          uid: user.uid,
          name: user.displayName || "",
          email: user.email,
          photoURL: user.photoURL || "",
          platformAdmin: false,
        });
      }
    });
  },
  /** Autentica ou cria uma conta real; associação de loja ocorre separadamente. */
  async login(email, password, register = false) {
    const fn = register
      ? createUserWithEmailAndPassword
      : signInWithEmailAndPassword;
    return (await fn(firebase.auth, email, password)).user;
  },
  async loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    return (await signInWithPopup(firebase.auth, provider)).user;
  },
  async linkGoogleToCurrentUser(user) {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    return (await linkWithPopup(user, provider)).user;
  },
  async sendVerificationEmail(user) {
    await sendEmailVerification(user);
  },
  async logout() {
    // Os caches são separados pelo UID e permanecem disponíveis para o próximo login.
    await signOut(firebase.auth);
  },
  async resetPassword(email) {
    await sendPasswordResetEmail(firebase.auth, email);
  },
  /** Recupera associações pelo servidor, sem consultas globais de empresas. */
  async memberships() {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    if (globalThis.navigator?.onLine === false) {
      const saved = await persistentGet(`memberships:${uid}`);
      if (saved && firebase.auth.currentUser?.uid === uid) return saved.data;
      throw Error("Sem conexão e sem associações salvas neste dispositivo.");
    }
    const cached = membershipsCache.get(uid);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (membershipsInflight.has(uid)) return membershipsInflight.get(uid);
    const request = httpsCallable(firebase.functions, "memberships")({})
      .then(async ({ data }) => {
        membershipsCache.set(uid, { value: data, expiresAt: Date.now() + MEMBERSHIPS_CACHE_TTL_MS });
        const safe = data.map((row) => {
          const { voiceProfile: _voiceProfile, voiceConsent: _voiceConsent, ...member } = row.member || {};
          return { ...row, member };
        });
        await persistentPut({ key: `memberships:${uid}`, data: safe, validatedAt: Date.now() });
        trimMap(membershipsCache, 8);
        return data;
      })
      .catch(async (error) => {
        if (!isNetworkFailure(error) || firebase.auth.currentUser?.uid !== uid) throw error;
        const saved = await persistentGet(`memberships:${uid}`);
        if (!saved || firebase.auth.currentUser?.uid !== uid) throw error;
        return saved.data;
      })
      .finally(() => { if (membershipsInflight.get(uid) === request) membershipsInflight.delete(uid); });
    membershipsInflight.set(uid, request);
    return request;
  },
  invalidateMemberships() { invalidateMemberships(); },
  /** Empresas ficam no dispositivo; ao abrir, os dados salvos aparecem antes da revalidação. */
  async ownedEstablishments(force = false) {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    let cached = ownedCache.get(uid);
    if (!cached) {
      const saved = await persistentGet(`owned:${uid}`);
      if (saved) { cached = { value: saved.data, revision: saved.revision || 0, validatedAt: saved.validatedAt || 0, updatedAt: saved.updatedAt || saved.validatedAt || 0 }; ownedCache.set(uid, cached); }
    }
    if (!force && cached) {
      if (Date.now() - cached.validatedAt >= OWNED_REVALIDATE_MS) void this.validateOwned(uid).catch(() => {});
      return cached.value;
    }
    return this.refreshOwned(uid);
  },
  async refreshOwned(uid = firebase.auth.currentUser?.uid || "anonymous") {
    if (ownedInflight.has(uid)) return ownedInflight.get(uid);
    const request = httpsCallable(firebase.functions, "ownedEstablishments")({})
      .then(async ({ data }) => {
        const value = Array.isArray(data) ? data : (data.establishments || []);
        const entry = { value, revision: Number(data.revision) || 0, validatedAt: Date.now() };
        ownedCache.set(uid, entry); trimMap(ownedCache, 8);
        await persistentPut({ key: `owned:${uid}`, data: value, revision: entry.revision, validatedAt: entry.validatedAt });
        emit("orbita:owned-updated", { uid, data: value });
        return value;
      })
      .finally(() => { if (ownedInflight.get(uid) === request) ownedInflight.delete(uid); });
    ownedInflight.set(uid, request); return request;
  },
  async validateOwned(uid = firebase.auth.currentUser?.uid || "anonymous") {
    const cached = ownedCache.get(uid) || await persistentGet(`owned:${uid}`);
    if (!cached) return this.refreshOwned(uid);
    const current = cached.value ? cached : { value: cached.data, revision: cached.revision || 0, validatedAt: cached.validatedAt || 0 };
    if (Date.now() - (current.attemptedAt || current.validatedAt) < OWNED_REVALIDATE_MS) return current.value;
    current.attemptedAt = Date.now();
    ownedCache.set(uid, current);
    const { data: check } = await httpsCallable(firebase.functions, "ownedEstablishments")({ checkOnly: true });
    if (Number(check.revision) !== current.revision || Boolean(check.sponsorEligible) !== Boolean(current.value[0]?.sponsorEligible)) return this.refreshOwned(uid);
    current.validatedAt = Date.now();
    ownedCache.set(uid, current);
    await persistentPut({ key: `owned:${uid}`, data: current.value, revision: current.revision, validatedAt: current.validatedAt });
    return current.value;
  },
  /** Cache persistente por usuário/empresa/página com checagem leve da revisão do servidor. */
  async read(tenantId, _member, page = "overview") {
    const uid = firebase.auth.currentUser?.uid;
    if (!uid) return null;
    const key = `${uid}:${tenantId}:${page}`;
    let cached = workspaceCache.get(key);
    const preferences = await syncPreferences(uid, tenantId);
    if (!cached && preferences.cache) {
      const saved = await persistentGet(`workspace:${key}`);
      if (firebase.auth.currentUser?.uid !== uid) return null;
      if (saved) { cached = { value: saved.data, revision: saved.revision || 0, validatedAt: saved.validatedAt || 0, updatedAt: saved.updatedAt || saved.validatedAt || 0 }; workspaceCache.set(key, cached); trimMap(workspaceCache); }
    }
    if (firebase.auth.currentUser?.uid !== uid) return null;
    if (cached) {
      if (globalThis.navigator?.onLine !== false) {
        try { return await this.validateWorkspace(tenantId, _member, page, true); }
        catch (error) { if (!isNetworkFailure(error)) throw error; }
      }
      emit("orbita:workspace-sync", {
        key,
        status: globalThis.navigator?.onLine === false ? "cached" : cached.lastValidationFailed ? "failed" : "ok",
        checkedAt: cached.validatedAt || 0,
        lastUpdatedAt: cached.updatedAt || cached.validatedAt || 0,
        failedSince: cached.failedSince || 0,
      });
      if (Date.now() - cached.validatedAt >= WORKSPACE_REVALIDATE_MS) void this.validateWorkspace(tenantId, _member, page).catch(() => {});
      return cached.value;
    }
    if (_member?.role === "owner") {
      try {
        if (globalThis.navigator?.onLine === false) {
          const backup = await readDeviceBackup(uid, tenantId);
          if (backup) return { ...backup.data, revision: backup.source.revision };
        }
        return await this.fetchWorkspace(tenantId, page, key);
      } catch (error) {
        if (!isNetworkFailure(error)) throw error;
        const backup = await readDeviceBackup(uid, tenantId);
        if (backup) return { ...backup.data, revision: backup.source.revision };
        throw error;
      }
    }
    return this.fetchWorkspace(tenantId, page, key);
  },
  async fetchWorkspace(tenantId, page = "overview", key) {
    const uid = firebase.auth.currentUser?.uid;
    if (!uid) return null;
    const requestKey = key || `${uid}:${tenantId}:${page}`;
    if (!requestKey.startsWith(`${uid}:`)) return null;
    if (workspaceInflight.has(requestKey)) return workspaceInflight.get(requestKey);
    const epoch = workspaceEpoch.get(tenantId) || 0;
    const request = httpsCallable(firebase.functions, "workspace")({ tenantId, page }).then(async ({ data }) => {
      if (firebase.auth.currentUser?.uid === uid && (workspaceEpoch.get(tenantId) || 0) === epoch) {
        const fetchedAt = Date.now();
        const entry = { value: data, revision: Number(data.revision) || 0, validatedAt: fetchedAt, updatedAt: fetchedAt, lastValidationFailed: false, failedSince: 0 };
        workspaceCache.set(requestKey, entry); trimMap(workspaceCache);
        if ((await syncPreferences(uid, tenantId)).cache)
          await persistentPut({ key: `workspace:${requestKey}`, data, revision: entry.revision, validatedAt: entry.validatedAt, updatedAt: entry.updatedAt });
        emit("orbita:workspace-sync", { key: requestKey, status: "ok", checkedAt: fetchedAt, lastUpdatedAt: fetchedAt, failedSince: 0 });
      }
      return data;
    }).finally(() => { if (workspaceInflight.get(requestKey) === request) workspaceInflight.delete(requestKey); });
    workspaceInflight.set(requestKey, request); return request;
  },
  async validateWorkspace(tenantId, _member, page = "overview", force = false) {
    const uid = firebase.auth.currentUser?.uid;
    if (!uid) return null;
    const key = `${uid}:${tenantId}:${page}`;
    if (validationInflight.has(key)) return validationInflight.get(key);
    const request = (async () => {
      let cached = workspaceCache.get(key);
      if (!cached && (await syncPreferences(uid, tenantId)).cache) {
        const saved = await persistentGet("workspace:" + key);
        if (firebase.auth.currentUser?.uid !== uid) return null;
        if (!saved) return this.fetchWorkspace(tenantId, page, key);
        cached = { value: saved.data, revision: saved.revision || 0, validatedAt: saved.validatedAt || 0, updatedAt: saved.updatedAt || saved.validatedAt || 0 };
        workspaceCache.set(key, cached);
      }
      if (firebase.auth.currentUser?.uid !== uid) return cached.value;
      const retryInterval = cached.lastValidationFailed ? WORKSPACE_RETRY_MS : WORKSPACE_REVALIDATE_MS;
      if (!force && Date.now() - (cached.attemptedAt || cached.validatedAt) < retryInterval) return cached.value;
      cached.attemptedAt = Date.now();
      workspaceCache.set(key, cached);
      try {
        if (firebase.auth.currentUser?.uid !== uid) return cached.value;
        const result = await httpsCallable(firebase.functions, "workspace")({ tenantId, page, checkOnly: true });
        if (firebase.auth.currentUser?.uid !== uid) return cached.value;
        const revision = Number(result.data.revision) || 0;
        if (revision !== cached.revision) {
          const data = await this.fetchWorkspace(tenantId, page, key);
          if (firebase.auth.currentUser?.uid !== uid) return cached.value;
          emit("orbita:workspace-updated", { key, data });
          return data;
        }
        cached.validatedAt = Date.now();
        cached.lastValidationFailed = false;
        cached.failedSince = 0;
        if ((await syncPreferences(uid, tenantId)).cache)
          await persistentPut({ key: "workspace:" + key, data: cached.value, revision, validatedAt: cached.validatedAt, updatedAt: cached.updatedAt || cached.validatedAt });
        emit("orbita:workspace-sync", { key, status: "ok", checkedAt: cached.validatedAt, lastUpdatedAt: cached.updatedAt || cached.validatedAt, failedSince: 0 });
        return cached.value;
      } catch (error) {
        if (firebase.auth.currentUser?.uid !== uid) return cached.value;
        if (["functions/permission-denied", "functions/unauthenticated"].includes(error?.code)) {
          invalidateWorkspace(tenantId);
          emit("orbita:access-denied", { uid, tenantId, message: error.message });
          throw error;
        }
        cached.lastValidationFailed = true;
        cached.failedSince = cached.failedSince || Date.now();
        workspaceCache.set(key, cached);
        emit("orbita:workspace-sync", { key, status: "failed", checkedAt: cached.validatedAt || 0, lastUpdatedAt: cached.updatedAt || cached.validatedAt || 0, failedSince: cached.failedSince });
        throw error;
      }
    })().finally(() => validationInflight.delete(key));
    validationInflight.set(key, request);
    return request;
  },
  subscribeSales(tenantId, onData, onError, _maxRows = 20_000) {
    // A projeção autorizada da Function aplica as mesmas permissões do workspace.
    let active = true, running = false;
    const uid = firebase.auth.currentUser?.uid;
    const refresh = async () => {
      if (!active || running || globalThis.navigator?.onLine === false || document.visibilityState !== "visible") return;
      running = true;
      try {
        const { data } = await httpsCallable(firebase.functions, "workspace")({ tenantId, page: "sales" });
        if (active && uid === firebase.auth.currentUser?.uid) onData(data.sales || [], { fromCache: false });
      } catch (error) {
        if (active && !isNetworkFailure(error)) onError(error);
      } finally { running = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 300000);
    window.addEventListener("online", refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener("online", refresh); };
  },
  async flushOffline(tenantId) {
    const uid = firebase.auth.currentUser?.uid;
    try { await flushMedia(tenantId); }
    catch (error) { if (isMediaNetworkFailure(error)) return; throw error; }
    await flushQueue(uid, tenantId, async (item) => {
      const { data } = await httpsCallable(firebase.functions, "command", { timeout: 120000 })({
        tenantId: item.tenantId, action: item.action, payload: item.payload, commandId: item.commandId,
        actorUid: item.uid, ...(Number.isSafeInteger(item.baseRevision) ? { baseRevision: item.baseRevision } : {}),
      });
      invalidateAfterWrite(tenantId);
      emit("orbita:offline-synced", { uid, tenantId });
      return data;
    }, () => firebase.auth.currentUser?.uid);
  },
  invalidateWorkspace(tenantId) { invalidateWorkspace(tenantId); },
  async publicSponsorCarousel(cursor = 0) {
    return (await httpsCallable(firebase.functions, "getPublicSponsorCarousel")({ cursor })).data;
  },
  async publicStore(path) {
    return (await httpsCallable(firebase.functions, "publicStore")({ path }))
      .data;
  },
  async instagramStatus(tenantId, { force = false } = {}) {
    const cacheKey = instagramCacheKey(tenantId);
    const cached = instagramStatusCache.get(cacheKey);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;
    if (!force && instagramStatusInflight.has(cacheKey)) return instagramStatusInflight.get(cacheKey);
    const request = httpsCallable(firebase.functions, "instagramStatus")({ tenantId })
      .then(({ data }) => {
        instagramStatusCache.set(cacheKey, { value: data, expiresAt: Date.now() + INSTAGRAM_STATUS_CACHE_TTL_MS });
        trimMap(instagramStatusCache, 24);
        return data;
      })
      .finally(() => {
        if (instagramStatusInflight.get(cacheKey) === request) instagramStatusInflight.delete(cacheKey);
      });
    instagramStatusInflight.set(cacheKey, request);
    return request;
  },
  async instagramStart(tenantId) {
    return (
      await httpsCallable(firebase.functions, "instagramStart")({ tenantId })
    ).data;
  },
  async instagramSelect(tenantId, accountId) {
    const result = (await httpsCallable(firebase.functions, "instagramSelect")({ tenantId, accountId })).data;
    instagramStatusCache.delete(instagramCacheKey(tenantId));
    instagramStatusInflight.delete(instagramCacheKey(tenantId));
    return result;
  },
  async instagramSync(tenantId) {
    const result = (await httpsCallable(firebase.functions, "instagramSync")({ tenantId })).data;
    instagramStatusCache.delete(instagramCacheKey(tenantId));
    instagramStatusInflight.delete(instagramCacheKey(tenantId));
    return result;
  },
  async instagramPreferences(tenantId, preferences) {
    const result = (await httpsCallable(firebase.functions, "instagramPreferences")({ tenantId, preferences })).data;
    instagramStatusCache.delete(instagramCacheKey(tenantId));
    instagramStatusInflight.delete(instagramCacheKey(tenantId));
    return result;
  },
  async instagramDisconnect(tenantId) {
    const result = (await httpsCallable(firebase.functions, "instagramDisconnect")({ tenantId })).data;
    instagramStatusCache.delete(instagramCacheKey(tenantId));
    instagramStatusInflight.delete(instagramCacheKey(tenantId));
    return result;
  },
  async usageReport(tenantId, month) {
    return (
      await httpsCallable(
        firebase.functions,
        "tenantUsage",
      )({ tenantId, month })
    ).data;
  },
  /** Todas as escritas passam pelo backend, que valida usuário, empresa e capacidade. */
  async command(tenantId, action, payload, options = {}) {
    if (isQueueable(action)) {
      const uid = firebase.auth.currentUser?.uid;
      let seq;
      try { seq = await queueCommand(uid, tenantId, action, payload, options.baseRevision); }
      catch (error) {
        if (globalThis.navigator?.onLine === false) throw error;
        // Sem IndexedDB, a operação online continua disponível sem fila local.
        const { data } = await httpsCallable(firebase.functions, "command", { timeout: 120000 })({ tenantId, action, payload });
        invalidateAfterWrite(tenantId);
        return data;
      }
      await this.flushOffline(tenantId);
      const item = await syncStore.item(seq);
      if (item?.status === "failed") {
        if (["functions/invalid-argument", "functions/failed-precondition", "functions/permission-denied", "functions/not-found", "functions/already-exists"].includes(item.errorCode)) {
          await syncStore.remove(seq);
          globalThis.dispatchEvent?.(new Event("orbita:queue-updated"));
        }
        throw Error(item.error);
      }
      return item?.status === "synced" ? item.result : { queued: true };
    }
    if (action === "tenantData") {
      const result = (await httpsCallable(firebase.functions, "tenantData", { timeout: 540000 })({
        tenantId,
        ...payload,
      })).data;
      invalidateAfterWrite(tenantId);
      return result;
    }
    if (action === "importCompany") {
      const apply = httpsCallable(firebase.functions, "command", { timeout: 120000 });
      let previous = -1;
      while (true) {
        const { data } = await apply({ tenantId, action, payload });
        if (data.completed) { invalidateAfterWrite(tenantId); return data; }
        if (data.processed <= previous) throw Error("Importação interrompida. Retome o mesmo arquivo JSON.");
        previous = data.processed;
      }
    }
    if (
      [

        "tableSettings",
        "tableOpen",
        "tableAdd",
        "tablePay",
        "tableClose",
        "tableCancel",
        "stockReceipt",

        "generateProductImage",
        "supplierOffer",
        "importLegacy",
        "restoreBackup",
        "setPlan",
        "appendSale",
        "customerPayment",
        "customerAdjustment",
      ].includes(action)
    )
      throw new Error(
        "Esta operação está disponível no modo local. A integração Firebase será feita na etapa final.",
      );
    const result = (
      await httpsCallable(
        firebase.functions,
        "command",
      )({ tenantId, action, payload })
    ).data;
    invalidateAfterWrite(tenantId);
    if (action === "employee" && result.employeeCreated) {
      await sendPasswordResetEmail(firebase.auth, payload.email.trim());
    }
    return result;
  },
  async industrySuggestions(action = "list", payload = {}) {
    return (await httpsCallable(firebase.functions, "industrySuggestions")({ action, ...payload })).data;
  },
  /** Restrito à custom claim platformAdmin, atribuída fora do navegador. */
  async platform() {
    return (await httpsCallable(firebase.functions, "platformUsage")({})).data;
  },
};

