import { HttpsError } from "firebase-functions/v2/https";
import { effectiveModulesForSettings } from "./industryCatalog.js";
import { tenantSectors } from "./tenantSectors.js";
import { sellerPageAllowed, sellerCollectionAllowed, sellerRecord, sellerSettings } from "./sellerWorkspaceAccess.js";
import { cashAvailability, cashRequired } from "./cashPolicy.js";
import { billingLifecycleStatus } from "./billingLifecycle.js";
import { SIMULATION_PAGES } from "./supportAssistance.js";

export { SIMULATION_PAGES };
export const SIMULATION_PRODUCT_LIMIT = 2000;
export const SIMULATION_PROFILE_LIMIT = 200;
const fail = (message, code = "permission-denied") => { throw new HttpsError(code, message); };
export function simulationProfile(member, uid) {
  if (member?.active !== true || !["owner", "seller"].includes(member.role)) return null;
  return { uid, role:member.role, name:typeof member.name === "string" ? member.name.slice(0,200) : "",
    permissions:Array.isArray(member.permissions) ? member.permissions.filter(p => typeof p === "string") : [] };
}
export function assertSimulationProfile(member, page) {
  if (!member || !SIMULATION_PAGES.includes(page) || (page!=="sales"&&member.role!=="owner") || !sellerPageAllowed(member,page) ||
      (member.role === "seller" && !sellerCollectionAllowed(member,"products")))
    fail("Perfil sem acesso à tela escolhida.");
}
export function simulationSettings(settings, cash, now = Date.now()) {
  if (!settings || settings.archived) fail("Estabelecimento indisponível.");
  const billing = settings.billing || settings.subscription || {};
  const lifecycle = billingLifecycleStatus(billing, now);
  const until = billing.accessUntil?.toDate ? billing.accessUntil.toDate() : billing.accessUntil ? new Date(billing.accessUntil) : null;
  if (lifecycle.status === "canceled" || (lifecycle.status === "canceled_by_customer" && (!until || now > until.getTime())))
    fail("Esta assinatura não permite acesso.");
  const modules = effectiveModulesForSettings(settings);
  // Exactly the operational fields permitted to sellers, also for the owner
  // preview. No billing, owner credentials, integrations or private settings.
  const projected = sellerSettings({ role:"seller" }, { ...settings, sectors:tenantSectors(settings),
    enabledModules:modules, moduleSelectionVersion:2, cashRegisterRequired:cashRequired(settings) });
  delete projected.logoId;
  // Only the service catalog is relevant. No individual customer information.
  if (projected.barbershop) projected.barbershop = { services:(Array.isArray(projected.barbershop.services) ? projected.barbershop.services : []).filter(service => service && typeof service === "object").map(service => Object.fromEntries(["id","name","priceCents","active"].filter(key => service[key] !== undefined).map(key => [key,service[key]]))) };
  const availability = cashAvailability(cash, new Date(now));
  return { ...projected, cashRegisterStatus:{ today:availability.today, businessDate:availability.businessDate,
    open:availability.open, previousDay:availability.previousDay, policyVersion:settings.cashPolicyVersion || 0 } };
}

export function simulationCatalog(docs, settings, member) {
  const products = docs.map(doc => {
    const record = sellerRecord({role:"seller"}, "products", doc.data(), doc.id);
    // Do not cause Storage/cache reads with the operator's session.
    delete record.imageId; delete record.imageSource;
    return record;
  });
  const active = products.filter(p => !p.archived);
  const enabled = settings.enabledModules.includes("products");
  const salesAllowed = settings.enabledModules.includes("sales") && sellerPageAllowed(member,"sales");
  return { products, counts:{ total:products.length, active:active.length, archived:products.length-active.length,
    inStock:active.filter(p => Number.isFinite(Number(p.stock)) && Number(p.stock)>0).length,
    sellerCatalog:enabled && salesAllowed ? active.length : 0 } };
}
