import { HttpsError } from "firebase-functions/v2/https";
import { assistanceAllows } from "./domain/supportAssistance.js";
import { SIMULATION_PAGES, SIMULATION_PRODUCT_LIMIT, SIMULATION_PROFILE_LIMIT, simulationProfile, assertSimulationProfile, simulationSettings, simulationCatalog } from "./domain/supportSimulation.js";

const fail = (message, code = "permission-denied") => { throw new HttpsError(code, message); };
// Invoked only inside the existing support transaction, after validating the
// ticket, requester membership and active grant. The transaction may write
// the support audit document, never any tenant data.
export async function readSupportSimulation({db, tx, ticket, member, session, data, now, admin, requester}) {
  if (!admin || requester || member?.role !== "owner" || member.active !== true)
    fail("A simulação exige autorização do proprietário e operador da plataforma.");
  const page = data.page;
  if (!SIMULATION_PAGES.includes(page) || !assistanceAllows(session,"simulation",page,now))
    fail("Esta tela não foi autorizada para simulação.");
  const tenant = db.doc("tenants/" + ticket.tenantId);
  const ts = await tx.get(tenant);
  const realSettings = ts.data();
  if (!realSettings || realSettings.archived) fail("Estabelecimento indisponível.");
  if (data.action === "assistSimulationProfiles") {
    const result = await tx.get(tenant.collection("members").where("active","==",true).limit(SIMULATION_PROFILE_LIMIT+1));
    if (result.size > SIMULATION_PROFILE_LIMIT) fail("Mais de 200 vínculos ativos. Contate o suporte para uma consulta específica.", "resource-exhausted");
    return { profiles:result.docs.map(doc => simulationProfile(doc.data(),doc.id))
      .filter(profile => profile && (page === "sales" || profile.role === "owner")) };
  }
  if (data.action !== "assistSimulationLoad") fail("Ação inválida.","invalid-argument");
  if (typeof data.profileUid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(data.profileUid))
    fail("Perfil inválido.","invalid-argument");
  const ms = await tx.get(tenant.collection("members").doc(data.profileUid));
  const profile = simulationProfile(ms.data(),data.profileUid);
  // For a seller with sales permission removed, we can report the blocked
  // profile (including count only) without exposing product records.
  if (!profile || (page === "products" && profile.role !== "owner")) fail("Perfil não autorizado.");
  const denied = page === "sales" && profile.role === "seller" && !profile.permissions.includes("sales.create");
  if (!denied) assertSimulationProfile(profile,page);
  const cash = page === "sales" ? await tx.get(tenant.collection("cashRegister").doc("current")) : null;
  const settings = simulationSettings(realSettings,cash?.data(),now);
  const query = tenant.collection("products").limit(SIMULATION_PRODUCT_LIMIT+1);
  const records = await tx.get(query);
  if (records.size > SIMULATION_PRODUCT_LIMIT) fail("Catálogo acima de 2.000 registros. A simulação completa não foi carregada.", "resource-exhausted");
  const { products, counts } = simulationCatalog(records.docs,settings,profile);
  const enabled = page === "products" ? settings.enabledModules.includes("products") : settings.enabledModules.includes("sales");
  return { page, profile, settings, products:denied || !enabled ? [] : products, counts,
    denied:denied || !enabled, revision:Number(realSettings.workspaceRevision)||0,
    capturedAt:now, expiresAt:session.expiresAt };
}
