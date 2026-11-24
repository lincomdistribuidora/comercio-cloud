import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { validateQualityProfile, QUALITY_SECTIONS, ISO_9001_EDITION } from "./domain/qualityManagement.js";
const REGION = "southamerica-east1";
export const qualityManagement = onCall({ region: REGION }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  const tenantId = req.data?.tenantId;
  if (typeof tenantId !== "string" || !tenantId || tenantId.includes("/") || tenantId.length > 128) throw new HttpsError("invalid-argument", "Estabelecimento inválido.");
  const db = getFirestore();
  const tenant = db.doc(`tenants/${tenantId}`);
  const [settings, member] = await Promise.all([tenant.get(), tenant.collection("members").doc(req.auth.uid).get()]);
  const admin = isPlatformOperator(req.auth.token);
  if (!admin && !(member.data()?.active === true && member.data()?.role === "owner")) throw new HttpsError("permission-denied", "Acesso restrito ao proprietário do estabelecimento.");
  if (!settings.exists || settings.get("archived")) throw new HttpsError("not-found", "Estabelecimento não encontrado.");
  const enabled = (settings.get("enabledModules") || []).includes("quality");
  if (!admin && !enabled) throw new HttpsError("failed-precondition", "Ative o módulo Qualidade nas configurações da empresa para utilizá-lo.");
  const ref = tenant.collection("quality").doc("managementSystem");
  if (req.data?.action === "get") {
    const snap = await ref.get();
    return { standard: ISO_9001_EDITION, sections: QUALITY_SECTIONS, profile: snap.data() || null, enabled };
  }
  if (req.data?.action !== "save") throw new HttpsError("invalid-argument", "Ação inválida.");
  const profile = validateQualityProfile(req.data.profile || {});
  await ref.set({ ...profile, updatedBy: req.auth.uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return { saved: true, standard: ISO_9001_EDITION, profile };
});
