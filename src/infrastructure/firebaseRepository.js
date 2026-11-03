import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  getIdTokenResult,
} from "firebase/auth";
import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  limit,
  orderBy,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { firebase } from "./firebase";
/** Traduz documentos do SDK para entidades sem dependências Firebase na interface. */
const rows = (s) => s.docs.map((d) => ({ ...d.data(), id: d.id }));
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
          platformAdmin: token.claims.platformAdmin === true,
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
  /** Lê no máximo 100 registros por coleção, evitando download ilimitado. */
  async read(tenantId, member) {
    const root = `tenants/${tenantId}`;
    const names = ["products", "sales", "movements", "customers", "suppliers"];
    if (
      member.role === "owner" ||
      member.permissions.includes("employees.manage")
    )
      names.push("employees");
    if (
      member.role === "owner" ||
      member.permissions.includes("finance.manage")
    )
      names.push("entries");
    const docs = await Promise.all(
      names.map((n) =>
        getDocs(
          query(
            collection(firebase.db, root, n),
            orderBy("createdAt", "desc"),
            limit(100),
          ),
        ),
      ),
    );
    const result = Object.fromEntries(names.map((n, i) => [n, rows(docs[i])]));
    const settings = await getDoc(doc(firebase.db, root));
    const usage =
      member.role === "owner"
        ? await getDoc(doc(firebase.db, root, "metrics", "usage"))
        : null;
    return {
      employees: [],
      entries: [],
      ...result,
      settings: settings.data(),
      usage: usage?.data() || { commands: 0, writes: 0 },
    };
  },
  async publicStore() {
    return null;
  },
  /** Todas as escritas passam pelo backend, que valida usuário, empresa e capacidade. */
  async command(tenantId, action, payload) {
    if (
      [
        "websiteSettings",
        "menuSave",
        "menuDelete",
        "tableSettings",
        "tableOpen",
        "tableAdd",
        "tablePay",
        "tableClose",
        "tableCancel",
        "archiveEstablishment",
        "stockReceipt",
        "productImage",
        "generateProductImage",
        "supplierOffer",
        "importLegacy",
        "importCompany",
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
    return (
      await httpsCallable(
        firebase.functions,
        "command",
      )({ tenantId, action, payload })
    ).data;
  },
  /** Restrito à custom claim platformAdmin, atribuída fora do navegador. */
  async platform() {
    return (await httpsCallable(firebase.functions, "platformUsage")({})).data;
  },
};
