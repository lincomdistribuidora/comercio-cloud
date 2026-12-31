import { collaborationProfiles } from "./collaborationProfiles.js";
import { isPlatformOperator } from "./platformOperator.js";

/** Classifica os perfis pelos índices de conta que o fluxo de login já mantém. */
export async function classifyAccountRoles(db, uid, token) {
  const [partner, developer, tenantRefs] = await Promise.all([
    db.collection("partners").doc(uid).get(),
    db.collection("developerContributors").doc(uid).get(),
    db.collection(`users/${uid}/tenants`).limit(500).get(),
  ]);
  const memberRefs = tenantRefs.docs.map((ref) =>
    db.doc(`tenants/${ref.id}/members/${uid}`),
  );
  const memberships = memberRefs.length ? await db.getAll(...memberRefs) : [];
  const roles = [];
  if (isPlatformOperator(token)) roles.push("admin");
  if (partner.exists) {
    const profiles = collaborationProfiles(partner.get("profiles"), developer.data());
    if (profiles.commercial) roles.push("socio");
    if (profiles.developer) roles.push("desenvolvedor");
  }
  if (memberships.some((doc) => doc.get("active") === true)) roles.push("cliente");
  if (!roles.length) roles.push("cliente");
  return [...new Set(roles)];
}
