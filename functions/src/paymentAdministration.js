import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";

const DEFAULT_CONFIG = Object.freeze({
  payoutMode: "central_wallet",
  fallbackMode: "central_wallet",
  fallbackEnabled: true,
  marketplaceStatus: "not_connected",
});

/**
 * Registro interno para checkout/webhook. O navegador não recebe permissão de escrita
 * na auditoria; somente rotinas de servidor devem chamar esta função.
 */
export async function recordPaymentRoutingEvent({
  event, outcome, message, actorUid = "", actorEmail = "", stage = "",
  errorCode = "", reference = "", amountCents = null, gatewayFeeCents = null,
  currency = "BRL", fallbackApplied = false,
}) {
  const safeMoney = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const db = getFirestore();
  await db.collection("paymentRoutingAudit").add({
    event: String(event || "payment_routing").slice(0, 80),
    outcome: String(outcome || "recorded").slice(0, 40),
    message: String(message || "").slice(0, 1200),
    actorUid: String(actorUid || "").slice(0, 128),
    actorEmail: String(actorEmail || "").slice(0, 254),
    stage: String(stage || "").slice(0, 80),
    errorCode: String(errorCode || "").slice(0, 120),
    reference: String(reference || "").slice(0, 160),
    amountCents: safeMoney(amountCents),
    gatewayFeeCents: safeMoney(gatewayFeeCents),
    currency: currency === "BRL" ? "BRL" : "BRL",
    fallbackApplied: fallbackApplied === true,
    createdAt: FieldValue.serverTimestamp(),
  });
}

/** Administração do roteamento financeiro. Nenhuma credencial do gateway é retornada ao cliente. */
const REGION = "southamerica-east1";
export const paymentAdministration = onCall({ region: REGION }, async (req) => {
  const db = getFirestore();
  const configRef = db.doc("platformSettings/paymentRouting");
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
          stage: data.stage || "",
          errorCode: data.errorCode || "",
          reference: data.reference || "",
          amountCents: Number.isSafeInteger(data.amountCents) ? data.amountCents : null,
          gatewayFeeCents: Number.isSafeInteger(data.gatewayFeeCents) ? data.gatewayFeeCents : null,
          currency: data.currency || "BRL",
          fallbackApplied: data.fallbackApplied === true,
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
