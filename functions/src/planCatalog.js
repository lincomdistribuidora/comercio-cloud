import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { isPlatformOperator } from "./domain/platformOperator.js";

const DEFAULT_QUOTE_PRICING = Object.freeze({ pagePriceCents: 100, itemPriceCents: 1 });
const MAX_QUOTE_RATE_CENTS = 10000000;

function validateQuotePricing(pricing) {
  const { pagePriceCents, itemPriceCents } = pricing || {};
  if (!Number.isSafeInteger(pagePriceCents) || pagePriceCents < 0 || pagePriceCents > MAX_QUOTE_RATE_CENTS ||
      !Number.isSafeInteger(itemPriceCents) || itemPriceCents < 0 || itemPriceCents > MAX_QUOTE_RATE_CENTS) {
    throw new HttpsError("invalid-argument", "Informe valores válidos para página e componente.");
  }
  return { pagePriceCents, itemPriceCents };
}

// Imported modules are evaluated before index.js applies its global options.
export const commercialPlans = onCall({ region: "southamerica-east1", minInstances: 0, maxInstances: 10 }, async req => {
  const db = getFirestore();
  const action = req.data?.action;

  if (action === "quote-pricing" || action === "save-quote-pricing") {
    if (action === "save-quote-pricing" && !isPlatformOperator(req.auth?.token)) {
      throw new HttpsError("permission-denied", "Acesso exclusivo da administração.");
    }
    const settings = db.collection("platformSettings").doc("quotePricing");
    if (action === "save-quote-pricing") {
      const pricing = validateQuotePricing(req.data.pricing);
      await settings.set({
        ...pricing,
        updatedBy: req.auth.uid,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      return pricing;
    }
    const snapshot = await settings.get();
    const data = snapshot.exists ? snapshot.data() : {};
    return {
      pagePriceCents: Number.isSafeInteger(data.pagePriceCents) && data.pagePriceCents >= 0 ? data.pagePriceCents : DEFAULT_QUOTE_PRICING.pagePriceCents,
      itemPriceCents: Number.isSafeInteger(data.itemPriceCents) && data.itemPriceCents >= 0 ? data.itemPriceCents : DEFAULT_QUOTE_PRICING.itemPriceCents,
    };
  }

  if (action === "save") {
    if (!isPlatformOperator(req.auth?.token)) throw new HttpsError("permission-denied", "Acesso exclusivo da administração.");
    const {id, name, monthlyCents, features, terms, active} = req.data.plan || {};
    if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id) ||
        typeof name !== "string" || !name.trim() || name.length > 80 ||
        !Number.isSafeInteger(monthlyCents) || monthlyCents < 0 || monthlyCents > 10000000 ||
        typeof features !== "string" || features.length > 4000 ||
        typeof terms !== "string" || terms.length > 20000 || typeof active !== "boolean")
      throw new HttpsError("invalid-argument", "Confira os campos do plano.");
    await db.collection("commercialPlans").doc(id).set({
      name:name.trim(), monthlyCents, features, terms, active,
      updatedBy:req.auth.uid, updatedAt:FieldValue.serverTimestamp()
    });
  }
  const admin = isPlatformOperator(req.auth?.token);
  const collection = db.collection("commercialPlans");
  const snapshot = await (admin ? collection : collection.where("active","==",true)).limit(100).get();
  return snapshot.docs.map(doc => {
    const {name, monthlyCents, features, terms, active} = doc.data();
    return {id:doc.id, name, monthlyCents, features, terms, active};
  });
});
