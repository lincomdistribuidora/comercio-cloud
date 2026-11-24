import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { defineSecret } from "firebase-functions/params";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { isPlatformOperator } from "./domain/platformOperator.js";

const REGION = "southamerica-east1";
const MP_ACCESS_TOKEN_TEST = defineSecret("MP_ACCESS_TOKEN_TEST");
const MP_ACCESS_TOKEN_PROD = defineSecret("MP_ACCESS_TOKEN_PROD");
const MP_WEBHOOK_SECRET_TEST = defineSecret("MP_WEBHOOK_SECRET_TEST");
const MP_WEBHOOK_SECRET_PROD = defineSecret("MP_WEBHOOK_SECRET_PROD");
const SECRET_PAIRS = {
  test: { token: MP_ACCESS_TOKEN_TEST, webhook: MP_WEBHOOK_SECRET_TEST },
  production: { token: MP_ACCESS_TOKEN_PROD, webhook: MP_WEBHOOK_SECRET_PROD },
};
const CONFIG_REF = () => getFirestore().doc("platformSettings/sponsorPayments");
const ALLOWED_AMOUNTS = new Set([100, 10000, 100000, 200000, 300000]);
export const isAllowedSponsorAmount = value => Number.isSafeInteger(value) && ALLOWED_AMOUNTS.has(value);
export const normalizeSponsorEnvironment = value => value === "production" ? "production" : "test";

/** Aceita somente Access Tokens, nunca Public Keys. */
export function isMercadoPagoAccessToken(value) {
  return typeof value === "string" && /^(?:TEST|APP_USR)-[A-Za-z0-9-]+$/.test(value.trim());
}
/**
 * O Mercado Pago pode emitir Access Tokens APP_USR- tanto para credenciais
 * de teste quanto de produção. O ambiente é definido pelo par de secrets
 * configurado e pelo ambiente persistido no Órbita, não pelo prefixo.
 * Mantemos TEST- aceito para compatibilidade com credenciais antigas.
 */
export function tokenMatchesEnvironment(token, environment) {
  const normalized = typeof token === "string" ? token.trim() : "";
  if (!isMercadoPagoAccessToken(normalized)) return false;
  if (environment === "production") return normalized.startsWith("APP_USR-");
  return normalized.startsWith("APP_USR-") || normalized.startsWith("TEST-");
}
function fail(code, message) { throw new HttpsError(code, message); }
function paymentApiUrl(id = "") {
  return `https://api.mercadopago.com/v1/payments${id ? `/${encodeURIComponent(id)}` : ""}`;
}
function webhookUrl() {
  const project = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;
  if (!project) throw new Error("Projeto Google Cloud não identificado.");
  return `https://${REGION}-${project}.cloudfunctions.net/sponsorPaymentWebhook`;
}
export function verifySignature({ signature, requestId, dataId, secret }) {
  if (typeof signature !== "string" || typeof requestId !== "string" ||
      typeof dataId !== "string" || !signature || !requestId || !dataId ||
      typeof secret !== "string" || !secret) return false;
  const parts = Object.fromEntries(signature.split(/[,;]/).map(part => {
    const [key, ...value] = part.trim().split("=");
    return [key, value.join("=")];
  }));
  if (!/^\d+$/.test(parts.ts || "") || !/^[a-f0-9]{64}$/i.test(parts.v1 || "")) return false;
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const supplied = Buffer.from(parts.v1, "hex");
  const calculated = Buffer.from(expected, "hex");
  return supplied.length === calculated.length && timingSafeEqual(supplied, calculated);
}
async function fetchMercadoPago(path, token, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || payload.error || `Mercado Pago respondeu HTTP ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return payload;
}
async function currentEnvironment() {
  const snap = await CONFIG_REF().get();
  return normalizeSponsorEnvironment(snap.get("environment"));
}

export const getSponsorPaymentConfig = onCall({ region: REGION }, async req => {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta Órbita.");
  return { environment: await currentEnvironment(), canManage: isPlatformOperator(req.auth.token) };
});

export const setSponsorPaymentEnvironment = onCall({ region: REGION }, async req => {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta Órbita.");
  if (!isPlatformOperator(req.auth.token)) fail("permission-denied", "Somente a administração da Órbita pode alterar o ambiente de pagamentos.");
  const environment = req.data?.environment;
  if (!["test", "production"].includes(environment)) fail("invalid-argument", "Ambiente de pagamento inválido.");
  await CONFIG_REF().set({
    environment,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: req.auth.uid,
  }, { merge: true });
  return { environment };
});

export const createSponsorPix = onCall({
  region: REGION,
  secrets: [MP_ACCESS_TOKEN_TEST, MP_ACCESS_TOKEN_PROD],
}, async req => {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta Órbita antes de gerar o Pix.");
  const email = String(req.auth.token.email || "").trim().toLowerCase();
  if (!email || req.auth.token.email_verified !== true)
    fail("failed-precondition", "Confirme seu e-mail na conta Órbita antes de gerar o Pix.");
  const amountCents = req.data?.amountCents;
  if (!isAllowedSponsorAmount(amountCents))
    fail("invalid-argument", "Valor de patrocínio inválido. Escolha uma das cotas disponíveis ou o teste de R$ 1,00.");

  const environment = await currentEnvironment();
  const tokenSecret = SECRET_PAIRS[environment].token;
  let token;
  try { token = tokenSecret.value().trim(); }
  catch { fail("failed-precondition", `Configure o Access Token do ambiente ${environment === "production" ? "de produção" : "de testes"} no Firebase Secret Manager.`); }
  if (!isMercadoPagoAccessToken(token) || !tokenMatchesEnvironment(token, environment))
    fail("failed-precondition", `O Access Token cadastrado não é válido para o ambiente ${environment === "production" ? "de produção" : "de testes"} selecionado. Confira se foi cadastrado o Access Token, e não a Public Key.`);

  const db = getFirestore();
  const paymentRef = db.collection("sponsorPayments").doc();
  const externalReference = `orbita_sponsor:${paymentRef.id}`;
  const idempotencyKey = randomUUID();
  await paymentRef.create({
    ownerUid: req.auth.uid, payerEmail: email, amountCents, currency: "BRL",
    provider: "mercado_pago", environment, status: "creating",
    externalReference, idempotencyKey,
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  });
  try {
    const payment = await fetchMercadoPago(paymentApiUrl(), token, {
      method: "POST",
      headers: { "X-Idempotency-Key": idempotencyKey },
      body: JSON.stringify({
        transaction_amount: amountCents / 100,
        description: amountCents === 100 ? "Teste real de pagamento Pix Órbita" : "Patrocínio Órbita",
        payment_method_id: "pix", external_reference: externalReference,
        notification_url: webhookUrl(), payer: { email },
      }),
    });
    const transaction = payment.point_of_interaction?.transaction_data || {};
    if (!payment.id || !transaction.qr_code || !transaction.qr_code_base64)
      throw new Error("O Mercado Pago não retornou os dados do QR Code Pix.");
    await db.runTransaction(async tx => {
      const current = await tx.get(paymentRef);
      tx.set(paymentRef, {
        providerPaymentId: String(payment.id),
        status: current.get("status") === "approved" ? "approved" : (payment.status || "pending"),
        qrCode: transaction.qr_code, ticketUrl: transaction.ticket_url || null,
        expiresAt: payment.date_of_expiration || null, updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    });
    return {
      paymentId: paymentRef.id, providerPaymentId: String(payment.id),
      amountCents, environment, status: payment.status || "pending",
      qrCode: transaction.qr_code, qrCodeBase64: transaction.qr_code_base64,
      ticketUrl: transaction.ticket_url || null, expiresAt: payment.date_of_expiration || null,
    };
  } catch (error) {
    await paymentRef.set({
      status: "creation_failed",
      failureMessage: String(error.message || "Falha ao criar pagamento").slice(0, 500),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    console.error("createSponsorPix failed", { paymentId: paymentRef.id, environment, status: error.status || null });
    fail("unavailable", "Não foi possível gerar o Pix no Mercado Pago. Confira as credenciais e a configuração da conta.");
  }
});

export const getSponsorPaymentStatus = onCall({ region: REGION }, async req => {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta.");
  const id = req.data?.paymentId;
  if (typeof id !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(id)) fail("invalid-argument", "Pagamento inválido.");
  const snap = await getFirestore().collection("sponsorPayments").doc(id).get();
  if (!snap.exists) fail("not-found", "Pagamento não encontrado.");
  if (snap.get("ownerUid") !== req.auth.uid) fail("permission-denied", "Este pagamento pertence a outra conta.");
  return {
    paymentId: snap.id, status: snap.get("status") || "pending",
    amountCents: snap.get("amountCents") || 0, environment: snap.get("environment") || "test",
    confirmedAt: snap.get("confirmedAt")?.toDate?.().toISOString() || null,
  };
});

export const sponsorPaymentWebhook = onRequest({
  region: REGION,
  secrets: [MP_ACCESS_TOKEN_TEST, MP_ACCESS_TOKEN_PROD, MP_WEBHOOK_SECRET_TEST, MP_WEBHOOK_SECRET_PROD],
}, async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Method not allowed");
  const rawDataId = req.query["data.id"] ?? req.body?.data?.id;
  const dataId = typeof rawDataId === "string" || typeof rawDataId === "number" ? String(rawDataId) : "";
  const requestId = req.get("x-request-id") || "";
  const signature = req.get("x-signature") || "";
  if (!/^\d+$/.test(dataId)) return res.status(400).send("Invalid payment id");

  let matched = null;
  for (const environment of ["test", "production"]) {
    try {
      const pair = SECRET_PAIRS[environment];
      const secret = pair.webhook.value().trim();
      const token = pair.token.value().trim();
      if (isMercadoPagoAccessToken(token) && tokenMatchesEnvironment(token, environment) &&
          verifySignature({ signature, requestId, dataId, secret })) {
        matched = { environment, token };
        break;
      }
    } catch { /* Ambiente ainda não configurado; tenta o outro par. */ }
  }
  if (!matched) return res.status(401).send("Invalid signature or environment credentials");
  try {
    const payment = await fetchMercadoPago(paymentApiUrl(dataId), matched.token);
    const externalReference = String(payment.external_reference || "");
    if (!externalReference.startsWith("orbita_sponsor:")) return res.status(200).send("Ignored");
    const paymentId = externalReference.slice("orbita_sponsor:".length);
    const ref = getFirestore().collection("sponsorPayments").doc(paymentId);
    await getFirestore().runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("environment") !== matched.environment) return;
      const storedProviderId = snap.get("providerPaymentId");
      if (storedProviderId && String(storedProviderId) !== String(payment.id)) return;
      if (Math.round(Number(payment.transaction_amount) * 100) !== snap.get("amountCents") || payment.currency_id !== "BRL")
        throw new Error("Payment amount/currency mismatch");
      const nextStatus = payment.status || "pending";
      const update = {
        providerPaymentId: String(payment.id), status: nextStatus,
        providerStatusDetail: payment.status_detail || null, updatedAt: FieldValue.serverTimestamp(),
      };
      if (nextStatus === "approved" && snap.get("status") !== "approved")
        Object.assign(update, { confirmedAt: FieldValue.serverTimestamp(), approvedAmountCents: snap.get("amountCents") });
      tx.set(ref, update, { merge: true });
    });
    return res.status(200).send("OK");
  } catch (error) {
    console.error("sponsorPaymentWebhook failed", { environment: matched.environment, message: String(error.message || error) });
    return res.status(500).send("Webhook processing failed");
  }
});
