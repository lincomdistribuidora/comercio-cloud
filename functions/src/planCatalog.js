import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { isPlatformOperator } from "./domain/platformOperator.js";

// Imported modules are evaluated before index.js applies its global options.
export const commercialPlans = onCall({ region: "southamerica-east1", minInstances: 0, maxInstances: 10 }, async req => {
  const db = getFirestore();
  if (req.data?.action === "save") {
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
