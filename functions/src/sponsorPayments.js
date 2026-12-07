import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { defineSecret } from "firebase-functions/params";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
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
const MIN_SPONSOR_AMOUNT_CENTS = 100;
const MAX_SPONSOR_AMOUNT_CENTS = 100000000;
export const SPONSOR_PERIOD_DAYS = 30;
export const SPONSOR_GRACE_DAYS = 3;
const MP_API_BASE = "https://api.mercadopago.com";
const WEBHOOK_TOLERANCE_SECONDS = 300;

export const isAllowedSponsorAmount = value => Number.isSafeInteger(value) && value >= MIN_SPONSOR_AMOUNT_CENTS && value <= MAX_SPONSOR_AMOUNT_CENTS;
export const isValidSponsorshipType = value => value === "monthly" || value === "one_time";
export const normalizeSponsorEnvironment = value => value === "test" ? "test" : "production";

/** Aceita somente Access Tokens, nunca Public Keys. */
export function isMercadoPagoAccessToken(value) {
  return typeof value === "string" && /^(?:TEST|APP_USR)-[A-Za-z0-9-]+$/.test(value.trim());
}
/**
 * O prefixo do Access Token não identifica com segurança o ambiente.
 * O ambiente é determinado pelo secret selecionado (TEST/PROD) no servidor.
 */
export function tokenMatchesEnvironment(token, environment) {
  return ["test", "production"].includes(environment) && isMercadoPagoAccessToken(token);
}

export function isMercadoPagoOrderId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{10,80}$/.test(value);
}

export function createSponsorExternalReference(paymentId) {
  const id = String(paymentId || "").trim();
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) throw new TypeError("Identificador interno de pagamento inválido.");
  return `orbita_sponsor_${id}`;
}

export function extractOrderPayment(order) {
  const payments = Array.isArray(order?.transactions?.payments) ? order.transactions.payments : [];
  return payments[0] || null;
}

export function normalizeOrderPaymentStatus(order) {
  const payment = extractOrderPayment(order);
  const status = String(payment?.status || "").toLowerCase();
  const statusDetail = String(payment?.status_detail || "").toLowerCase();

  // Na API Orders, Pix creditado é representado como processed/accredited.
  // A Órbita usa "approved" internamente para confirmar o patrocínio.
  if (status === "processed" && statusDetail === "accredited") return "approved";
  return status || "pending";
}

function fail(code, message) { throw new HttpsError(code, message); }
function orderApiUrl(id = "") {
  return `${MP_API_BASE}/v1/orders${id ? `/${encodeURIComponent(id)}` : ""}`;
}
function webhookUrl() {
  const project = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;
  if (!project) throw new Error("Projeto Google Cloud não identificado.");
  return `https://${REGION}-${project}.cloudfunctions.net/sponsorPaymentWebhook`;
}

export function verifySignature({ signature, requestId, dataId, secret, now = Date.now, toleranceSeconds = WEBHOOK_TOLERANCE_SECONDS }) {
  if (typeof signature !== "string" || typeof requestId !== "string" ||
      typeof dataId !== "string" || !signature.trim() || !requestId.trim() ||
      !dataId.trim() || typeof secret !== "string" || !secret.trim()) return false;

  const parts = Object.fromEntries(signature.split(",").map(part => {
    const separator = part.indexOf("=");
    if (separator < 0) return ["", ""];
    return [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }));
  if (!/^\d{10}$/.test(parts.ts || "") || !/^[a-f0-9]{64}$/i.test(parts.v1 || "")) return false;

  const timestamp = Number(parts.ts);
  if (!Number.isFinite(timestamp) || Math.abs(now() - timestamp * 1000) > toleranceSeconds * 1000) return false;

  // O SDK oficial valida o data.id exatamente como recebido, sem normalização.
  const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  const supplied = Buffer.from(parts.v1, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function normalizeMercadoPagoErrorDetails(payload, status, responseText = "") {
  const root = payload && typeof payload === "object" ? payload : {};
  const causes = Array.isArray(root.cause) ? root.cause
    : root.cause ? [root.cause]
    : Array.isArray(root.errors) ? root.errors
    : Array.isArray(payload) ? payload
    : [];
  const firstError = causes[0] || {};
  const payment = root.data?.transactions?.payments?.[0] || null;
  return {
    message: typeof root.message === "string" ? root.message
      : typeof firstError.message === "string" ? firstError.message : null,
    error: typeof root.error === "string" ? root.error
      : typeof root.error?.message === "string" ? root.error.message : null,
    cause: causes.slice(0, 5).map(item => ({
      code: item?.code ?? item?.type ?? null,
      description: item?.description ?? item?.message ?? item?.detail ?? null,
      details: Array.isArray(item?.details) ? item.details.slice(0, 10)
        : item?.details != null ? [String(item.details).slice(0, 500)] : null,
      data: Array.isArray(item?.data) ? item.data.slice(0, 5) : null,
    })),
    transaction: payment ? {
      id: payment.id || null,
      status: payment.status || null,
      statusDetail: payment.status_detail || null,
      paymentMethod: payment.payment_method?.id || null,
    } : null,
    order: root.data ? {
      id: root.data.id || null,
      status: root.data.status || null,
      statusDetail: root.data.status_detail || null,
      totalPaidAmount: root.data.total_paid_amount || null,
    } : null,
    status: root.status ?? status,
    rawResponse: responseText ? responseText.slice(0, 2000) : null,
  };
}

async function fetchMercadoPago(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const responseText = await response.text();
  let payload = {};
  try { payload = responseText ? JSON.parse(responseText) : {}; }
  catch { /* Invalid provider JSON keeps the safe empty-object fallback. */ }
  if (!response.ok) {
    const safeDetails = normalizeMercadoPagoErrorDetails(payload, response.status, responseText);
    const error = new Error(
      safeDetails.message || safeDetails.error ||
      safeDetails.cause.find(item => item.description)?.description ||
      `Mercado Pago respondeu HTTP ${response.status}.`
    );
    error.status = response.status;
    error.causeCode = safeDetails.cause[0]?.code || null;
    error.providerDetails = safeDetails;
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

async function handleCreateSponsorPix(req, forcedEnvironment = null) {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta Órbita antes de gerar o Pix.");
  if (forcedEnvironment === "test" && !isPlatformOperator(req.auth.token))
    fail("permission-denied", "A geração de Pix de teste é exclusiva do operador da plataforma.");
  const email = String(req.auth.token.email || "").trim().toLowerCase();
  if (!email || req.auth.token.email_verified !== true)
    fail("failed-precondition", "Confirme seu e-mail na conta Órbita antes de gerar o Pix.");

  const amountCents = req.data?.amountCents;
  const sponsorshipType = req.data?.sponsorshipType || "monthly";
  const sponsorDescription = typeof req.data?.sponsorDescription === "string" ? req.data.sponsorDescription.trim() : "";
  if (!isAllowedSponsorAmount(amountCents)) fail("invalid-argument", "Informe um valor entre R$ 1,00 e R$ 1.000.000,00.");
  if (forcedEnvironment === "test" && amountCents !== 100) fail("invalid-argument", "A função administrativa de teste aceita exclusivamente R$ 1,00.");
  if (!isValidSponsorshipType(sponsorshipType)) fail("invalid-argument", "Escolha patrocínio mensal ou pagamento único.");
  if (sponsorDescription.length > 500) fail("invalid-argument", "A descrição deve ter no máximo 500 caracteres.");

  const environment = forcedEnvironment || await currentEnvironment();
  const tokenSecret = SECRET_PAIRS[environment].token;
  let token;
  try { token = tokenSecret.value().trim(); }
  catch { fail("failed-precondition", `Configure o Access Token do ambiente ${environment === "production" ? "de produção" : "de testes"} no Firebase Secret Manager.`); }
  if (!isMercadoPagoAccessToken(token) || !tokenMatchesEnvironment(token, environment))
    fail("failed-precondition", `O Access Token configurado para o ambiente ${environment === "production" ? "de produção" : "de testes"} está ausente ou inválido. Confira o secret correspondente no Firebase Secret Manager.`);

  const db = getFirestore();
  const paymentRef = db.collection("sponsorPayments").doc();
  const externalReference = createSponsorExternalReference(paymentRef.id);
  const idempotencyKey = randomUUID();
  const amount = (amountCents / 100).toFixed(2);

  await paymentRef.create({
    ownerUid: req.auth.uid,
    payerEmail: email,
    amountCents,
    sponsorshipType,
    sponsorDescription,
    currency: "BRL",
    provider: "mercado_pago",
    providerApi: "orders",
    environment,
    status: "creating",
    externalReference,
    idempotencyKey,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  try {
    const order = await fetchMercadoPago(orderApiUrl(), token, {
      method: "POST",
      headers: { "X-Idempotency-Key": idempotencyKey },
      body: JSON.stringify({
        type: "online",
        processing_mode: "automatic",
        total_amount: amount,
        currency: "BRL",
        description: "Patrocinio Orbita",
        external_reference: externalReference,
        payer: { email },
        transactions: {
          payments: [{
            amount,
            payment_method: { id: "pix", type: "bank_transfer" },
          }],
        },
        config: {
          online: { callback_url: webhookUrl() },
        },
      }),
    });

    const orderPayment = extractOrderPayment(order);
    const paymentMethod = orderPayment?.payment_method || {};
    if (!order.id || !orderPayment?.id || !paymentMethod.qr_code || !paymentMethod.qr_code_base64)
      throw new Error("A API Orders do Mercado Pago não retornou o identificador da ordem, o pagamento ou os dados do QR Code Pix.");

    const status = normalizeOrderPaymentStatus(order);
    const expiresAt = orderPayment.date_of_expiration || orderPayment.expiration_time || order.expiration_time || null;

    await db.runTransaction(async tx => {
      const current = await tx.get(paymentRef);
      const currentStatus = current.get("status");
      const alreadyApproved = currentStatus === "approved" || currentStatus === "expired";
      const finalStatus = alreadyApproved ? currentStatus : status;
      const confirmationUpdate = finalStatus === "approved" && !current.get("confirmedAt")
        ? {
          confirmedAt: FieldValue.serverTimestamp(),
          approvedAmountCents: amountCents,
          ...(sponsorshipType === "monthly"
            ? { validUntil: Timestamp.fromDate(new Date(Date.now() + SPONSOR_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
              expiresAt: Timestamp.fromDate(new Date(Date.now() + SPONSOR_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
              gracePeriodEndsAt: Timestamp.fromDate(new Date(Date.now() + (SPONSOR_PERIOD_DAYS + SPONSOR_GRACE_DAYS) * 24 * 60 * 60 * 1000)) }
            : {}),
        }
        : {};
      tx.set(paymentRef, {
        providerOrderId: String(order.id),
        providerPaymentId: String(orderPayment.id),
        providerOrderStatus: order.status || null,
        // Um webhook pode confirmar antes desta resposta terminar; nunca regrida aprovação.
        status: finalStatus,
        providerStatusDetail: orderPayment.status_detail || order.status_detail || null,
        qrCode: paymentMethod.qr_code,
        qrCodeBase64: paymentMethod.qr_code_base64,
        ticketUrl: paymentMethod.ticket_url || null,
        ...(!alreadyApproved && expiresAt ? { expiresAt } : {}),
        ...confirmationUpdate,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    });

    return {
      paymentId: paymentRef.id,
      providerOrderId: String(order.id),
      providerPaymentId: String(orderPayment.id),
      amountCents,
      sponsorshipType,
      sponsorDescription,
      environment,
      status,
      qrCode: paymentMethod.qr_code,
      qrCodeBase64: paymentMethod.qr_code_base64,
      ticketUrl: paymentMethod.ticket_url || null,
      expiresAt,
    };
  } catch (error) {
    await paymentRef.set({
      status: "creation_failed",
      failureMessage: String(error.message || "Falha ao criar pagamento").slice(0, 500),
      failureStatus: error.status || null,
      failureCode: error.causeCode || null,
      failureDetails: error.providerDetails || null,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    console.error("createSponsorPix failed", JSON.stringify({
      paymentId: paymentRef.id,
      environment,
      api: "orders",
      status: error.status || null,
      causeCode: error.causeCode || null,
      providerDetails: error.providerDetails || null,
    }));
    fail("unavailable", "Não foi possível gerar o Pix no Mercado Pago. Confira as credenciais e a configuração da conta.");
  }
}

export const createSponsorPix = onCall({
  region: REGION,
  secrets: [MP_ACCESS_TOKEN_TEST, MP_ACCESS_TOKEN_PROD],
}, req => handleCreateSponsorPix(req));

export const createSponsorPixTest = onCall({
  region: REGION,
  secrets: [MP_ACCESS_TOKEN_TEST],
}, req => handleCreateSponsorPix(req, "test"));

export const getSponsorPaymentStatus = onCall({
  region: REGION,
  secrets: [MP_ACCESS_TOKEN_TEST, MP_ACCESS_TOKEN_PROD],
}, async req => {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta.");
  const id = req.data?.paymentId;
  if (typeof id !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(id)) fail("invalid-argument", "Pagamento inválido.");

  const db = getFirestore();
  const ref = db.collection("sponsorPayments").doc(id);
  let snap = await ref.get();
  if (!snap.exists) fail("not-found", "Pagamento não encontrado.");
  if (snap.get("ownerUid") !== req.auth.uid) fail("permission-denied", "Este pagamento pertence a outra conta.");

  // O webhook é o caminho principal. A consulta autenticada ao pedido é a
  // reconciliação de segurança quando a notificação do provedor atrasa/falha.
  const orderId = snap.get("providerOrderId");
  const environment = normalizeSponsorEnvironment(snap.get("environment"));
  if (snap.get("provider") === "mercado_pago" && snap.get("providerApi") === "orders" &&
      isMercadoPagoOrderId(orderId) && !["approved", "expired", "cancelled"].includes(snap.get("status"))) {
    try {
      const token = SECRET_PAIRS[environment].token.value().trim();
      if (!isMercadoPagoAccessToken(token) || !tokenMatchesEnvironment(token, environment))
        throw new Error("Access Token do ambiente do pagamento ausente ou inválido.");

      const order = await fetchMercadoPago(orderApiUrl(orderId), token);
      const orderPayment = extractOrderPayment(order);
      const expectedReference = snap.get("externalReference");
      const receivedAmount = Math.round(Number(orderPayment?.amount ?? order.total_amount) * 100);
      const currency = order.currency || "BRL";

      // Nunca vincula uma resposta de outro pedido, usuário, valor ou moeda.
      if (String(order.id) !== String(orderId) ||
          String(order.external_reference || "") !== String(expectedReference || "") ||
          !expectedReference.startsWith("orbita_sponsor_") ||
          receivedAmount !== snap.get("amountCents") || currency !== "BRL" ||
          !orderPayment?.id) {
        throw new Error("A resposta do Mercado Pago não corresponde ao pagamento registrado.");
      }

      await db.runTransaction(async tx => {
        const current = await tx.get(ref);
        if (!current.exists || current.get("ownerUid") !== req.auth.uid ||
            current.get("providerOrderId") !== String(order.id) ||
            current.get("environment") !== environment) return;

        const currentStatus = current.get("status");
        const normalizedStatus = normalizeOrderPaymentStatus(order);
        const nextStatus = ["approved", "expired", "cancelled"].includes(currentStatus)
          ? currentStatus
          : normalizedStatus;
        const update = {
          providerPaymentId: String(orderPayment.id),
          providerOrderStatus: order.status || null,
          providerStatusDetail: orderPayment.status_detail || order.status_detail || null,
          status: nextStatus,
          providerStatusCheckedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (nextStatus === "approved" && !current.get("confirmedAt")) {
          Object.assign(update, {
            confirmedAt: FieldValue.serverTimestamp(),
            approvedAmountCents: current.get("amountCents"),
            ...(current.get("sponsorshipType") === "monthly"
              ? { validUntil: Timestamp.fromDate(new Date(Date.now() + SPONSOR_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
              expiresAt: Timestamp.fromDate(new Date(Date.now() + SPONSOR_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
              gracePeriodEndsAt: Timestamp.fromDate(new Date(Date.now() + (SPONSOR_PERIOD_DAYS + SPONSOR_GRACE_DAYS) * 24 * 60 * 60 * 1000)) }
              : {}),
          });
        }
        tx.set(ref, update, { merge: true });
      });
      snap = await ref.get();
    } catch (error) {
      // Mantém o último estado confiável; uma falha transitória de consulta
      // não deve transformar um pagamento pendente em erro nem expor credenciais.
      console.warn("getSponsorPaymentStatus reconciliation failed", {
        paymentId: id,
        environment,
        message: String(error.message || error).slice(0, 300),
      });
    }
  }

  return {
    paymentId: snap.id,
    providerOrderId: snap.get("providerOrderId") || null,
    status: snap.get("status") || "pending",
    amountCents: snap.get("amountCents") || 0,
    environment,
    confirmedAt: snap.get("confirmedAt")?.toDate?.().toISOString() || null,
    expiresAt: snap.get("expiresAt")?.toDate?.().toISOString() || null,
    validUntil: snap.get("validUntil")?.toDate?.().toISOString() || null,
    gracePeriodEndsAt: snap.get("gracePeriodEndsAt")?.toDate?.().toISOString() || null,
    billingStatus: snap.get("billingStatus") || "current",
    sponsorshipType: snap.get("sponsorshipType") || "one_time",
    sponsorDescription: snap.get("sponsorDescription") || "",
  };
});

export const getSponsorPayments = onCall({ region: REGION }, async req => {
  if (!req.auth) fail("unauthenticated", "Entre na sua conta.");
  const snapshot = await getFirestore().collection("sponsorPayments").where("ownerUid", "==", req.auth.uid).get();
  const iso = value => value?.toDate?.().toISOString() || null;
  const payments = snapshot.docs.map(doc => {
    const data = doc.data();
    return { paymentId: doc.id, amountCents: data.amountCents || 0,
      sponsorshipType: data.sponsorshipType || "one_time", sponsorDescription: data.sponsorDescription || "",
      status: data.status || "pending", providerStatusDetail: data.providerStatusDetail || null,
      createdAt: iso(data.createdAt), confirmedAt: iso(data.confirmedAt), expiresAt: iso(data.expiresAt),
      validUntil: iso(data.validUntil), gracePeriodEndsAt: iso(data.gracePeriodEndsAt), billingStatus: data.billingStatus || "current",
      approvedAmountCents: data.approvedAmountCents ?? null,
      environment: data.environment || "production" };
  }).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return { payments };
});

export const sponsorPaymentWebhook = onRequest({
  region: REGION,
  secrets: [MP_ACCESS_TOKEN_TEST, MP_ACCESS_TOKEN_PROD, MP_WEBHOOK_SECRET_TEST, MP_WEBHOOK_SECRET_PROD],
}, async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Method not allowed");

  const notificationType = String(req.body?.type || req.query.type || "").toLowerCase();
  if (notificationType && notificationType !== "order") return res.status(200).send("Ignored");

  const rawDataId = req.query["data.id"] ?? req.body?.data?.id;
  const dataId = typeof rawDataId === "string" || typeof rawDataId === "number" ? String(rawDataId).trim() : "";
  const requestId = req.get("x-request-id") || "";
  const signature = req.get("x-signature") || "";
  if (!isMercadoPagoOrderId(dataId)) return res.status(400).send("Invalid order id");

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
    const order = await fetchMercadoPago(orderApiUrl(dataId), matched.token);
    const externalReference = String(order.external_reference || "");
    if (!externalReference.startsWith("orbita_sponsor_")) return res.status(200).send("Ignored");

    const paymentId = externalReference.slice("orbita_sponsor_".length);
    const ref = getFirestore().collection("sponsorPayments").doc(paymentId);
    await getFirestore().runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("environment") !== matched.environment) return;
      if (snap.get("providerOrderId") && String(snap.get("providerOrderId")) !== String(order.id)) return;

      const orderPayment = extractOrderPayment(order);
      if (!orderPayment) throw new Error("Order has no payment transaction.");
      const expectedAmount = snap.get("amountCents");
      const receivedAmount = Math.round(Number(orderPayment.amount ?? order.total_amount) * 100);
      const currency = order.currency || "BRL";
      if (receivedAmount !== expectedAmount || currency !== "BRL")
        throw new Error("Order amount/currency mismatch.");

      // Notificações podem chegar repetidas ou fora de ordem: aprovação/expiração não regride.
      const currentStatus = snap.get("status");
      const normalizedStatus = normalizeOrderPaymentStatus(order);
      const nextStatus = ["approved", "expired"].includes(currentStatus)
        ? currentStatus
        : normalizedStatus;
      const update = {
        providerOrderId: String(order.id),
        providerPaymentId: String(orderPayment.id || ""),
        providerOrderStatus: order.status || null,
        status: nextStatus,
        providerStatusDetail: orderPayment.status_detail || order.status_detail || null,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (nextStatus === "approved" && !snap.get("confirmedAt")) {
        Object.assign(update, {
          confirmedAt: FieldValue.serverTimestamp(),
          approvedAmountCents: expectedAmount,
          ...(snap.get("sponsorshipType") === "monthly" ? { validUntil: Timestamp.fromDate(new Date(Date.now() + SPONSOR_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
              expiresAt: Timestamp.fromDate(new Date(Date.now() + SPONSOR_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
              gracePeriodEndsAt: Timestamp.fromDate(new Date(Date.now() + (SPONSOR_PERIOD_DAYS + SPONSOR_GRACE_DAYS) * 24 * 60 * 60 * 1000)) } : {}),
        });
      }
      tx.set(ref, update, { merge: true });
    });
    return res.status(200).send("OK");
  } catch (error) {
    console.error("sponsorPaymentWebhook failed", {
      environment: matched.environment,
      message: String(error.message || error),
    });
    return res.status(500).send("Webhook processing failed");
  }
});


/** Marca inadimplência após 30 dias e encerra o patrocínio ao fim dos 3 dias de tolerância. */
export const expireMonthlySponsorships = onSchedule({ region: REGION, schedule: "0 * * * *", timeZone: "America/Sao_Paulo" }, async () => {
  const db = getFirestore();
  const now = Timestamp.now();
  let delinquentCount = 0;
  let expiredCount = 0;
  while (true) {
    const due = await db.collection("sponsorPayments").where("status", "==", "approved")
      .where("sponsorshipType", "==", "monthly").where("expiresAt", "<=", now).limit(400).get();
    if (due.empty) break;
    const batch = db.batch();
    for (const doc of due.docs) {
      const graceEnd = doc.get("gracePeriodEndsAt");
      // Registros antigos já guardavam 33 dias em expiresAt; preserva a data anterior.
      if (graceEnd && graceEnd.toMillis() > now.toMillis()) {
        batch.update(doc.ref, {
          billingStatus: "past_due",
          // Avança o próximo vencimento para o fim da tolerância e evita
          // reprocessar o mesmo lote durante os três dias adicionais.
          expiresAt: graceEnd,
          ...(doc.get("billingStatus") !== "past_due"
            ? { delinquencyStartedAt: FieldValue.serverTimestamp() }
            : {}),
          updatedAt: FieldValue.serverTimestamp(),
        });
        if (doc.get("billingStatus") !== "past_due") delinquentCount++;
      } else {
        batch.update(doc.ref, {
          status: "expired",
          billingStatus: "expired",
          cancellationReason: "monthly_period_elapsed",
          cancelledAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        expiredCount++;
      }
    }
    await batch.commit();
    if (due.size < 400) break;
  }
  console.info("expireMonthlySponsorships completed", { delinquentCount, expiredCount });
});
