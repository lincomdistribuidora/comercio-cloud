import { isPlatformOperator } from "./domain/platformOperator.js";
import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { id } from "./instagram/service.js";

export const USAGE_FIELDS = [
  "functionCalls",
  "firestoreReads",
  "firestoreWrites",
  "metaCalls",
  "responseBytes",
  "durationMs",
  "failures",
];
export function newMeter() {
  return {
    ...Object.fromEntries(USAGE_FIELDS.map((k) => [k, 0])),
    tenantId: null,
    uid: null,
    authorized: false,
  };
}
export function usageTotals(meter) {
  return Object.fromEntries(
    USAGE_FIELDS.map((k) => [
      k,
      Number.isFinite(meter[k]) ? Math.max(0, Math.round(meter[k])) : 0,
    ]),
  );
}
/** Contagem operacional parcial; não lê nem simula a fatura do Google Cloud. */
export async function saveUsage(
  db,
  meter,
  month = new Date().toISOString().slice(0, 7),
) {
  if (!meter.authorized || !meter.tenantId) return;
  const tenantId = id(meter.tenantId),
    actor = meter.uid ? `u_${id(meter.uid)}` : "public";
  const ref = db.doc(`tenants/${tenantId}/usageMonths/${month}`),
    batch = db.batch();
  // Duas escritas de observabilidade por chamada também têm custo.
  meter.firestoreWrites += 2;
  const values = Object.fromEntries(
    Object.entries(usageTotals(meter)).map(([k, v]) => [
      k,
      FieldValue.increment(v),
    ]),
  );
  batch.set(
    ref,
    { ...values, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
  batch.set(
    ref.collection("actors").doc(actor),
    {
      ...values,
      uid: meter.uid || null,
      kind: meter.uid ? "user" : "public",
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();
}
export async function observed(db, handler, req) {
  const meter = newMeter(),
    started = Date.now();
  meter.functionCalls = 1;
  try {
    const result = await handler(req, meter);
    meter.responseBytes = Buffer.byteLength(JSON.stringify(result ?? null));
    return result;
  } catch (e) {
    meter.failures++;
    throw e;
  } finally {
    meter.durationMs = Date.now() - started;
    try {
      await saveUsage(db, meter);
    } catch {
      logger.warn("Falha ao registrar consumo operacional.");
    }
  }
}
/** Nenhum valor de contador é aceito do navegador. */
export async function usageReport(db, req) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  const tenantId = id(req.data?.tenantId),
    month = req.data?.month || new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw new HttpsError("invalid-argument", "Mês inválido.");
  const member = await db
    .doc(`tenants/${tenantId}/members/${req.auth.uid}`)
    .get();
  if (
    !isPlatformOperator(req.auth.token) &&
    !(member.data()?.active === true && member.data()?.role === "owner")
  )
    throw new HttpsError(
      "permission-denied",
      "Consumo restrito ao proprietário e ao operador da plataforma.",
    );
  const ref = db.doc(`tenants/${tenantId}/usageMonths/${month}`);
  const [total, actors] = await Promise.all([
    ref.get(),
    ref.collection("actors").orderBy("functionCalls", "desc").limit(100).get(),
  ]);
  return {
    tenantId,
    month,
    totals: usageTotals(total.data() || {}),
    actors: actors.docs.map((d) => ({ id: d.id, ...d.data() })),
    limit: 100,
    partial: true,
  };
}

const PRICED_USAGE_FIELDS = ["functionCalls", "firestoreReads", "firestoreWrites", "metaCalls", "responseBytes"];

/** Configuração de preços somente pela administração; consulta restrita ao dono do tenant. */
export async function usagePricingConfig(db, req) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  const admin = isPlatformOperator(req.auth.token);
  const tenantId = typeof req.data?.tenantId === "string" ? req.data.tenantId : "";
  if (!admin) {
    if (!tenantId || tenantId.includes("/") || tenantId.length > 128)
      throw new HttpsError("invalid-argument", "Estabelecimento inválido.");
    const member = await db.doc(`tenants/${tenantId}/members/${req.auth.uid}`).get();
    if (!(member.data()?.active === true && member.data()?.role === "owner"))
      throw new HttpsError("permission-denied", "Consulta restrita ao proprietário do estabelecimento.");
  }
  const ref = db.doc("platformSettings/usagePricing");
  if (req.data?.action === "save") {
    if (!admin) throw new HttpsError("permission-denied", "Somente a administração pode configurar preços.");
    const input = req.data.pricing || {};
    const rates = {};
    for (const field of PRICED_USAGE_FIELDS) {
      const value = input.rates?.[field];
      if (value !== null && (!Number.isSafeInteger(value) || value < 0 || value > 100000000))
        throw new HttpsError("invalid-argument", `Preço inválido para ${field}.`);
      rates[field] = value;
    }
    const invoiceFeeCents = input.invoiceFeeCents;
    if (!Number.isSafeInteger(invoiceFeeCents) || invoiceFeeCents < 0 || invoiceFeeCents > 1000000)
      throw new HttpsError("invalid-argument", "Tarifa de emissão do boleto inválida.");
    await ref.set({
      rates,
      invoiceFeeCents,
      version: FieldValue.increment(1),
      updatedBy: req.auth.uid,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  }
  const snapshot = await ref.get();
  const data = snapshot.data() || {};
  return {
    configured: !!snapshot.exists,
    rates: Object.fromEntries(PRICED_USAGE_FIELDS.map(field => [field, Number.isSafeInteger(data.rates?.[field]) ? data.rates[field] : null])),
    invoiceFeeCents: Number.isSafeInteger(data.invoiceFeeCents) ? data.invoiceFeeCents : null,
    version: Number.isSafeInteger(data.version) ? data.version : 0,
    complete: PRICED_USAGE_FIELDS.every(field => Number.isSafeInteger(data.rates?.[field]) && data.rates[field] >= 0),
    canConfigure: admin,
  };
}
