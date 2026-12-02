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

const WORKSPACE_CACHE_TTL_MS = 20_000;
const MEMBERSHIPS_CACHE_TTL_MS = 15_000;
const OWNED_CACHE_TTL_MS = 30_000;
const workspaceCache = new Map(), workspaceInflight = new Map();
const membershipsCache = new Map(), membershipsInflight = new Map();
const ownedCache = new Map(), ownedInflight = new Map();
const workspaceEpoch = new Map();
let observedUid = null;
function trimMap(map, limit = 36) {
  while (map.size > limit) map.delete(map.keys().next().value);
}
function invalidateWorkspace(tenantId = "") {
  if (!tenantId) {
    workspaceCache.clear(); workspaceInflight.clear(); workspaceEpoch.clear();
    ownedCache.clear(); ownedInflight.clear();
    return;
  }
  workspaceEpoch.set(tenantId, (workspaceEpoch.get(tenantId) || 0) + 1);
  const marker = `:${tenantId}:`;
  for (const key of workspaceCache.keys()) if (key.includes(marker)) workspaceCache.delete(key);
  for (const key of workspaceInflight.keys()) if (key.includes(marker)) workspaceInflight.delete(key);
  const uid = firebase.auth.currentUser?.uid || "anonymous";
  ownedCache.delete(uid); ownedInflight.delete(uid);
}
function invalidateMemberships() { membershipsCache.clear(); membershipsInflight.clear(); }
function invalidateAfterWrite(tenantId) { invalidateWorkspace(tenantId); invalidateMemberships(); }
export const firebaseRepository = {
  /** Assina mudanças de sessão autenticadas pelo Firebase Auth. */
  observe(cb) {
    return onAuthStateChanged(firebase.auth, async (user) => {
      const nextUid = user?.uid || null;
      if (observedUid !== nextUid) {
        observedUid = nextUid;
        invalidateWorkspace();
        invalidateMemberships();
      }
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
          platformAdmin: isPlatformOperator(token.claims),
        });
      } catch {
        cb({
          uid: user.uid,
          name: user.displayName || "",
          email: user.email,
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
    await signOut(firebase.auth);
    invalidateWorkspace();
    invalidateMemberships();
  },
  async resetPassword(email) {
    await sendPasswordResetEmail(firebase.auth, email);
  },
  /** Recupera associações pelo servidor, sem consultas globais de empresas. */
  async memberships() {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    const cached = membershipsCache.get(uid);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (membershipsInflight.has(uid)) return membershipsInflight.get(uid);
    const request = httpsCallable(firebase.functions, "memberships")({})
      .then(({ data }) => {
        membershipsCache.set(uid, { value: data, expiresAt: Date.now() + MEMBERSHIPS_CACHE_TTL_MS });
        trimMap(membershipsCache, 8);
        return data;
      })
      .finally(() => { if (membershipsInflight.get(uid) === request) membershipsInflight.delete(uid); });
    membershipsInflight.set(uid, request);
    return request;
  },
  invalidateMemberships() { invalidateMemberships(); },
  /** Lista empresas próprias, inclusive arquivadas; o servidor filtra por ownerUid. */
  async ownedEstablishments(force = false) {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    const cached = ownedCache.get(uid);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;
    if (ownedInflight.has(uid)) return ownedInflight.get(uid);
    const request = httpsCallable(firebase.functions, "ownedEstablishments")({})
      .then(({ data }) => {
        ownedCache.set(uid, { value: data, expiresAt: Date.now() + OWNED_CACHE_TTL_MS });
        trimMap(ownedCache, 8);
        return data;
      })
      .finally(() => { if (ownedInflight.get(uid) === request) ownedInflight.delete(uid); });
    ownedInflight.set(uid, request);
    return request;
  },
  /** Snapshot limitado e autorizado no servidor, com consumo atribuído ao usuário/empresa. */
  async read(tenantId, _member, page = "overview") {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    const key = `${uid}:${tenantId}:${page}`;
    const cached = workspaceCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (workspaceInflight.has(key)) return workspaceInflight.get(key);
    const epoch = workspaceEpoch.get(tenantId) || 0;
    const request = httpsCallable(firebase.functions, "workspace")({ tenantId, page })
      .then(({ data }) => {
        if ((workspaceEpoch.get(tenantId) || 0) === epoch) {
          workspaceCache.set(key, { value: data, expiresAt: Date.now() + WORKSPACE_CACHE_TTL_MS });
          trimMap(workspaceCache);
        }
        return data;
      })
      .finally(() => { if (workspaceInflight.get(key) === request) workspaceInflight.delete(key); });
    workspaceInflight.set(key, request);
    return request;
  },
  invalidateWorkspace(tenantId) { invalidateWorkspace(tenantId); },
  async publicSponsorCarousel(cursor = 0) {
    return (await httpsCallable(firebase.functions, "getPublicSponsorCarousel")({ cursor })).data;
  },
  async publicStore(path) {
    return (await httpsCallable(firebase.functions, "publicStore")({ path }))
      .data;
  },
  async instagramStatus(tenantId) {
    return (
      await httpsCallable(firebase.functions, "instagramStatus")({ tenantId })
    ).data;
  },
  async instagramStart(tenantId) {
    return (
      await httpsCallable(firebase.functions, "instagramStart")({ tenantId })
    ).data;
  },
  async instagramSelect(tenantId, accountId) {
    return (
      await httpsCallable(
        firebase.functions,
        "instagramSelect",
      )({ tenantId, accountId })
    ).data;
  },
  async instagramSync(tenantId) {
    return (
      await httpsCallable(firebase.functions, "instagramSync")({ tenantId })
    ).data;
  },
  async instagramPreferences(tenantId, preferences) {
    return (
      await httpsCallable(
        firebase.functions,
        "instagramPreferences",
      )({ tenantId, preferences })
    ).data;
  },
  async instagramDisconnect(tenantId) {
    return (
      await httpsCallable(
        firebase.functions,
        "instagramDisconnect",
      )({ tenantId })
    ).data;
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
  async command(tenantId, action, payload) {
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
        "deleteItem",
        "unarchiveItem",
        "setPlan",
        "sale",
        "approve",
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
