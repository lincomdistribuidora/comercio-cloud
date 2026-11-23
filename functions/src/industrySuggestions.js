import { createHash } from "node:crypto";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";

const WINDOW_MS = 30 * 60 * 1000;
const MAX_SUBMISSIONS = 3;
const STATUSES = ["new", "reviewing", "planned", "not_planned"];

function fail(message, code = "invalid-argument") {
  throw new HttpsError(code, message);
}
function clean(value, max, required = false) {
  if (value == null && !required) return "";
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) {
    fail("Revise os campos do formulário e tente novamente.");
  }
  return value.trim();
}
function operator(req) {
  if (!req.auth || !isPlatformOperator(req.auth.token)) {
    fail("Acesso exclusivo do operador da plataforma.", "permission-denied");
  }
}

/** Recebe sugestões públicas e mantém a leitura/triagem restrita ao operador da plataforma. */
export const industrySuggestions = onCall({ region: "southamerica-east1" }, async (req) => {
  const db = getFirestore();
  const action = req.data?.action || "submit";
  if (action === "submit") {
    const payload = req.data?.payload || {};
    if (clean(payload.website, 200)) return { ok: true };
    if (payload.consent !== true) fail("É necessário autorizar o uso das informações para análise da sugestão.");
    const segment = clean(payload.segment, 100, true);
    const otherSegment = clean(payload.otherSegment, 100);
    const desiredFeatures = clean(payload.desiredFeatures, 3000, true);
    if (desiredFeatures.length < 10) fail("Descreva um pouco melhor o que você gostaria que a Órbita atendesse.");
    const businessName = clean(payload.businessName, 120);
    const contactName = clean(payload.contactName, 120);
    const email = clean(payload.email, 254);
    const city = clean(payload.city, 100);
    const category = clean(payload.category, 40, true);
    if (!["services", "products", "both", "other"].includes(category)) fail("Tipo de operação inválido.");
    if (segment === "other" && !otherSegment) fail("Informe o segmento do seu negócio.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Informe um e-mail válido.");
    const ip = req.rawRequest?.ip || "unknown";
    const key = createHash("sha256").update(ip).digest("hex");
    const limitRef = db.collection("industrySuggestionLimits").doc(key);
    await db.runTransaction(async tx => {
      const snap = await tx.get(limitRef);
      const now = Date.now();
      const startedAt = Number(snap.get("startedAt") || 0);
      const count = now - startedAt < WINDOW_MS ? Number(snap.get("count") || 0) : 0;
      if (count >= MAX_SUBMISSIONS) fail("Você já enviou algumas sugestões recentemente. Tente novamente mais tarde.", "resource-exhausted");
      tx.set(limitRef, { startedAt: count ? startedAt : now, count: count + 1, updatedAt: FieldValue.serverTimestamp() });
    });
    const ref = db.collection("industrySuggestions").doc();
    await ref.set({
      segment,
      otherSegment,
      category,
      desiredFeatures,
      businessName,
      contactName,
      email,
      city,
      status: "new",
      source: "public_site",
      createdAt: FieldValue.serverTimestamp(),
    });
    return { ok: true };
  }
  operator(req);
  if (action === "list") {
    const snapshot = await db.collection("industrySuggestions").orderBy("createdAt", "desc").limit(200).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.get("createdAt")?.toDate?.().toISOString() || null }));
  }
  if (action === "update") {
    const id = clean(req.data?.id, 128, true);
    if (id.includes("/")) fail("Identificador inválido.");
    const status = req.data?.status;
    if (!STATUSES.includes(status)) fail("Situação inválida.");
    const ref = db.collection("industrySuggestions").doc(id);
    const snap = await ref.get();
    if (!snap.exists) fail("Sugestão não encontrada.", "not-found");
    await ref.update({ status, reviewedAt: FieldValue.serverTimestamp(), reviewedBy: req.auth.uid });
    return { ok: true };
  }
  fail("Operação desconhecida.");
});
