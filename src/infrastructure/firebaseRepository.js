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
export const firebaseRepository = {
  /** Assina mudanças de sessão autenticadas pelo Firebase Auth. */
  observe(cb) {
    return onAuthStateChanged(firebase.auth, async (user) => {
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
  },
  async resetPassword(email) {
    await sendPasswordResetEmail(firebase.auth, email);
  },
  /** Recupera associações pelo servidor, sem consultas globais de empresas. */
  async memberships() {
    return (await httpsCallable(firebase.functions, "memberships")({})).data;
  },
  /** Lista empresas próprias, inclusive arquivadas; o servidor filtra por ownerUid. */
  async ownedEstablishments() {
    return (await httpsCallable(firebase.functions, "ownedEstablishments")({})).data;
  },
  /** Snapshot limitado e autorizado no servidor, com consumo atribuído ao usuário/empresa. */
  async read(tenantId) {
    return (await httpsCallable(firebase.functions, "workspace")({ tenantId }))
      .data;
  },
  async publicSponsorCarousel(cursor = 0) {\n    return (await httpsCallable(firebase.functions, "getPublicSponsorCarousel")({ cursor })).data;\n  },\n  async publicStore(path) {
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
      return (await httpsCallable(firebase.functions, "tenantData", { timeout: 540000 })({
        tenantId,
        ...payload,
      })).data;
    }
    if (action === "importCompany") {
      const apply = httpsCallable(firebase.functions, "command", { timeout: 120000 });
      let previous = -1;
      while (true) {
        const { data } = await apply({ tenantId, action, payload });
        if (data.completed) return data;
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
