import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";

const db = getFirestore();
const configRef = db.doc("platformSettings/paymentRouting");
const DEFAULT_CONFIG = Object.freeze({
  payoutMode: "central_wallet",
  fallbackMode: "central_wallet",
  fallbackEnabled: true,
  marketplaceStatus: "not_connected",
});

/** Administração do roteamento financeiro. Nenhuma credencial do gateway é retornada ao cliente. */
export const paymentAdministration = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  if (!isPlatformOperator(req.auth.token))
    throw new HttpsError("permission-denied", "Acesso exclusivo do administrador da plataforma.");

  const action = req.data?.action || "get";
  if (action === "get") {
    const [configSnap, auditSnap] = await Promise.all([
      configRef.get(),
      db.collection("paymentRoutingAudit").orderBy("createdAt", "desc").limit(50).get(),
    ]);
    const config = { ...DEFAULT_CONFIG, ...(configSnap.exists ? configSnap.data() : {}) };
    return {
      config,
      configured: configSnap.exists,
      audit: auditSnap.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          event: data.event || "configuration",
          outcome: data.outcome || "recorded",
          message: data.message || "",
          actorEmail: data.actorEmail || "",
          actorUid: data.actorUid || "",
          createdAt: data.createdAt?.toDate?.().toISOString() || null,
          previousMode: data.previousMode || null,
          nextMode: data.nextMode || null,
        };
      }),
    };
  }

  if (action !== "save")
    throw new HttpsError("invalid-argument", "Ação administrativa inválida.");

  const incoming = req.data?.config || {};
  const payoutMode = incoming.payoutMode;
  if (!["central_wallet", "automatic_split"].includes(payoutMode))
    throw new HttpsError("invalid-argument", "Selecione uma modalidade de recebimento válida.");
  if (incoming.fallbackEnabled !== true)
    throw new HttpsError("failed-precondition", "O recebimento centralizado precisa permanecer habilitado como contingência.");
  const fallbackMode = "central_wallet";

  return db.runTransaction(async (tx) => {
    const currentSnap = await tx.get(configRef);
    const previous = { ...DEFAULT_CONFIG, ...(currentSnap.exists ? currentSnap.data() : {}) };
    const next = {
      payoutMode,
      fallbackMode,
      fallbackEnabled: true,
      marketplaceStatus: previous.marketplaceStatus || "not_connected",
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: req.auth.uid,
      updatedByEmail: req.auth.token.email || "",
    };
    tx.set(configRef, next, { merge: true });
    const auditRef = db.collection("paymentRoutingAudit").doc();
    tx.create(auditRef, {
      event: "configuration_changed",
      outcome: "recorded",
      message: payoutMode === "central_wallet"
        ? "Recebimento centralizado na conta Órbita selecionado."
        : "Divisão automática selecionada; depende de conexão OAuth e validação de elegibilidade do Mercado Pago. Até lá, contingência centralizada.",
      actorUid: req.auth.uid,
      actorEmail: req.auth.token.email || "",
      previousMode: previous.payoutMode,
      nextMode: payoutMode,
      fallbackMode,
      createdAt: FieldValue.serverTimestamp(),
    });
    return {
      saved: true,
      config: {
        payoutMode,
        fallbackMode,
        fallbackEnabled: true,
        marketplaceStatus: next.marketplaceStatus,
      },
    };
  });
});
