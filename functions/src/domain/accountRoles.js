import { isPlatformOperator } from "./platformOperator.js";

export async function classifyAccountRoles(db, uid, token) {
  const [partner, memberships] = await Promise.all([
    db.collection("partners").doc(uid).get(),
    db.collectionGroup("members").where("uid", "==", uid).limit(500).get(),
  ]);
  const roles = [];
  if (isPlatformOperator(token)) roles.push("admin");
  if (partner.exists) roles.push("socio");
  if (memberships.docs.some((doc) => doc.get("active") === true)) roles.push("cliente");
  if (!roles.length) roles.push("cliente");
  return [...new Set(roles)];
}
