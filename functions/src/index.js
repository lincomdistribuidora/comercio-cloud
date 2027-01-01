import { collaborationProfiles, activateCollaborationProfile } from "./domain/collaborationProfiles.js";
import { INDUSTRIES, MODULES, modulesForIndustries, modulesAvailableForIndustries, effectiveModulesForSettings, expandLegacyModules, permissionsForModules, cashModuleEnabled } from "./domain/industryCatalog.js";
export { personalPreferences } from "./personalPreferences.js";
import { handleRecruitment } from "./recruitment.js";
import { cashAvailability, cashSaleError, cashRequired, cashCheckoutError } from "./domain/cashPolicy.js";
import { validateCompanyThemes, PARTNER_THEME_OPTIONS } from "./domain/companyThemes.js";
export { cashRegister } from "./cashRegister.js";
export { platformAgenda } from "./platformAgenda.js";
import { cancellationPayments } from "./domain/saleCancellation.js";
import { existingSalePayments, prepareSalePaymentEdit } from "./domain/salePaymentEdit.js";
import { anonymousCardAllowed } from "./domain/paymentPrices.js";
import { canEditSale, draftTime } from "./domain/saleAccess.js";
export { storeCommunication } from "./storeCommunication.js";
export { employeePasswordAdministration, employeePasswordLogin, employeeLoginBranding } from "./employeePasswords.js";
import { tenantSectors, teamModuleEnabled } from "./domain/tenantSectors.js";
import { validateStockEntryReasons } from "./domain/stockReasons.js";
import { validatePaymentPrices, productUnitPrice, paymentChoices, customPaymentId, validatePaymentMethods, productDiscountEnabled } from "./domain/paymentPrices.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { productBaseConflict, productEditSnapshot, recoveryChainConflict, PRODUCT_CONFLICT_MESSAGE, LEGACY_CONFLICT_MESSAGE } from "./domain/productEditConflict.js";
import { OFFLINE_COMMANDS, validCommandId } from "./domain/offlineCommands.js";
import { defineSecret } from "firebase-functions/params";
import { normalizePixKey, maskPixKey, encryptPixKey } from "./domain/partnerPayout.js";
export { commercialPlans } from "./planCatalog.js";
export { updatesHistory } from "./updatesHistory.js";
export { developerProjects } from "./developerProjects.js";
export { developerContributions } from "./developerContributions.js";
export { platformDelegation } from "./platformDelegation.js";
export { githubDeveloperOAuthStart, githubDeveloperOAuthCallback } from "./developerGithubOAuth.js";
export { transportEnrollment, transportManagement } from "./transportCollective.js";
export { transportCommunications } from "./transportCommunications.js";
export { partnerMarketplace } from "./partnerMarketplace.js";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { findActiveSponsorPromotion } from "./domain/sponsorPromotion.js";
import { subscriptionBillingStatus } from "./domain/subscriptionBillingStatus.js";
import { billingLifecycleStatus } from "./domain/billingLifecycle.js";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import { observed, usageReport, usagePricingConfig as readUsagePricingConfig } from "./usage.js";
import { importCompany } from "./legacyMigration.js";
import { tenantData as manageTenantData } from "./tenantData.js";
import {
  workspaceSnapshot,
  readPublicStore,
  storeAccess,
  publicPath,
  routeKey,
  slug,
} from "./workspace.js";
import { validateStorefront } from "./domain/storefront.js";
import { validateMenu } from "./domain/menus.js";
import { canSellWithStock } from "./domain/stockPolicy.js";
import { assertEstablishmentArchiveAllowed } from "./domain/establishmentPolicy.js";
import { canCreateEmployeeVoucher, canRegisterEmployeeVoucherPayment } from "./domain/employeeVouchers.js";
import {
  publicInstagramService,
  instagramOptions,
} from "./instagram/endpoints.js";
export {
  instagramStatus,
  instagramStart,
  instagramSelect,
  instagramSync,
  instagramPreferences,
  instagramDisconnect,
  instagramOAuth,
} from "./instagram/endpoints.js";
function validateProductIconSvg(value) {
  const reject = () => { throw new Error("SVG inválido ou contém recursos não permitidos."); };
  if (typeof value !== "string" || !value.trim() || value.length > 12000) reject();
  const source = value.trim();
  if (/<!|<!--|<\s*(?:script|foreignObject|image|iframe|audio|video)\b|\bon[a-z]+\s*=|\b(?:href|style)\s*=|url\s*\(/i.test(source)) reject();
  const allowedTags = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
  const allowedAttributes = new Set([
    "xmlns", "viewBox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
    "fill-rule", "clip-rule", "fill-opacity", "stroke-opacity", "opacity", "stroke-dasharray", "stroke-dashoffset",
    "stroke-miterlimit", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points",
  ]);
  const numeric = (input) => /^-?(?:\d+\.?\d*|\.\d+)(?:px|em|rem|%)?$/i.test(input);
  const color = (input) => /^(?:none|currentColor|#[0-9a-f]{3,8}|[a-z]{1,20})$/i.test(input);
  const tokens = [...source.matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>/gi)];
  if (!tokens.length || /[<>]/.test(source.replace(/<(\/?)([a-z][a-z0-9]*)([^>]*)>/gi, ""))) reject();
  const stack = [];
  let rootSeen = false;
  let viewBoxSeen = false;
  let drawingSeen = false;
  for (const token of tokens) {
    const closing = token[1] === "/";
    const tag = token[2].toLowerCase();
    const tail = token[3];
    if (!allowedTags.has(tag)) reject();
    if (!rootSeen && (closing || tag !== "svg")) reject();
    if (rootSeen && tag === "svg") reject();
    if (!rootSeen) rootSeen = true;
    if (closing) {
      if (tail.trim() || stack.pop() !== tag) reject();
      continue;
    }
    const selfClosing = /\/\s*$/.test(tail);
    const attributesText = tail.replace(/\/\s*$/, "");
    const attributePattern = /([a-z][a-z0-9:-]*)\s*=\s*("([^"]*)"|'([^']*)')/gi;
    let remaining = attributesText;
    let attribute;
    while ((attribute = attributePattern.exec(attributesText))) {
      remaining = remaining.replace(attribute[0], "");
      const name = attribute[1];
      const valueText = attribute[3] ?? attribute[4] ?? "";
      if (!allowedAttributes.has(name)) reject();
      if (name === "xmlns") {
        if (tag !== "svg" || valueText !== "http://www.w3.org/2000/svg") reject();
      } else if (name === "viewBox") {
        if (tag !== "svg" || !/^-?[\d.]+[ ,]+-?[\d.]+[ ,]+[\d.]+[ ,]+[\d.]+$/.test(valueText)) reject();
        viewBoxSeen = true;
      } else if (name === "d") {
        if (tag !== "path" || !/^[a-z0-9.,+\-\s]+$/i.test(valueText)) reject();
        drawingSeen = true;
      } else if (name === "points" || name === "stroke-dasharray") {
        if (!/^-?[\d.,+\s]+$/.test(valueText)) reject();
      } else if (name === "fill" || name === "stroke") {
        if (!color(valueText)) reject();
      } else if (name === "stroke-linecap") {
        if (!/^(butt|round|square)$/i.test(valueText)) reject();
      } else if (name === "stroke-linejoin") {
        if (!/^(miter|round|bevel)$/i.test(valueText)) reject();
      } else if (name === "fill-rule" || name === "clip-rule") {
        if (!/^(nonzero|evenodd)$/i.test(valueText)) reject();
      } else if (name === "opacity" || name === "fill-opacity" || name === "stroke-opacity") {
        if (!/^(?:0|1|0?\.\d+)$/.test(valueText)) reject();
      } else if (name !== "xmlns" && !numeric(valueText)) reject();
    }
    if (remaining.trim()) reject();
    if (["path", "circle", "rect", "line", "polyline", "polygon", "ellipse"].includes(tag)) drawingSeen = true;
    if (!selfClosing) stack.push(tag);
  }
  if (!rootSeen || !viewBoxSeen || !drawingSeen || stack.length) reject();
  return source;
}

initializeApp();
setGlobalOptions({
  region: "southamerica-east1",
  minInstances: 0,
  maxInstances: 2,
});
const db = getFirestore();

async function sponsorPromotionForUid(uid, verifiedEmail = "", now = Date.now()) {
  let email = verifiedEmail;
  if (!email) {
    try {
      const account = await getAuth().getUser(uid);
      if (account.emailVerified) email = account.email || "";
    } catch (error) {
      console.warn("Could not resolve sponsor account email", { uid, message: error?.message });
    }
  }
  return findActiveSponsorPromotion(db, uid, now, email);
}
const partnerDataEncryptionKey = defineSecret("PARTNER_DATA_ENCRYPTION_KEY");
const ACTIVE_INDUSTRIES = new Set(INDUSTRIES.filter(item => item.active).map(item => item.id));
const ACTIVE_MODULES = new Set(MODULES.filter(item => item.active).map(item => item.id));
const modulesForSectors = modulesForIndustries;
const compatibleModulesForSectors = sectors => modulesAvailableForIndustries(sectors).map(item => item.id);
function compatibleModules(value, sectors, fallback, version) {
  let selected = selectedCatalogValues(value, ACTIVE_MODULES, fallback);
  if (value !== undefined && version !== 2) selected = expandLegacyModules(selected, sectors);
  const compatible = new Set(compatibleModulesForSectors(sectors));
  if (selected.some(module => !compatible.has(module))) fail("Um módulo selecionado não é compatível com os segmentos desta empresa.");
  if (selected.includes("purchases") && !selected.includes("stock")) fail("Compras exige o módulo Estoque.");
  if (sectors.includes("public_transport") && !selected.includes("transport")) selected.push("transport");
  return selected;
}
function selectedCatalogValues(value, allowed, fallback = []) {
  if (value === undefined) return fallback;
  if (!Array.isArray(value) || value.length > allowed.size) fail("Seleção de segmentos ou módulos inválida.");
  const values = [...new Set(value)];
  if (values.some((item) => typeof item !== "string" || !allowed.has(item))) fail("Um dos segmentos ou módulos ainda não está disponível.");
  return values;
}
const PERMISSIONS = [
  "recruitment.manage",
  "people_development.manage",
  "products.write", "sales.create", "sales.approve", "stock.adjust",
  "employees.manage", "finance.manage", "data.import", "reports.view",
  "website.manage", "properties.manage", "customers.manage", "tables.configure", "transport.manage", "transport.admin", "transport.staff", "transport.maintenance", "transport.plan", "transport.fleet", "transport.shifts", "transport.operations", "transport.attendance", "transport.communicate", "transport.video", "transport.video.request", "transport.legal",
];
function permissionsForSectors(sectors, selectedModules) {
  const compatible = compatibleModulesForSectors(sectors);
  const enabled = (Array.isArray(selectedModules) ? selectedModules : modulesForSectors(sectors)).filter(module => compatible.includes(module));
  return new Set(["data.import", ...permissionsForModules(enabled)]);
}
/** Produz erros de domínio legíveis pelo SDK callable. */
function fail(message, code = "invalid-argument") {
  throw new HttpsError(code, message);
}
/** Exige autenticação; dados de usuário nunca vêm do payload. */
function uidOf(req) {
  if (!req.auth) fail("Entre na sua conta.", "unauthenticated");
  return req.auth.uid;
}
/** Valida e limita texto, evitando documentos arbitrários enviados pelo cliente. */
function text(value, max = 120, required = true) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    fail("Texto inválido.");
  return value.trim();
}
/** Valida identificador de documento e impede travessia de caminhos. */
function normalizeTransportProfile(value, organizationName) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("Informe o perfil do cliente de transporte.");
  const customerType = one(value.customerType, ["authority", "union", "operator"]);
  const country = value.country === "" ? "" : text(value.country || "Brasil", 80, false);
  const state = value.state === "" ? "" : text(value.state || (country === "Brasil" ? "Espírito Santo" : ""), 80, false);
  const city = text(value.city || "", 100, false);
  const name = text(organizationName, 120);
  if (customerType !== "operator" && !name) fail("Informe o nome do órgão ou sindicato.");
  return { customerType, country, state, city, organizationName: name || organizationName };
}
function identifier(value) {
  if (
    typeof value !== "string" ||
    !value ||
    value.length > 128 ||
    value.includes("/")
  )
    fail("Identificador inválido.");
  return value;
}
/** Exige inteiro seguro dentro dos limites de negócio. */
function integer(value, min = 0, max = 1e12) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail("Número inválido.");
  return value;
}
/** Restringe valores enumerados no servidor. */
function one(value, values) {
  if (!values.includes(value)) fail("Opção inválida.");
  return value;
}
function normalizePropertyPricingStudy(value, targetArea, targetPropertyType = "apartment", targetLocation = "") {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) fail("Estudo comparativo inválido.");
  if (!["orbita-comparative-median-v1", "orbita-comparative-median-v2"].includes(value.method)) fail("Método de precificação inválido.");
  if (!Array.isArray(value.samples) || value.samples.length > 5) fail("Informe até cinco imóveis comparáveis.");
  const propertyTypes = ["house", "apartment", "land", "lot", "commercial", "rural", "other"];
  const areaBases = ["built", "land"];
  const standards = ["basic", "standard", "high", "unknown"];
  const floorings = ["ceramic", "porcelain", "wood", "vinyl", "stone", "other", "unknown"];
  const conditions = ["new", "good", "renovation", "unknown"];
  const subjectInput = value.subject || {};
  const propertyType = one(subjectInput.propertyType || targetPropertyType, propertyTypes);
  const areaBasis = one(subjectInput.areaBasis || (["land", "lot"].includes(propertyType) ? "land" : "built"), areaBases);
  const subject = {
    propertyType,
    areaBasis,
    location: text(subjectInput.location || targetLocation || "", 160, false),
    finishStandard: one(subjectInput.finishStandard || "unknown", standards),
    flooring: one(subjectInput.flooring || "unknown", floorings),
    condition: one(subjectInput.condition || "unknown", conditions),
  };
  const samples = value.samples.map(sample => {
    if (!sample || typeof sample !== "object" || Array.isArray(sample)) fail("Amostra comparativa inválida.");
    const sampleType = one(sample.propertyType || "other", propertyTypes);
    const area = Number(sample.area || 0);
    if (!Number.isFinite(area) || area < 0 || area > 1e7) fail("Área de amostra inválida.");
    const observedDate = text(sample.observedDate || "", 10, false);
    if (observedDate && !/^\d{4}-\d{2}-\d{2}$/.test(observedDate)) fail("Data da amostra inválida.");
    return {
      propertyType: sampleType,
      areaBasis: one(sample.areaBasis || (["land", "lot"].includes(sampleType) ? "land" : "built"), areaBases),
      location: text(sample.location || "", 160, false),
      area,
      priceCents: integer(sample.priceCents ?? 0, 0, 1e13),
      source: text(sample.source || "", 300, false),
      observedDate,
      status: one(sample.status || "asking", ["asking", "sold"]),
      finishStandard: one(sample.finishStandard || "unknown", standards),
      flooring: one(sample.flooring || "unknown", floorings),
      condition: one(sample.condition || "unknown", conditions),
    };
  });
  const hasInformation = subject.location || subject.finishStandard !== "unknown" || subject.flooring !== "unknown" || subject.condition !== "unknown" || samples.some(sample => sample.location || sample.area || sample.priceCents || sample.source || sample.observedDate || sample.finishStandard !== "unknown" || sample.flooring !== "unknown" || sample.condition !== "unknown");
  if (!hasInformation) return null;
  const comparableUnitPrices = samples
    .filter(sample => sample.area > 0 && sample.priceCents > 0 && sample.propertyType === subject.propertyType && sample.areaBasis === subject.areaBasis)
    .map(sample => sample.priceCents / sample.area)
    .sort((left, right) => left - right);
  const area = Number(targetArea || 0);
  let computed = null;
  if (Number.isFinite(area) && area > 0 && comparableUnitPrices.length >= 3) {
    const middle = Math.floor(comparableUnitPrices.length / 2);
    const medianUnitPriceCents = comparableUnitPrices.length % 2
      ? comparableUnitPrices[middle]
      : (comparableUnitPrices[middle - 1] + comparableUnitPrices[middle]) / 2;
    const marketValueCents = Math.round(medianUnitPriceCents * area);
    computed = {
      sampleCount: comparableUnitPrices.length,
      medianUnitPriceCents: Math.round(medianUnitPriceCents),
      competitiveValueCents: Math.round(marketValueCents * 0.95),
      marketValueCents,
      optimisticValueCents: Math.round(marketValueCents * 1.05),
    };
  }
  return { method: "orbita-comparative-median-v2", subject, samples, computed };
}
function selectedBarberServices(settings, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 12)
    fail("Selecione ao menos um serviço.");
  const unique = [...new Set(ids.map(identifier))];
  if (unique.length !== ids.length) fail("Serviços repetidos na seleção.");
  const catalog = Array.isArray(settings.barbershop?.services) ? settings.barbershop.services : [];
  return unique.map((id) => {
    const service = catalog.find((item) => item.id === id && item.active !== false);
    if (!service) fail("Um dos serviços não está ativo no catálogo.");
    return { id: service.id, name: service.name, category: service.category || "Geral", priceCents: integer(service.priceCents, 0, 1e10) };
  });
}
/** Checa a capacidade atual, relida dentro da transação. */
function allowed(member, permission) {
  return (
    member?.active === true &&
    (member?.role === "owner" || member?.permissions?.includes(permission))
  );
}
/** Calcula a conversão usando o fator persistido no servidor. */
function quantity(payload, product) {
  const q = integer(payload.quantity, 1, 1000000);
  one(payload.pack, ["unit", "package"]);
  return integer(
    q * (payload.pack === "package" ? product.packSize : 1),
    1,
    1e12,
  );
}
/** Lista empresas somente pelo índice do usuário; cadastro de funcionário atualiza esse índice. */
export const memberships = onCall(async (req) => {
  const uid = uidOf(req);
  
  const refs = await db.collection(`users/${uid}/tenants`).limit(10000).get();
  const rows = await Promise.all(
    refs.docs.map(async (ref) => {
      const [tenant, member] = await Promise.all([
        db.doc(`tenants/${ref.id}`).get(),
        db.doc(`tenants/${ref.id}/members/${uid}`).get(),
      ]);
      return tenant.exists &&
        !tenant.data().archived &&
        member.exists &&
        member.data().active === true
        ? {
            id: ref.id,
            name: tenant.data().name,
            plan: tenant.data().plan,
            loginPath: storeAccess(ref.id, tenant.data()).path,
            member: member.data(),
          }
        : null;
    }),
  );
  return rows.filter(Boolean);
});
/** Lista somente empresas cujo ownerUid é o usuário autenticado, inclusive arquivadas. */
export const ownedEstablishments = onCall(async (req) => {
  const uid = uidOf(req);
  const verifiedEmail = req.auth?.token?.email_verified === true ? req.auth.token.email : "";
  if (req.data?.checkOnly === true) {
    const [profile, sponsorPromotion] = await Promise.all([
      db.doc(`users/${uid}`).get(),
      sponsorPromotionForUid(uid, verifiedEmail),
    ]);
    return { revision: Number(profile.get("ownedRevision")) || 0, sponsorEligible: sponsorPromotion.active };
  }
  const sponsorPromotion = await sponsorPromotionForUid(uid, verifiedEmail);
  const [profile, refs] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    db.collection(`users/${uid}/tenants`).limit(10000).get(),
  ]);
  const rows = await Promise.all(refs.docs.map(async (ref) => {
    const snapshot = await db.doc(`tenants/${ref.id}`).get();
    if (!snapshot.exists || snapshot.get("ownerUid") !== uid) return null;
    const data = snapshot.data();
    return {
      id: ref.id,
      name: data.name || "Empresa sem nome",
      companyId: data.companyId || ref.id,
      parentTenantId: data.parentTenantId || null,
      plan: data.plan || "free",
      archived: data.archived === true,
      loginPath: storeAccess(ref.id, data).path,
      ownerEmail: req.auth.token.email || "",
      sectors: Array.isArray(data.sectors) ? data.sectors : [],
      enabledModules: effectiveModulesForSettings(data),
      moduleSelectionVersion: 2,
      transportProfile: data.transportProfile || null,
      currency: data.currency || "BRL",
      location: data.location || "",
      website: data.website || "",
      salePolicy: data.salePolicy || "automatic",
      allowNegativeStock: data.allowNegativeStock === true,
      sponsorEligible: sponsorPromotion.active,
      sponsorPromotionEnabled: data.sponsorPromotionEnabled === true,
      logoId: data.logoId || "",
    };
  }));
  return {
    revision: Number(profile.get("ownedRevision")) || 0,
    establishments: rows.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
});
// Identifier-first entry intentionally returns only account existence, never profile data.
export const accountEntry = onCall(async req => {
  const email = typeof req.data?.email === "string" ? req.data.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Informe um e-mail válido.");
  const key = createHash("sha256").update(req.rawRequest.ip || "unknown").digest("hex");
  const ref = db.collection("authEntryLimits").doc(key);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref), now = Date.now();
    const sameWindow = now - (snap.get("startedAt") || 0) < 600000;
    const count = sameWindow ? (snap.get("count") || 0) : 0;
    if (count >= 20) fail("Muitas tentativas. Aguarde dez minutos.", "resource-exhausted");
    tx.set(ref, {count:count + 1, startedAt:sameWindow ? snap.get("startedAt") : now});
  });
  try {
    await getAuth().getUserByEmail(email);
    return {exists:true};
  } catch (e) {
    if (e.code === "auth/user-not-found") return {exists:false};
    throw new HttpsError("unavailable", "Não foi possível verificar o e-mail. Tente novamente.");
  }
});

export const partnerReport = onCall(async req => {
  const uid = uidOf(req);
  const partner = await db.collection("partners").doc(uid).get();
  if (!partner.exists) fail("Cadastre-se como parceiro primeiro.", "failed-precondition");
  if (!collaborationProfiles(partner.get("profiles")).commercial) fail("Ative o perfil comercial.", "permission-denied");
  if (["inactive_unpaid", "canceled_by_customer"].includes(partner.get("status"))) fail(partner.get("status") === "canceled_by_customer" ? "Este cadastro de parceiro foi cancelado pelo titular." : "Este cadastro de parceiro foi desativado por falta de pagamento.", "permission-denied");
  const rows = await db.collection("partnerReferrals").where("partnerUid", "==", uid).limit(501).get();
  if (rows.size > 500) fail("Relatório excedeu o limite. Solicite um relatório completo ao suporte.", "resource-exhausted");
  return {createdAt:partner.get("createdAt")?.toDate().toISOString() || null,
    referrals:rows.docs.map(doc => ({id:doc.id, status:doc.get("status") || "pending",
      createdAt:doc.get("createdAt")?.toDate().toISOString() || null})),
    financialStatus:"not-integrated"};
});

export const partnerEnrollment = onCall({ secrets: [partnerDataEncryptionKey] }, async (req) => {
  const uid = uidOf(req);
  if (req.auth.token.orbitaEmployee === true) fail("Acesso restrito à loja.", "permission-denied");
  const ref = db.collection("partners").doc(uid);
  if (req.data?.action === "activateProfile") {
    const role = req.data?.role;
    if (!["commercial","developer"].includes(role)) fail("Perfil de colaboração inválido.");
    const developerRef = db.collection("developerContributors").doc(uid);
    return db.runTransaction(async tx => {
      const [existing, developer] = await Promise.all([tx.get(ref), tx.get(developerRef)]);
      if (!existing.exists) fail("Conclua primeiro seu cadastro.", "failed-precondition");
      const profiles = activateCollaborationProfile(existing.get("profiles"), role, developer.data());
      tx.update(ref, {profiles});
      return {saved:true, profiles};
    });
  }
  if (req.data?.action === "collaboration") {
    const developerRef = db.collection("developerContributors").doc(uid);
    const wantsFinancialContribution = req.data?.contribution?.wantsFinancialContribution !== false;
    const contribution = {
      wantsFinancialContribution,
      model: wantsFinancialContribution ? "orbita_standard" : "independent",
      annualBonusEligible: wantsFinancialContribution,
      standardCommissionsEligible: wantsFinancialContribution,
      customTermsAllowed: !wantsFinancialContribution,
      updatedAt: FieldValue.serverTimestamp(),
    };
    return db.runTransaction(async tx => {
      const [existing, developer] = await Promise.all([tx.get(ref), tx.get(developerRef)]);
      if (!existing.exists) fail("Conclua o cadastro antes de configurar a colaboração.", "failed-precondition");
      const profiles = collaborationProfiles(existing.get("profiles"), developer.data());
      // Legacy callers can add a role, but cannot erase another active workspace.
      for (const role of ["commercial","developer"]) if (req.data?.profiles?.[role] === true) profiles[role] = true;
      tx.update(ref, {profiles, contribution, financialContributionOptOut: !wantsFinancialContribution,
        financialContributionUpdatedAt: FieldValue.serverTimestamp()});
      if (developer.exists) tx.set(developerRef, {financialContribution:contribution}, {merge:true});
      return {saved:true, profiles, contribution};
    });
  }
  if (req.data?.action === "contributionAudit") {
    if (!isPlatformOperator(req.auth.token)) fail("Acesso exclusivo da administração da plataforma.", "permission-denied");
    const snapshot = await db.collection("partners").where("financialContributionOptOut", "==", true).limit(500).get();
    return { optOuts:snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        uid:doc.id,
        email:String(data.email || ""),
        name:String(data.contact?.name || ""),
        profiles:data.profiles || {commercial:true,developer:false},
        contributionModel:data.contribution?.model || "independent",
        updatedAt:data.contributionUpdatedAt?.toDate?.().toISOString() || null,
      };
    }).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")) };
  }

  if (req.data?.action === "payout") {
    if (!(await ref.get()).exists) fail("Cadastre-se como parceiro antes de informar os dados de recebimento.", "failed-precondition");
    const payout = req.data.payout || {};
    const pixKeyType = one(payout.pixKeyType, ["cpf", "cnpj", "email", "phone", "random"]);
    let pixKey;
    try { pixKey = normalizePixKey(pixKeyType, payout.pixKey); }
    catch (error) { fail(error.message); }
    let encrypted;
    try { encrypted = encryptPixKey(pixKey, partnerDataEncryptionKey.value()); }
    catch { fail("A proteção dos dados de recebimento ainda não foi configurada pela administração.", "failed-precondition"); }
    const masked = maskPixKey(pixKeyType, pixKey);
    await ref.set({
      payout: {
        pixKeyType,
        pixKeyEncrypted: encrypted.ciphertext,
        pixKeyIv: encrypted.iv,
        pixKeyTag: encrypted.tag,
        pixKeyFingerprint: encrypted.fingerprint,
        pixKeyMasked: masked,
        verificationStatus: "pending",
        updatedAt: FieldValue.serverTimestamp(),
      },
    }, { merge: true });
    return { saved: true, payout: { pixKeyType, pixKeyMasked: masked, verificationStatus: "pending" } };
  }
  if (req.data?.action === "appearance") {
    const appearance = req.data.appearance || {};
    if (![appearance.backgroundColor, appearance.accentColor].every(c => /^#[0-9a-f]{6}$/i.test(c || ""))) fail("Informe cores válidas.");
    if (!(await ref.get()).exists) fail("Cadastre-se como parceiro primeiro.", "failed-precondition");
    let saved = {backgroundColor:appearance.backgroundColor, accentColor:appearance.accentColor};
    if (appearance.appearanceThemes !== undefined) {
      try {
        const themes = validateCompanyThemes(appearance.appearanceThemes, appearance.appearanceThemeId, appearance.appearanceDefaultMode, PARTNER_THEME_OPTIONS);
        const colors = themes[appearance.appearanceThemeId][appearance.appearanceDefaultMode];
        saved = {...saved, backgroundColor:colors.background, accentColor:colors.accent, appearanceThemes:themes, appearanceThemeId:appearance.appearanceThemeId, appearanceDefaultMode:appearance.appearanceDefaultMode,
          fontFamily:one(appearance.fontFamily || "system", ["system","classic","friendly","clean"]),
          accessibilityProfile:one(appearance.accessibilityProfile || "standard", ["standard","protanopia","deuteranopia","tritanopia","achromatopsia","high-contrast"])};
      } catch(error) { fail(error.message); }
    }
    await ref.update({appearance:saved});
    return {saved:true};
  }
  if (req.data?.action === "catalog") {
    const existing = await ref.get();
    if (!existing.exists || !collaborationProfiles(existing.get("profiles")).commercial) fail("Ative o perfil comercial.", "permission-denied");
    const submitted = req.data.catalog || {};
    const headline = text(submitted.headline, 100);
    const description = text(submitted.description, 1200);
    const selected = Array.isArray(submitted.items) ? submitted.items.slice(0, 20) : [];
    const allowed = new Set(["overview", "sales", "inventory", "finance", "cash_sessions", "expenses", "purchases", "communication", "customers", "website", "real-estate", "support", "products", "stock", "suppliers", "team", "reports", "menus", "employee_vouchers", "property_management", "quality", "services", "appointments", "loyalty"]);
    if (!headline || !description || selected.some(item => !allowed.has(item))) fail("Revise o título, a apresentação e os recursos do catálogo.");
    const catalog = { headline, description, items: [...new Set(selected)], published: submitted.published === true, showPhone: submitted.showPhone === true, updatedAt: FieldValue.serverTimestamp() };
    await ref.update({ catalog });
    return { saved: true, catalog: { headline, description, items: catalog.items, published: catalog.published } };
  }
  if (req.data?.action === "lookup") {
    const [existing, developer] = await Promise.all([ref.get(), db.collection("developerContributors").doc(uid).get()]);
    return existing.exists
      ? { enrolled: true, appearance:existing.get("appearance") || null, catalog:existing.get("catalog") ? {headline:existing.get("catalog.headline"), description:existing.get("catalog.description"), items:existing.get("catalog.items") || [], published:existing.get("catalog.published") === true, showPhone:existing.get("catalog.showPhone") === true} : null, code: existing.get("code"), contact: existing.get("contact") || {name:"", phone:""}, profiles:collaborationProfiles(existing.get("profiles"), developer.data()), contribution:existing.get("contribution") || {wantsFinancialContribution:true,model:"orbita_standard",annualBonusEligible:true,standardCommissionsEligible:true,customTermsAllowed:false}, payout: existing.get("payout") ? {pixKeyType:existing.get("payout.pixKeyType"), pixKeyMasked:existing.get("payout.pixKeyMasked"), verificationStatus:existing.get("payout.verificationStatus") || "pending"} : null }
      : { enrolled: false };
  }
  return db.runTransaction(async tx => {
    const existing = await tx.get(ref);
    if (existing.exists) {
      const code = existing.get("code");
      const contact = existing.get("contact") || {name:"", phone:""};
      if (req.data?.contact === undefined) return {code, contact};
      const {name, phone} = req.data.contact || {};
      if (typeof name !== "string" || !name.trim() || name.length > 80 ||
          typeof phone !== "string" || (phone && !/^\+?[0-9]{10,15}$/.test(phone)))
        fail("Informe um nome e um telefone válido com DDD, ou deixe o telefone vazio.");
      const updated = {name:name.trim(), phone};
      const changes = {contact:updated,email:String(req.auth.token.email || "")};
      if (req.data?.profiles !== undefined) {
        const profiles = req.data.profiles || {};
        if (profiles.commercial !== true && profiles.developer !== true) fail("Selecione ao menos um perfil de colaboração.");
        const previous = collaborationProfiles(existing.get("profiles"));
        changes.profiles = {commercial:previous.commercial || profiles.commercial===true,developer:previous.developer || profiles.developer===true};
      }
      if (req.data?.contribution !== undefined && req.data?.profiles === undefined) {
        const wants = req.data.contribution?.wantsFinancialContribution !== false;
        changes.financialContributionOptOut = !wants;
        changes.contribution = {wantsFinancialContribution:wants,model:wants?"orbita_standard":"independent",annualBonusEligible:wants,standardCommissionsEligible:wants,customTermsAllowed:!wants,updatedAt:FieldValue.serverTimestamp()};
        changes.financialContributionUpdatedAt = FieldValue.serverTimestamp();
      }
      tx.update(ref, changes);
      tx.update(db.collection("partnerInvites").doc(code), {contact:updated});
      return {code, contact:updated, profiles:changes.profiles || existing.get("profiles") || {commercial:true,developer:false}, contribution:changes.contribution || existing.get("contribution") || {wantsFinancialContribution:true,model:"orbita_standard",annualBonusEligible:true,standardCommissionsEligible:true,customTermsAllowed:false}};
    }
    const invite = db.collection("partnerInvites").doc();
    const submitted = req.data?.contact || {};
    const name = text(submitted.name, 80);
    // O Google não fornece telefone em todos os cadastros; ele será solicitado na conclusão do perfil.
    const phone = text(submitted.phone, 20, false);
    if (phone && !/^\+?[0-9]{10,15}$/.test(phone)) fail("Informe um telefone válido com DDD.");
    const contact = {name, phone};
    const profiles = req.data?.profiles || {commercial:true,developer:false};
    if (profiles.commercial !== true && profiles.developer !== true) fail("Selecione ao menos um perfil de colaboração.");
    const wants = req.data?.contribution?.wantsFinancialContribution !== false;
    const contribution = {wantsFinancialContribution:wants,model:wants?"orbita_standard":"independent",annualBonusEligible:wants,standardCommissionsEligible:wants,customTermsAllowed:!wants,updatedAt:FieldValue.serverTimestamp()};
    tx.create(ref, {code: invite.id, contact, email:String(req.auth.token.email || ""), profiles:{commercial:profiles.commercial===true,developer:profiles.developer===true}, contribution, financialContributionOptOut:!wants, financialContributionUpdatedAt:FieldValue.serverTimestamp(), createdAt: FieldValue.serverTimestamp()});
    tx.create(invite, {uid, contact});
    return {code: invite.id, contact, profiles:{commercial:profiles.commercial===true,developer:profiles.developer===true}, contribution};
  });
});

export const referralPreview = onCall(async req => {
  const code = req.data?.code;
  if (typeof code !== "string" || !/^[a-zA-Z0-9]{20}$/.test(code)) fail("Código de indicação incompleto.");
  const invite = await db.collection("partnerInvites").doc(code).get();
  if (!invite.exists) fail("Convite não encontrado. Peça o link completo ao parceiro.", "not-found");
  if (["inactive_unpaid", "canceled_by_customer"].includes(invite.get("status"))) fail("Este link de parceiro está desativado e não pode gerar novas indicações.", "failed-precondition");
  const referringPartner = await db.collection("partners").doc(invite.get("uid")).get();
  if (!referringPartner.exists || !collaborationProfiles(referringPartner.get("profiles")).commercial) fail("Indicação comercial indisponível.", "not-found");
  return {name: invite.get("contact")?.name || "",
    own: !!req.auth && invite.get("uid") === req.auth.uid};
});

/** Comando de aplicação: valida escopo, permissão e efetiva todas as escritas atomicamente. */
async function handleCommand(req, meter) {
  const meteredGet = async (tx, ref) => {
    const snap = await tx.get(ref);
    meter.firestoreReads += snap.docs ? Math.max(1, snap.size) : 1;
    return snap;
  };
  const uid = uidOf(req);
  let { action, payload: p = {} } = req.data || {};
  const sponsorPromotion = p.promoteOnOrbita === true
    ? await sponsorPromotionForUid(uid, req.auth?.token?.email_verified === true ? req.auth.token.email : "")
    : null;
  if (p.promoteOnOrbita === true && !sponsorPromotion?.active)
    fail("Para divulgar uma empresa na Órbita, mantenha um patrocínio ativo.", "failed-precondition");
  if (req.auth?.token?.orbitaEmployee === true && ["onboard", "createEstablishment"].includes(action))
    fail("Acesso restrito à loja.", "permission-denied");
  if (action === "onboard") {
    const name = text(p.name);
    const sectors = selectedCatalogValues(p.sectors, ACTIVE_INDUSTRIES, ["distributor"]);
    if (!sectors.length) fail("Selecione pelo menos um segmento disponível.");
    if (sectors.includes("public_transport")) fail("Solicite acesso ao transporte coletivo para aprovação da Órbita.", "permission-denied");
    const enabledModules = compatibleModules(p.modules, sectors, modulesForSectors(sectors), p.moduleSelectionVersion);
    if (!enabledModules.length) fail("Mantenha pelo menos um módulo ativo.");
    const suggestions = p.siteSuggestions && typeof p.siteSuggestions === "object" ? p.siteSuggestions : {};
    const publicSite = validateStorefront({
      enabled: false,
      headline: text(suggestions.headline || `${name}: qualidade e atendimento para você.`, 140),
      description: text(suggestions.description || `Conheça a ${name} e fale com nossa equipe.`, 1600),
      message: text(suggestions.message || `Olá! Encontrei a ${name} pelo site e gostaria de saber mais.`, 500),
      socials: [], posts: [],
    });
    const tenant = db.collection("tenants").doc();
    await db.runTransaction(async (tx) => {
      const profile = db.doc(`users/${uid}`),
        snapshot = await meteredGet(tx, profile);
      const count = snapshot.data()?.ownedCount || 0;
      const limitsSnapshot = await meteredGet(tx, db.doc("platformSettings/accountLimits"));
      const maxEstablishments = Number.isSafeInteger(limitsSnapshot.get("maxEstablishments"))
        ? Math.min(10000, Math.max(1, limitsSnapshot.get("maxEstablishments")))
        : 1000;
      if (count >= maxEstablishments)
        fail("O limite de estabelecimentos configurado para esta conta foi atingido. Fale com a administração para ampliar sua capacidade.", "resource-exhausted");
      if (p.referral && count === 0) {
        if (!/^[a-zA-Z0-9]{20}$/.test(p.referral)) fail("Indicação inválida.");
        const invite = await meteredGet(tx, db.collection("partnerInvites").doc(p.referral));
        if (!invite.exists) fail("Convite não encontrado. Peça o link completo ao parceiro.");
        const referringPartner = await meteredGet(tx, db.collection("partners").doc(invite.get("uid")));
        if (!referringPartner.exists || !collaborationProfiles(referringPartner.get("profiles")).commercial) fail("Indicação comercial indisponível.");
        if (invite.get("uid") === uid) fail("Este link é seu. Saia e entre com a conta da loja indicada.");
        tx.create(db.collection("partnerReferrals").doc(tenant.id), {
          partnerUid: invite.get("uid"), tenantId: tenant.id, status: "pending",
          createdAt: FieldValue.serverTimestamp(),
        });
        meter.firestoreWrites++;
      }
      tx.set(profile, { ownedCount: count + 1, ownedRevision: FieldValue.increment(1) }, { merge: true });
      tx.create(tenant, {
        name,
        plan: "free",
        ownerUid: uid,
        sector: sectors[0] === "distributor" ? "distributor" : sectors[0] === "snack_bar" ? "snack" : "other",
        sectors,
        enabledModules,
        moduleSelectionVersion: 2,
        publicSite,
        onboardingComplete: true,
        currency: "BRL",
        locale: "pt-BR",
        salePolicy: "automatic",
        allowNegativeStock: false,
        location: "",
        website: "",
        sponsorPromotionEnabled: p.promoteOnOrbita === true,
        ...(p.promoteOnOrbita === true ? { sponsorPromotionUntil: Timestamp.fromMillis(sponsorPromotion.until) } : {}),
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.create(tenant.collection("members").doc(uid), {
        uid,
        role: "owner",
        permissions: PERMISSIONS,
        active: true,
        name: req.auth.token.name || "Administrador",
      });
      tx.create(db.doc(`users/${uid}/tenants/${tenant.id}`), { name });
      tx.create(tenant.collection("metrics").doc("usage"), {
        commands: 1,
        writes: 4,
      });
    });
    meter.authorized = true;
    meter.tenantId = tenant.id;
    meter.uid = uid;
    meter.firestoreWrites += 5;
    return tenant.id;
  }
  if (action === "createEstablishment") {
    const name = text(p.name);
    const sectors = selectedCatalogValues(p.sectors, ACTIVE_INDUSTRIES, ["distributor"]);
    if (!sectors.length) fail("Selecione pelo menos um segmento disponível.");
    if (sectors.includes("public_transport")) fail("Solicite acesso ao transporte coletivo para aprovação da Órbita.", "permission-denied");
    const enabledModules = compatibleModules(p.modules, sectors, modulesForSectors(sectors), p.moduleSelectionVersion);
    if (!enabledModules.length) fail("Mantenha pelo menos um módulo ativo.");
    const transportProfile = sectors.includes("public_transport") ? normalizeTransportProfile(p.transportProfile, name) : null;
    if (transportProfile && !enabledModules.includes("transport")) fail("Ative o módulo de transporte coletivo.");
    const suggestions = p.siteSuggestions && typeof p.siteSuggestions === "object" ? p.siteSuggestions : {};
    const publicSite = validateStorefront({
      enabled: false,
      headline: text(suggestions.headline || `${name}: qualidade e atendimento para você.`, 140),
      description: text(suggestions.description || `Conheça a ${name} e fale com nossa equipe.`, 1600),
      message: text(suggestions.message || `Olá! Encontrei a ${name} pelo site e gostaria de saber mais.`, 500),
      socials: [], posts: [],
    });
    const profile = db.doc(`users/${uid}`);
    const tenantRef = db.collection("tenants").doc();
    await db.runTransaction(async (tx) => {
      const [profileSnap, refs] = await Promise.all([
        tx.get(profile),
        tx.get(db.collection(`users/${uid}/tenants`).limit(10000)),
      ]);
      const ownedSnaps = await Promise.all(
        refs.docs.map((ref) => tx.get(db.doc(`tenants/${ref.id}`))),
      );
      const owned = ownedSnaps
        .filter((snap) => snap.exists && snap.get("ownerUid") === uid)
        .map((snap) => ({ id: snap.id, data: snap.data() }));
      const count = Math.max(profileSnap.get("ownedCount") || 0, owned.length);
      const limitsSnapshot = await tx.get(db.doc("platformSettings/accountLimits"));
      const maxEstablishments = Number.isSafeInteger(limitsSnapshot.get("maxEstablishments")) ? Math.min(10000, Math.max(1, limitsSnapshot.get("maxEstablishments"))) : 1000;
      if (count >= maxEstablishments) fail("O limite configurado de estabelecimentos foi atingido.", "resource-exhausted");
      if (owned.some((row) => !row.data.archived &&
          String(row.data.name || "").trim().toLowerCase() === name.toLowerCase()))
        fail("Você já possui uma empresa com esse nome. Use um nome que identifique a unidade.");
      let parent = null;
      if (p.parentTenantId) {
        const parentId = identifier(p.parentTenantId);
        parent = owned.find((row) => row.id === parentId)?.data || null;
        if (!parent || parent.archived || parent.parentTenantId)
          fail("Empresa matriz não encontrada ou sem permissão para criar filial.", "permission-denied");
      }
      const companyId = parent
        ? (parent.companyId || p.parentTenantId)
        : tenantRef.id;
      tx.set(profile, { ownedCount: count + 1, ownedRevision: FieldValue.increment(1) }, { merge: true });
      tx.create(tenantRef, {
        name,
        plan: "free",
        ownerUid: uid,
        companyId,
        parentTenantId: parent ? p.parentTenantId : null,
        sector: sectors[0] === "distributor" ? "distributor" : sectors[0] === "snack_bar" ? "snack" : "other",
        sectors,
        enabledModules,
        moduleSelectionVersion: 2,
        publicSite,
        onboardingComplete: true,
        currency: "BRL",
        locale: "pt-BR",
        salePolicy: "automatic",
        allowNegativeStock: false,
        location: transportProfile ? [transportProfile.city, transportProfile.state, transportProfile.country].filter(Boolean).join(", ") : "",
        website: "",
        ...(transportProfile ? { transportProfile } : {}),
        sponsorPromotionEnabled: p.promoteOnOrbita === true,
        ...(p.promoteOnOrbita === true ? { sponsorPromotionUntil: Timestamp.fromMillis(sponsorPromotion.until) } : {}),
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.create(tenantRef.collection("members").doc(uid), {
        uid,
        role: "owner",
        permissions: PERMISSIONS,
        active: true,
        name: req.auth.token.name || "Administrador",
      });
      tx.create(db.doc(`users/${uid}/tenants/${tenantRef.id}`), { name });
      tx.create(tenantRef.collection("metrics").doc("usage"), {
        commands: 1,
        writes: 4,
      });
    });
    return tenantRef.id;
  }
  if (action === "archiveEstablishment") {
    const targetId = identifier(p.id);
    const targetRef = db.doc(`tenants/${targetId}`);
    await db.runTransaction(async (tx) => {
      const [targetSnap, refs] = await Promise.all([
        tx.get(targetRef),
        tx.get(db.collection(`users/${uid}/tenants`).limit(10000)),
      ]);
      const ownedSnaps = await Promise.all(
        refs.docs.map((ref) => tx.get(db.doc(`tenants/${ref.id}`))),
      );
      const owned = ownedSnaps.filter(
        (snap) => snap.exists && snap.get("ownerUid") === uid,
      );
      const target = targetSnap.data();
      if (!targetSnap.exists || target?.ownerUid !== uid ||
          !owned.some((snap) => snap.id === targetId))
        fail("Apenas o proprietário pode gerenciar esta empresa.", "permission-denied");
      const currentlyArchived = target.archived === true;
      if (currentlyArchived === !p.reactivate) return;
      const activeCount = owned.filter((snap) => snap.get("archived") !== true).length;
      const activeChildren = owned.filter((snap) =>
        snap.get("parentTenantId") === targetId && snap.get("archived") !== true
      ).length;
      try {
        assertEstablishmentArchiveAllowed({
          confirmName: p.confirmName,
          targetName: target.name,
          reactivate: p.reactivate,
          activeOwnedCount: activeCount,
          activeChildCount: activeChildren,
          parentArchived: target.parentTenantId
            ? owned.find((snap) => snap.id === target.parentTenantId)?.get("archived") === true
            : false,
        });
      } catch (error) {
        fail(error.message, "failed-precondition");
      }
      tx.update(targetRef, {
        archived: !p.reactivate,
        archivedAt: p.reactivate ? FieldValue.delete() : FieldValue.serverTimestamp(),
      });
      tx.create(targetRef.collection("audit").doc(), {
        action: p.reactivate ? "establishment.reactivate" : "establishment.archive",
        actorUid: uid,
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.doc(`users/${uid}`), { ownedRevision: FieldValue.increment(1) }, { merge: true });
      // Mantém o índice users/{uid}/tenants para permitir reativação futura.
    });
    return true;
  }
  const tid = identifier(req.data.tenantId),
    tenant = db.doc(`tenants/${tid}`);
  if (action === "importCompany") {
    // importCompany valida no servidor: operador global ou proprietário do próprio tenant.
    return importCompany(db, req, meter);
  }
  // E-mail resolve identidade pelo Admin SDK; não cria senha nem expõe credenciais.
  let employeeUid;
  let employeeCreated = false;
  let createdSupplierId = "";
  if (action === "employee") {
    const [access, tenantSettings] = await Promise.all([
      tenant.collection("members").doc(uid).get(),
      tenant.get(),
    ]);
    if (!allowed(access.data(), "employees.manage"))
      fail("Sem permissão.", "permission-denied");
    const currentSettings = tenantSettings.data();
    if (!currentSettings) fail("Empresa não encontrada.", "not-found");
    const sectors = tenantSectors(currentSettings);
    const activeModules = effectiveModulesForSettings(currentSettings);
    if (!teamModuleEnabled(activeModules, sectors))
      fail("O módulo de equipe não está habilitado para esta empresa.", "failed-precondition");
    const allowedPermissions = permissionsForSectors(sectors, activeModules);
    if (!Array.isArray(p.permissions) || p.permissions.some(permission => !PERMISSIONS.includes(permission) || !allowedPermissions.has(permission)))
      fail("A permissão selecionada não pertence aos módulos habilitados para esta empresa.");
    const email = text(p.email, 254).toLowerCase();
    try {
      employeeUid = (await getAuth().getUserByEmail(email)).uid;
    } catch (error) {
      if (error.code !== "auth/user-not-found") {
        throw new HttpsError("unavailable", "Não foi possível preparar o acesso do funcionário.");
      }
      const created = await getAuth().createUser({
        email,
        password: randomBytes(32).toString("base64url"),
        displayName: text(p.name),
        emailVerified: false,
        disabled: false,
      });
      employeeUid = created.uid;
      employeeCreated = true;
    }
  }
  const requestedAction = action, requestedPayload = p;
  return db.runTransaction(async (tx) => {
    // Cada tentativa da transação deve começar com o comando original.
    let action = requestedAction, p = { ...requestedPayload };
    const [ts, ms] = await Promise.all([
      meteredGet(tx, tenant),
      meteredGet(tx, tenant.collection("members").doc(uid)),
    ]);
    const settings = ts.data(),
      member = ms.data();
    if (!settings || settings.archived || !member || member.active !== true)
      fail("Sem acesso ao estabelecimento.", "permission-denied");
    const billingState = settings.billing || settings.subscription || {};
    const lifecycleState = billingLifecycleStatus(billingState, Date.now());
    const accessEnd = billingState.accessUntil?.toDate ? billingState.accessUntil.toDate() : billingState.accessUntil ? new Date(billingState.accessUntil) : null;
    if (lifecycleState.status === "canceled" || (lifecycleState.status === "canceled_by_customer" && (!accessEnd || Date.now() > accessEnd.getTime())))
      fail("A assinatura está sem acesso. Consulte a situação financeira ou fale com a administração.", "permission-denied");
    if (settings.legacyMigration?.status === "running")
      fail("Migração em andamento. Retome o mesmo JSON em Backup e restauração antes de alterar dados.", "failed-precondition");
    const commandId = req.data?.commandId;
    let commandReceipt = null;
    let commandHash = "";
    let productRecovery = null;
    if (commandId !== undefined) {
      if (req.data?.actorUid !== uid)
        fail("A sessão mudou. Entre novamente para sincronizar esta operação.", "permission-denied");
      if (!validCommandId(commandId) || !OFFLINE_COMMANDS.has(action))
        fail("Identificador de operação inválido.", "invalid-argument");
      commandReceipt = tenant.collection("commandReceipts").doc(commandId);
      commandHash = createHash("sha256").update(JSON.stringify({ uid, action, payload: p, baseRevision: req.data?.baseRevision })).digest("hex");
      const receipt = await meteredGet(tx, commandReceipt);
      if (receipt.exists) {
        if (receipt.get("hash") !== commandHash)
          fail("Identificador de operação já utilizado.", "already-exists");
        return receipt.get("result");
      }
      if (((action === "property" || (action === "product" && p.baseProduct === undefined && !p.recoveryPreviousCommandId)) && p.id || ["settings","stockPolicy","websiteSettings","barbershopSettings"].includes(action)) && Number.isSafeInteger(req.data?.baseRevision) &&
          req.data.baseRevision !== (Number(settings.workspaceRevision) || 0))
        fail("A empresa mudou desde a edição. Atualize os dados e revise o cadastro antes de reenviar.", "failed-precondition");
    }
    meter.authorized = true;
    meter.tenantId = tid;
    meter.uid = uid;
    let writes = 0;
    /** Conta escritas de negócio; o documento de métricas fica fora do próprio contador. */
    const set = (ref, data, merge = false) => {
      if (merge) tx.set(ref, data, { merge: true });
      else tx.set(ref, data);
      writes++;
    };
    /** Documento de coleção dentro do estabelecimento já validado. */
    const ref = (col, id) =>
      id ? tenant.collection(col).doc(id) : tenant.collection(col).doc();
    const need = (permission) => {
      if (!allowed(member, permission))
        fail("Sem permissão para esta operação.", "permission-denied");
    };
    const stamp = () => FieldValue.serverTimestamp();
    const now = new Date().toISOString();
    const sectors = tenantSectors(settings);
    const enabledModules = new Set(effectiveModulesForSettings(settings));
    const actionModules = {
      product: "products", productImage: "products", productIcons: "products", productCategories: "products",
      sale: "sales", saleEdit: "sales", saleCancel: "sales", approve: "sales",
      cashPolicy: "cash_sessions", movement: "stock", inventoryCount: "stock", stockReceipt: "purchases", stockPolicy: "stock",
      menuSave: "menus", menuDelete: "menus",
      property: "property_management", propertyAttachment: "property_management", propertyScene: "property_management", propertyTour: "property_management", propertyRoom: "property_management",
      employee: "team",
      employeeVoucher: "employee_vouchers", employeeVoucherPayment: "employee_vouchers",
      customer: "customers", customerSaleAccess: "customers", customerInteraction: "customers", customerStage: "customers", supplier: "suppliers",
      entry: p.kind === "expense" ? "expenses" : "finance",
      financeSupplier: enabledModules.has("expenses") ? "expenses" : "finance", settle: enabledModules.has("finance") ? "finance" : "expenses",
      websiteSettings: "website",
      barbershopSettings: "services", serviceVisit: "services",
      appointmentCreate: "appointments", appointmentCancel: "appointments", loyaltyRedeem: "loyalty",
    };
    if (member.role === "seller" && !["sale", "saleEdit", "saleCancel", "voiceProfile", "tableOpen", "tableAdd", "tablePay", "tableClose", "tableCancel"].includes(action))
      fail("O vendedor só pode operar vendas.", "permission-denied");
    let closingTable = null;
    const tableActions = ["tableOpen", "tableAdd", "tablePay", "tableClose", "tableCancel"];
    let cashSession = null;
    if (["sale", "saleEdit", "saleCancel"].includes(action) || action === "tableClose") {
      cashSession = (await meteredGet(tx, tenant.collection("cashRegister").doc("current"))).data() || null;
      const error = cashSaleError(settings, member, cashSession, now);
      if (error) fail(error, "failed-precondition");
      if (["sale", "tableClose"].includes(action) && cashRequired(settings) && !cashAvailability(cashSession, now).open)
        fail("O caixa está fechado para hoje. Entre em contato com o proprietário.", "failed-precondition");
      if (action === "sale") {
        const checkoutError = cashCheckoutError(settings, cashSession, now, {
          queued:!!req.data?.commandId, policyVersion:p.cashPolicyVersion, sessionId:p.cashSessionId
        });
        if (checkoutError) fail(checkoutError, "failed-precondition");
      }
    }
    if (tableActions.includes(action)) {
      need("sales.create");
      if (!enabledModules.has("sales") || settings.tablesEnabled !== true)
        fail("Mesas e comandas estão desabilitadas.", "failed-precondition");
      if (action === "tableClose") {
        const tableRef = ref("tables", identifier(p.tableId));
        const snapshot = await meteredGet(tx, tableRef);
        const table = snapshot.data();
        if (!table || table.status !== "open" || table.version !== p.version || !table.items?.length)
          fail("Comanda alterada ou indisponível. Atualize a tela.", "failed-precondition");
        const debts = Array.isArray(p.debts) ? p.debts : [];
        const remaining = table.total - (table.payments || []).reduce((sum, row) => sum + row.amount, 0);
        if (debts.length > 1 || (remaining > 0 && (debts.length !== 1 || debts[0].amount !== remaining)) ||
            (remaining === 0 && debts.length))
          fail("Quite a comanda ou informe um único cliente para o saldo.", "failed-precondition");
        closingTable = { ref:tableRef, data:table };
        p = { cashSessionId:cashSession?.sessionId || "", requestId:"table-" + tableRef.id, items:table.items.map(item => ({
          productId:item.productId, quantity:item.quantity, pack:item.pack
        })), payments:table.payments || [], customerId:debts[0]?.customerId || "" };
        action = "sale";
      }
    }
    const requiredModule = actionModules[action];
    if (requiredModule && !enabledModules.has(requiredModule) &&
        !(action === "employee" && teamModuleEnabled(enabledModules, sectors)))
      fail("Este módulo não está habilitado para o segmento desta empresa.", "failed-precondition");
    if (["tableOpen", "tableAdd", "tablePay", "tableCancel"].includes(action)) {
      const tableRef = ref("tables", identifier(action === "tableOpen" ? p.requestId : p.tableId));
      const snapshot = await meteredGet(tx, tableRef);
      if (action === "tableOpen") {
        if (snapshot.exists) return { ok:true, replayed:true };
        const nickname = text(p.nickname, 80);
        if (nickname.length < 2) fail("Informe o nome da comanda.");
        set(tableRef, { nickname, requestId:p.requestId, status:"open", version:1, items:[], payments:[],
          total:0, date:now, createdAt:stamp(), actorUid:uid });
      } else {
        const table = snapshot.data();
        if (!table || table.status !== "open" || table.version !== p.version)
          fail("Comanda alterada ou indisponível. Atualize a tela.", "failed-precondition");
        if (action === "tableCancel") {
          if (table.items.length || table.payments.length) fail("Somente comandas vazias podem ser canceladas.");
          set(tableRef, { status:"cancelled", version:table.version + 1 }, true);
        } else if (action === "tableAdd") {
          const product = (await meteredGet(tx, ref("products", identifier(p.productId)))).data();
          if (!product || product.archived) fail("Produto indisponível.");
          const pack = one(p.pack || "unit", ["unit","package"]);
          const count = integer(p.quantity,1,1000000);
          const amount = quantity({quantity:count, pack}, product);
          const unitPrice = integer(productUnitPrice(product, ""), 0, 1e11);
          const total = integer(amount * unitPrice,1,1e11);
          const item = { id:randomUUID(), productId:p.productId, product:text(product.name,120),
            quantity:count, pack, total, date:now };
          if (table.items.length >= 100) fail("Limite de itens da comanda atingido.");
          set(tableRef, { items:[...table.items,item], total:integer(table.total + total,1,1e11), version:table.version + 1 }, true);
        } else {
          const payments = p.payments;
          if (!Array.isArray(payments) || payments.length !== 1) fail("Informe um pagamento.");
          const method = one(payments[0].method, paymentChoices([],settings).map(x => x.id));
          const amount = integer(payments[0].amount,1,1e11);
          const paid = table.payments.reduce((sum, row) => sum + row.amount, 0);
          if (paid + amount > table.total) fail("Pagamento acima do saldo.");
          set(tableRef, { payments:[...table.payments,{ id:randomUUID(), method, amount,
            payerName:text(p.payerName,120), date:now }], version:table.version + 1 }, true);
        }
      }
    } else if (action === "product") {
      need("products.write");
      const r = ref("products", p.id ? identifier(p.id) : undefined);
      const old = await meteredGet(tx, r);
      const previous = old.data() || {};
      if(p.recoveryPreviousCommandId !== undefined) {
        if(member.role!=="owner"||!commandReceipt||!p.id||p.baseProduct!==undefined||p.openingInventory||
          !validCommandId(p.recoveryPreviousCommandId)||p.recoveryPreviousCommandId===commandId)
          fail("Cadeia de recuperação inválida.", "permission-denied");
        const prior=await meteredGet(tx,tenant.collection("commandReceipts").doc(p.recoveryPreviousCommandId));
        if(recoveryChainConflict(prior.data(),uid,p.id,old.exists?previous:null))
          fail(PRODUCT_CONFLICT_MESSAGE,"failed-precondition");
      } else if(commandReceipt && p.id && old.exists && p.baseProduct===undefined && !Number.isSafeInteger(req.data?.baseRevision)) {
        fail(LEGACY_CONFLICT_MESSAGE,"failed-precondition");
      }
      if (p.baseProduct !== undefined) {
        if ((p.baseProduct !== null && (typeof p.baseProduct !== "string" || p.baseProduct.length > 50000)) || !p.id)
          fail("Base da edição inválida.");
        if (productBaseConflict(p.baseProduct, old.exists, previous))
          fail(PRODUCT_CONFLICT_MESSAGE, "failed-precondition");
      }
      const hasField = (name) => Object.prototype.hasOwnProperty.call(p, name);
      const optionalText = (name, max) => hasField(name)
        ? text(p[name] || "", max, false)
        : (typeof previous[name] === "string" ? previous[name] : "");
      const builtInProductIcons = ["package", "drink", "candy", "cigarette", "cart", "wine", "coffee", "milk", "tag", "box"];
      const iconSettings = Array.isArray(settings.productIcons) ? settings.productIcons : [];
      const deletedProductIconIds = new Set(iconSettings.filter((icon) => icon.deleted).map((icon) => icon.id));
      const activeBuiltInProductIcons = builtInProductIcons.filter((iconId) => !deletedProductIconIds.has(iconId));
      const customProductIconIds = iconSettings.filter((icon) => !icon.deleted).map((icon) => icon.id);
      const requestedProductIcon = hasField("productIcon") ? p.productIcon : previous.productIcon;
      const productIcon = [...activeBuiltInProductIcons, ...customProductIconIds].includes(requestedProductIcon)
        ? requestedProductIcon
        : activeBuiltInProductIcons[0] || "cart";
      const requestedProductColor = hasField("productColor") ? p.productColor : previous.productColor;
      const productColor = typeof requestedProductColor === "string" && /^#[0-9a-f]{6}$/i.test(requestedProductColor) ? requestedProductColor : "#0f766e";
      const imageId = p.imageId ? identifier(p.imageId) : (previous.imageId || "");
      if (imageId && !/^[a-f0-9-]{36}$/i.test(imageId)) fail("Imagem inválida.");
      let openingInventory = null;
      if (p.openingInventory) {
        need("stock.adjust");
        if (!enabledModules.has("stock") || old.exists) fail("Inventário inicial disponível apenas para novos produtos com estoque habilitado.");
        openingInventory = { counted:integer(p.openingInventory.counted, 0, 1e12), reason:text(p.openingInventory.reason, 200) };
      }
      let discountEnabled = old.exists ? productDiscountEnabled(previous) : false;
      if (hasField("discountEnabled")) {
        if (typeof p.discountEnabled !== "boolean") fail("Estado de desconto inválido.");
        if (member.role !== "owner" && p.discountEnabled !== discountEnabled)
          fail("Somente o administrador pode ativar ou desativar descontos.", "permission-denied");
        discountEnabled = p.discountEnabled;
      }
      let paymentPrices = previous.paymentPrices || [];
      if (hasField("paymentPrices") || hasField("price")) {
        try { paymentPrices = validatePaymentPrices(hasField("paymentPrices") ? p.paymentPrices : paymentPrices,
          hasField("price") ? integer(p.price, 0, 1e11) : previous.price || 0); } catch (error) { fail(error.message); }
      }
      const nextProduct = {
        paymentPrices,
        discountEnabled,
        name: text(p.name),
        sku: optionalText("sku", 50),
        category: optionalText("category", 60),
        description: optionalText("description", 1000),
        invoiceName: optionalText("invoiceName", 200),
        namingMode: hasField("namingMode")
          ? (["friendly", "invoice"].includes(p.namingMode) ? p.namingMode : "friendly")
          : (previous.namingMode || "friendly"),
        barcode: optionalText("barcode", 60),
        variant: optionalText("variant", 60),
        productFamily: optionalText("productFamily", 80),
        productIcon,
        productColor,
        unit: hasField("unit") ? text(p.unit, 20) : text(previous.unit || "un", 20),
        packName: hasField("packName") ? text(p.packName, 30) : text(previous.packName || "Fardo", 30),
        packSize: hasField("packSize") ? integer(p.packSize, 1, 100000) : integer(previous.packSize || 1, 1, 100000),
        price: hasField("price") ? integer(p.price, 0, 1e11) : integer(previous.price || 0, 0, 1e11),
        cost: hasField("cost") ? integer(p.cost, 0, 1e11) : integer(previous.cost || 0, 0, 1e11),
        minStock: hasField("minStock") ? integer(p.minStock ?? 0) : integer(previous.minStock || 0),
        stock: openingInventory?.counted ?? previous.stock ?? 0,
        imageId,
        imageSource: imageId ? (p.imageSource !== undefined ? (p.imageSource ? validateProductImageSource(p.imageSource) : "") : (previous.imageSource || "")) : "",
        supplierOffers: previous.supplierOffers || [],
        createdAt: previous.createdAt || stamp(),
        updatedAt: stamp(),
      };
      set(r,nextProduct);
      if(commandReceipt&&p.id)productRecovery={id:r.id,base:productEditSnapshot(nextProduct)};
      if (openingInventory) set(ref("movements"), { productId:r.id, product:p.name, delta:openingInventory.counted,
        stockBefore:0, stockAfter:openingInventory.counted, counted:openingInventory.counted, kind:"opening",
        reason:openingInventory.reason, date:now, actorUid:uid, createdAt:stamp() });
    } else if (action === "productIcons") {
      need("products.write");
      if (member.role !== "owner") fail("Apenas o administrador da empresa pode gerenciar ícones.", "permission-denied");
      if (!Array.isArray(p.icons) || p.icons.length > 30) fail("Lista de ícones inválida.");
      const builtInProductIcons = ["drink", "candy", "cigarette", "package", "cart", "wine", "coffee", "milk", "tag", "box"];
      const allowedGlyphs = builtInProductIcons;
      const icons = p.icons.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) fail("Ícone inválido.");
        const id = text(item.id, 48);
        const label = text(item.label, 40);
        const isBuiltIn = builtInProductIcons.includes(id);
        if (!isBuiltIn && !/^custom-[a-z0-9-]{1,40}$/.test(id)) fail("Identificador de ícone inválido.");
        if (item.deleted !== undefined && typeof item.deleted !== "boolean") fail("Estado de ícone inválido.");
        const deleted = item.deleted === true;
        if (deleted && !isBuiltIn) fail("Somente ícones padrão podem ser marcados como removidos.");
        const glyph = item.glyph ? one(item.glyph, allowedGlyphs) : "";
        let svg = "";
        if (item.svg !== undefined && item.svg !== "") {
          try { svg = validateProductIconSvg(item.svg); } catch (error) { fail(error.message); }
        }
        if (!deleted && !glyph && !svg) fail("O ícone precisa ter um símbolo padrão ou um SVG válido.");
        return {
          id,
          label,
          ...(glyph ? { glyph } : {}),
          ...(svg ? { svg } : {}),
          ...(deleted ? { deleted: true } : {}),
        };
      });
      if (new Set(icons.map((item) => item.id)).size !== icons.length) fail("Existem ícones repetidos.");
      set(tenant, { productIcons: icons }, true);
    } else if (action === "productCategories") {
      need("products.write");
      if (!Array.isArray(p.categories) || p.categories.length > 100) fail("Lista de categorias inválida.");
      const builtInProductIcons = ["drink", "candy", "cigarette", "package", "cart", "wine", "coffee", "milk", "tag", "box"];
      const savedIcons = Array.isArray(settings.productIcons) ? settings.productIcons : [];
      const categories = p.categories.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) fail("Categoria inválida.");
        const name = text(item.name, 60).trim();
        const description = text(item.description || "", 140).trim();
        const iconId = item.iconId ? text(item.iconId, 48) : "";
        if (!name) fail("Informe um nome para cada categoria.");
        const iconExists = builtInProductIcons.includes(iconId) || savedIcons.some((icon) => icon.id === iconId && !icon.deleted);
        if (iconId && !iconExists) fail("Uma categoria usa um ícone indisponível.");
        if (item.isDefault !== undefined && typeof item.isDefault !== "boolean") fail("Estado de categoria inválido.");
        return { name, description, iconId, isDefault: item.isDefault === true };
      });
      const normalizeCategory = (value) => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLocaleLowerCase("pt-BR");
      const categoryKeys = categories.map((item) => normalizeCategory(item.name));
      if (new Set(categoryKeys).size !== categoryKeys.length) fail("Existem categorias repetidas.");
      set(tenant, { productCategories: categories, productCategoryIcons: FieldValue.delete() }, true);
    } else if (action === "productImage") {
      need("products.write");
      const productRef = ref("products", identifier(p.id));
      const productSnap = await meteredGet(tx, productRef);
      if (!productSnap.exists) fail("Produto não encontrado.");
      const imageId = p.imageId ? identifier(p.imageId) : "";
      if (imageId && !/^[a-f0-9-]{36}$/i.test(imageId)) fail("Imagem inválida.");
      set(productRef, { imageId, imageSource: imageId ? (productSnap.get("imageSource") || "") : "", updatedAt: stamp() }, true);
    } else if (action === "menuDelete") {
      need("website.manage");
      const menuRef = ref("menus", identifier(p.id));
      const previous = await meteredGet(tx, menuRef);
      if (!previous.exists) fail("Cardápio não encontrado.", "not-found");
      if (previous.get("name") !== text(p.confirmName,120) ||
          previous.get("version") !== integer(p.expectedVersion,0,1e9))
        fail("O cardápio foi alterado. Atualize a tela antes de excluir.", "aborted");
      tx.delete(menuRef);
      writes++;
    } else if (action === "menuSave") {
      need("website.manage");
      const productsSnap = await meteredGet(tx, tenant.collection("products").limit(500));
      const products = productsSnap.docs.map(d => ({...d.data(),id:d.id}));
      let menu;
      try { menu = validateMenu(p, products); } catch (error) { fail(error.message); }
      const menuRef = ref("menus", identifier(menu.id));
      const previous = await meteredGet(tx, menuRef);
      const version = previous.get("version") || 0;
      if (version !== integer(p.expectedVersion,0,1e9)) fail("Este cardápio foi alterado em outra sessão. Atualize a tela antes de salvar.", "aborted");
      set(menuRef, {...menu, version:version+1, createdAt:previous.get("createdAt") || stamp(), updatedAt:stamp()});
    } else if (action === "stockReceipt") {
      need("stock.adjust");
      need("finance.manage");
      const noInvoice = p.noInvoice === true;
      if (noInvoice && settings.allowUninvoicedPurchases === false)
        fail("A empresa desativou o lançamento de compras sem nota.", "failed-precondition");
      const supplierId = noInvoice ? "" : identifier(p.supplierId);
      const number = noInvoice ? "" : text(p.number, 80);
      const date = text(p.date, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + "T12:00:00Z").toISOString().slice(0, 10) !== date)
        fail("Data da compra inválida.");
      if (!noInvoice && (!supplierId || !number)) fail("Informe fornecedor e número da nota.");
      const supplierSnap = supplierId ? await meteredGet(tx, ref("suppliers", supplierId)) : null;
      if (supplierId && (!supplierSnap?.exists || supplierSnap.get("archived") === true))
        fail("Fornecedor não encontrado.");
      const requestId = identifier(p.requestId);
      const receiptRef = ref("receipts", requestId);
      const previousReceipt = await meteredGet(tx, receiptRef);
      if (previousReceipt.exists) return { ok: true, replayed: true };
      if (!noInvoice) {
        const previousInvoices = await meteredGet(tx, tenant.collection("receipts").where("supplierId", "==", supplierId).limit(500));
        if (previousInvoices.docs.some((doc) => doc.get("number") === number))
          fail("Nota desse fornecedor já registrada.", "already-exists");
      }
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 100)
        fail("Inclua de 1 a 100 produtos na compra.");
      const due = p.paid === true ? date : text(p.due || date, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || new Date(due + "T12:00:00Z").toISOString().slice(0, 10) !== due)
        fail("Data de vencimento inválida.");
      let receiptTotal = 0;
      const receiptLines = [];
      const productSnapshots = new Map();
      const stockUpdates = new Map();
      for (const line of p.lines) {
        const productId = identifier(line.productId);
        let product = productSnapshots.get(productId);
        if (!product) {
          const productSnap = await meteredGet(tx, ref("products", productId));
          if (!productSnap.exists || productSnap.get("archived") === true)
            fail("Produto não encontrado.");
          product = { ...productSnap.data(), id: productId };
          productSnapshots.set(productId, product);
        }
        const quantity = integer(line.quantity, 1, 100000);
        const factor = integer(line.factor, 1, 100000);
        const units = integer(line.units, 1, 1e9);
        const amount = integer(line.amount, 0, 1e11);
        const cost = integer(line.cost, 0, 1e11);
        const baseCost = integer(line.baseCost, 0, 1e11);
        if (units !== quantity * factor || amount !== cost * quantity)
          fail("Os valores do item da compra não conferem.");
        receiptTotal += amount;
        const previousUpdate = stockUpdates.get(productId);
        const nextStock = (previousUpdate?.stock ?? product.stock) + units;
        const totalCost = (previousUpdate?.totalCost || 0) + amount;
        if (!Number.isSafeInteger(nextStock) || !Number.isSafeInteger(totalCost)) fail("Estoque ou custo excede o limite.");
        stockUpdates.set(productId, { product, stock: nextStock, totalCost });
        receiptLines.push({
          productId, product: product.name, invoiceName: text(line.invoiceName || product.name, 200),
          quantity, factor, units, cost, amount, baseCost,
        });
      }
      if (!Number.isSafeInteger(receiptTotal) || receiptTotal <= 0 || receiptTotal > 1e11)
        fail("Total da compra inválido.");
      for (const [productId, update] of stockUpdates) {
        const oldValue = update.product.stock * (update.product.cost || 0);
        const cost = update.stock > 0 ? Math.round((oldValue + update.totalCost) / update.stock) : 0;
        set(ref("products", productId), { stock: update.stock, cost, updatedAt: stamp() }, true);
      }
      for (const line of receiptLines) {
        set(ref("movements"), {
          productId: line.productId, product: line.product, delta: line.units,
          reason: noInvoice ? "Compra sem nota" : "Nota " + number + " • " + supplierSnap.get("name"),
          receiptId: requestId, date: date + "T12:00:00", actorUid: uid, createdAt: stamp(),
        });
      }
      const supplierName = supplierSnap?.get("name") || "Compra sem nota";
      set(receiptRef, {
        supplierId, supplier: supplierName, number, noInvoice, date, due,
        paid: p.paid === true, total: receiptTotal, lines: receiptLines,
        requestId, createdAt: stamp(), actorUid: uid,
      });
      set(ref("entries", requestId + "-expense"), {
        description: noInvoice ? "Compra sem nota • " + receiptLines.map((item) => item.product).join(", ") : "Compra • Nota " + number + " • " + supplierName,
        kind: "expense", category: "variable", status: p.paid === true ? "paid" : "planned",
        amount: receiptTotal, due, receiptId: requestId, createdAt: stamp(),
      });
    } else if (action === "inventoryCount") {
      need("stock.adjust");
      const productId = identifier(p.productId), requestId = identifier(p.requestId);
      const movementRef = ref("movements", requestId);
      if ((await meteredGet(tx, movementRef)).exists) return { ok:true, replayed:true };
      const productRef = ref("products", productId);
      const snapshot = await meteredGet(tx, productRef);
      if (!snapshot.exists || snapshot.get("archived") === true) fail("Produto não encontrado.");
      const product = snapshot.data();
      const counted = integer(p.counted, 0, 1e12);
      const expected = integer(p.expectedStock, -1e12, 1e12);
      if (product.stock !== expected) fail("O estoque mudou. Atualize a contagem antes de confirmar.", "aborted");
      if (!["opening", "count"].includes(p.kind)) fail("Tipo de inventário inválido.");
      if (p.kind === "opening" && expected !== 0) fail("O estoque inicial exige saldo zero.");
      const reason = text(p.reason, 200);
      const delta = counted - expected;
      set(productRef, { stock:counted, updatedAt:stamp() }, true);
      set(movementRef, { productId, product:product.name, delta, stockBefore:expected,
        stockAfter:counted, counted, kind:p.kind, reason, date:now, actorUid:uid, createdAt:stamp() });
    } else if (action === "movement") {
      need("stock.adjust");
      const r = ref("products", identifier(p.productId)),
        snap = await meteredGet(tx, r);
      if (!snap.exists) fail("Produto não encontrado.");
      const product = snap.data(),
        delta = quantity(p, product);
      set(r, { stock: integer(product.stock + delta) }, true);
      set(ref("movements"), {
        productId: r.id,
        product: product.name,
        delta,
        reason: text(p.reason, 200),
        date: now,
        actorUid: uid,
        createdAt: stamp(),
      });
    } else if (action === "sale") {
      need("sales.create");
      const saleRef = ref("sales", identifier(p.requestId));
      const existing = await meteredGet(tx, saleRef);
      if (existing.exists) return { id: saleRef.id, replayed: true };
      if (p.priceMethod && !paymentChoices([], settings).some(row => row.id === p.priceMethod) &&
          (Array.isArray(settings.paymentMethods) || !/^custom-[a-z0-9-]{1,60}$/.test(p.priceMethod)))
        fail("Forma de pagamento desativada ou tabela de preço inválida.");
      const rawItems = p.items;
      if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > 100)
        fail("Adicione ao menos um produto ou serviço à venda.");
      const merged = new Map();
      for (const line of rawItems) {
        const hasProduct = typeof line.productId === "string" && !!line.productId;
        const hasService = typeof line.serviceId === "string" && !!line.serviceId;
        if (hasProduct === hasService) fail("Cada item precisa ser um produto ou um serviço.");
        if (hasService) {
          if (!enabledModules.has("services")) fail("O módulo de Serviços está desativado.", "failed-precondition");
          const serviceId = identifier(line.serviceId);
          const catalog = Array.isArray(settings.barbershop?.services) ? settings.barbershop.services : [];
          const service = catalog.find((item) => item.id === serviceId && item.active !== false);
          if (!service) fail("Serviço não encontrado ou inativo no catálogo.");
          const quantityValue = integer(line.quantity, 1, 1000000);
          const unitPrice = integer(service.priceCents, 1, 1e11);
          const key = "service:" + serviceId;
          const previous = merged.get(key);
          merged.set(key, {
            serviceId,
            addedAt:previous?.addedAt || draftTime(line.addedAt, now), editedAt:draftTime(line.editedAt, now),
            product: text(service.name, 120),
            category: text(service.category || "Geral", 60, false),
            quantity: quantityValue + (previous?.quantity || 0),
            unitPrice,
            type: "service",
          });
        } else {
          if (!enabledModules.has("products")) fail("O módulo de Produtos está desativado.", "failed-precondition");
          const productId = identifier(line.productId);
          const pack = one(line.pack || "unit", ["unit", "package"]);
          const quantityValue = integer(line.quantity, 1, 1000000);
          const key = "product:" + productId;
          const previous = merged.get(key);
          if (previous && previous.pack !== pack) fail("Use a mesma unidade de venda para cada produto.");
          merged.set(key, {
            productId,
            addedAt:previous?.addedAt || draftTime(line.addedAt, now), editedAt:draftTime(line.editedAt, now),
            quantity: quantityValue + (previous?.quantity || 0),
            pack,
            type: "product",
          });
        }
      }
      const productIds = [...new Set([...merged.values()].filter((item) => item.productId).map((item) => item.productId))];
      const productSnapshots = await Promise.all(productIds.map((id) => meteredGet(tx, ref("products", id))));
      const productById = new Map(productIds.map((id, index) => [id, productSnapshots[index]]));
      const items = [...merged.values()].map((item) => {
        if (item.type === "service") {
          const total = integer(item.quantity * item.unitPrice, 1, 1e11);
          return { ...item, total };
        }
        const snapshot = productById.get(item.productId);
        if (!snapshot?.exists || snapshot.get("archived") === true) fail("Produto não encontrado ou arquivado.");
        const product = snapshot.data();
        const amount = quantity({ quantity: item.quantity, pack: item.pack }, product);
        const unitPrice = integer(productUnitPrice(product, p.priceMethod || ""), 0, 1e11);
        const total = integer(amount * unitPrice, 1, 1e11);
        return {
          productId: item.productId,
          addedAt:item.addedAt, editedAt:item.editedAt,
          product: text(product.name, 120),
          quantity: amount,
          unitPrice,
          total,
          pack: item.pack,
          packSize: integer(product.packSize, 1, 100000),
          type: "product",
        };
      });
      const total = integer(items.reduce((sum, item) => sum + item.total, 0), 1, 1e11);
      if (closingTable && total !== closingTable.data.total) fail("Os preços mudaram. Revise a comanda antes de fechar.", "failed-precondition");
      for (const item of items.filter((row) => row.productId)) {
        const product = productById.get(item.productId).data();
        if (!canSellWithStock(product.stock, item.quantity, settings.allowNegativeStock))
          fail("Estoque insuficiente. O proprietário configurou o bloqueio de vendas sem saldo.", "failed-precondition");
      }
      const payments = p.payments === undefined
        ? (p.payment === "credit" ? [] : [{ method: p.payment || "cash", amount: total }])
        : (() => {
            if (!Array.isArray(p.payments) || p.payments.length > 30) fail("Pagamentos inválidos.");
            const choices = paymentChoices([...productById.values()].map(snap => snap.data()), settings);
            return p.payments.map((payment) => {
              const custom = !Array.isArray(settings.paymentMethods) && typeof payment.label === "string" && payment.label.length <= 60 &&
                payment.method?.startsWith("custom-") && customPaymentId(payment.label) === payment.method;
              const method = custom ? payment.method : one(payment.method, choices.map(choice => choice.id));
              const amount = integer(payment.amount, 1, 1e11);
              let tender = {};
              if (payment.tendered !== undefined || payment.change !== undefined) {
                if (method !== "cash") fail("Troco é permitido apenas em dinheiro.");
                const tendered = integer(payment.tendered ?? amount, amount, 1e11);
                const change = tendered - amount;
                if (payment.change !== undefined && payment.change !== change) fail("Troco inválido.");
                if (change > 0 && payment.changeConfirmed !== true) fail("Confirme a entrega do troco.");
                tender = { tendered, change, ...(change > 0 ? { changeConfirmed:true } : {}) };
              }
              return { method, amount, ...tender, recordedAt:draftTime(payment.recordedAt, now), ...(custom ? { label:payment.label.trim() } : {}) };
            });
          })();
      const paid = integer(payments.reduce((sum, payment) => sum + payment.amount, 0), 0, total);
      const customerId = p.customerId ? identifier(p.customerId) : "";
      if (customerId) {
        const customerSnapshot = await meteredGet(tx, ref("customers", customerId));
        if (!customerSnapshot.exists || customerSnapshot.get("archived") === true) fail("Cliente não encontrado.");
        if (member.role === "seller" && customerSnapshot.get("allowSellerSelection") !== true)
          fail("Este cliente não foi liberado para vendedores.", "permission-denied");
      }
      if (!anonymousCardAllowed(settings, customerId, payments))
        fail("Selecione um cliente para pagar em débito ou crédito. A empresa não liberou vendas sem identificação nesses cartões.", "failed-precondition");
      if (!customerId && paid !== total) fail("Selecione um cliente para deixar saldo pendente.");
      const pending = settings.salePolicy === "approval" && !allowed(member, "sales.approve");
      const serviceItems = items.filter((item) => item.serviceId);
      const productNames = [...new Set(items.map((item) => item.product))];
      const sale = {
        items,
        payments,
        priceMethod:p.priceMethod || "",
        total,
        outstanding: pending ? 0 : total - paid,
        customerId,
        product: productNames.join(", "),
        quantity: items.reduce((sum, item) => sum + item.quantity, 0),
        ...(cashAvailability(cashSession, now).open ? { cashSessionId:cashSession.sessionId,
          cashBusinessDate:cashAvailability(cashSession, now).businessDate } : {}),
        status: pending ? "pending" : "completed",
        date: now,
        actorUid: uid,
        updatedAt:now, version:1,
        ...(closingTable ? { tableId:closingTable.ref.id, tableNickname:closingTable.data.nickname } : {}),
        createdAt: stamp(),
        ...(items.length === 1 && items[0].productId ? { productId: items[0].productId } : {}),
        payment: payments.length === 1 ? payments[0].method : paid === 0 ? "credit" : "mixed",
      };
      set(saleRef, sale);
      if (closingTable) set(closingTable.ref, { status:"closed", saleId:saleRef.id, version:closingTable.data.version + 1 }, true);
      if (!pending) {
        for (const item of items.filter((row) => row.productId)) {
          const productSnapshot = productById.get(item.productId);
          const product = productSnapshot.data();
          set(ref("products", item.productId), { stock: product.stock - item.quantity }, true);
          set(ref("movements"), {
            productId: item.productId,
            product: item.product,
            delta: -item.quantity,
            stockBefore: product.stock,
            stockAfter: product.stock - item.quantity,
            reason: "Venda",
            saleId: saleRef.id,
            date: now,
            actorUid: uid,
            createdAt: stamp(),
          });
        }
        payments.forEach((payment, index) => set(ref("entries", saleRef.id + "-payment-" + index), {
          sourceId: saleRef.id,
          customerId,
          description: "Recebimento • " + payment.method,
          amount: payment.amount,
          kind: "income",
          status: "paid",
          due: now.slice(0, 10),
          category: "sale",
          method: payment.method,
          paymentRecordedAt: payment.recordedAt || now,
          saleId: saleRef.id,
          createdAt: stamp(),
        }));
        if (customerId) {
          set(ref("customerLedger", saleRef.id + "-sale"), {
            customerId,
            saleId: saleRef.id,
            date: now,
            kind: "sale",
            description: "Venda " + sale.product,
            amount: -total,
            createdAt: stamp(),
          });
          if (paid > 0) set(ref("customerLedger", saleRef.id + "-payment"), {
            customerId,
            saleId: saleRef.id,
            date: now,
            kind: "payment",
            description: "Pagamento da venda",
            amount: paid,
            payments,
            createdAt: stamp(),
          });
          if (serviceItems.length) {
            const reminderDays = Math.min(365, Math.max(1, Number(settings.barbershop?.reminderAfterDays) || 30));
            set(ref("customers", customerId), {
              lastVisitAt: now,
              nextReminderAt: new Date(Date.now() + reminderDays * 86400000).toISOString(),
              lastServices: [...new Set(serviceItems.map((item) => item.product))],
              updatedAt: stamp(),
            }, true);
          }
        }
      }
    } else if (action === "saleCancel") {
      const saleRef = ref("sales", identifier(p.saleId));
      const snapshot = await meteredGet(tx, saleRef), sale = snapshot.data();
      if (!sale || !canEditSale(member, settings, sale, uid)) fail("Sem permissão para cancelar esta venda.", "permission-denied");
      { const error = cashSaleError(settings, member, cashSession, now, sale); if (error) fail(error, "failed-precondition"); }
      if (sale.status === "cancelled") return { id:saleRef.id, replayed:true };
      if (sale.historical || sale.tableId || sale.additions?.length || !["completed", "pending"].includes(sale.status))
        fail("Esta venda exige revisão do administrador e do financeiro antes do cancelamento.", "failed-precondition");
      if ((sale.version || 1) !== p.version) fail("A venda foi alterada. Atualize a tela.", "failed-precondition");
      const reason = text(p.reason || "", 300, false);
      if (reason.trim().length < 3) fail("Informe o motivo do cancelamento.");
      const completed = sale.status === "completed";
      let payments;
      try { payments = cancellationPayments(sale); } catch (error) { fail(error.message, "failed-precondition"); }
      const paid = payments.reduce((sum, row) => sum + integer(row.amount, 1, 1e11), 0);
      if (paid && p.refundConfirmed !== true)
        fail("Confirme a devolução dos valores recebidos antes de registrar o cancelamento.", "failed-precondition");
      if (completed && (!Array.isArray(sale.items) || !sale.items.length ||
          sale.items.some(item => !item.productId && !item.serviceId)))
        fail("Itens antigos exigem conferência manual do estoque.", "failed-precondition");
      if (completed && sale.customerId) {
        const ledger = await meteredGet(tx, tenant.collection("customerLedger").where("saleId", "==", saleRef.id).limit(101));
        if (ledger.size > 100 || ledger.docs.some(doc => doc.get("allocationSaleId")))
          fail("Esta venda tem recebimentos posteriores. Revise-os no financeiro antes de cancelar.", "failed-precondition");
      }
      const quantities = new Map();
      if (completed) for (const item of sale.items) {
        if (item.productId) quantities.set(item.productId, (quantities.get(item.productId) || 0) + integer(item.quantity, 1, 1e6));
      }
      const products = await Promise.all([...quantities.keys()].map(id => meteredGet(tx, ref("products", identifier(id)))));
      [...quantities].forEach(([id, quantity], i) => {
        const product = products[i].data();
        if (!product || !Number.isSafeInteger(product.stock)) fail("Produto não encontrado para devolver ao estoque.");
        set(ref("products", id), { stock:integer(product.stock + quantity, -1e12, 1e12) }, true);
        set(ref("movements"), { productId:id, product:product.name, delta:quantity, stockBefore:product.stock,
          stockAfter:product.stock + quantity, reason:"Cancelamento de venda: " + reason, saleId:saleRef.id,
          date:now, actorUid:uid, createdAt:stamp() });
      });
      payments.forEach((payment, i) => set(ref("entries", saleRef.id + "-refund-" + i), {
        sourceId:saleRef.id, saleId:saleRef.id, customerId:sale.customerId || "",
        description:"Devolução registrada • " + payment.method, amount:payment.amount, kind:"expense",
        status:"paid", category:"saleCancellation", method:payment.method, due:now.slice(0,10), createdAt:stamp()
      }));
      if (completed && sale.customerId) {
        set(ref("customerLedger", saleRef.id + "-cancel-sale"), { customerId:sale.customerId, saleId:saleRef.id,
          date:now, kind:"saleAdjustment", description:"Cancelamento de venda: " + reason, amount:sale.total, createdAt:stamp() });
        if (paid) set(ref("customerLedger", saleRef.id + "-cancel-payment"), { customerId:sale.customerId, saleId:saleRef.id,
          date:now, kind:"paymentReversal", description:"Devolução da venda: " + reason, amount:-paid, createdAt:stamp() });
      }
      set(saleRef, { status:"cancelled", outstanding:0, cancelledAt:now, cancelledBy:uid, cancelReason:reason,
        refundRecorded:paid, version:(sale.version || 1) + 1, updatedAt:now }, true);
    } else if (action === "saleEdit") {
      const saleRef = ref("sales", identifier(p.saleId));
      const snapshot = await meteredGet(tx, saleRef), sale = snapshot.data();
      if (!sale || !canEditSale(member, settings, sale, uid)) fail("Sem permissão para editar esta venda.", "permission-denied");
      { const error = cashSaleError(settings, member, cashSession, now, sale); if (error) fail(error, "failed-precondition"); }
      if (sale.historical || sale.tableId || !["completed","pending"].includes(sale.status) || !Array.isArray(sale.items))
        fail("Esta venda não pode ser editada por este fluxo.", "failed-precondition");
      if ((sale.version || 1) !== p.version) fail("A venda foi alterada. Atualize a tela.", "failed-precondition");
      if (!Array.isArray(p.quantities) || p.quantities.length !== sale.items.length) fail("Itens inválidos.");
      const items = sale.items.map((item, i) => {
        const quantity = integer(p.quantities[i], 0, 1000000);
        const total = integer(quantity * item.unitPrice, 0, 1e11);
        return { ...item, quantity, total, ...(quantity !== item.quantity ? { editedAt:now } : {}) };
      }).filter(item => item.quantity > 0);
      if (!items.length) fail("Mantenha pelo menos um item na venda.");
      const total = integer(items.reduce((sum, item) => sum + item.total, 0), 1, 1e11);
      const previousPayments = existingSalePayments(sale);
      const previousPaid = previousPayments.reduce((sum, payment) => sum + payment.amount, 0);
      let paymentEdit = { previous:previousPayments, payments:previousPayments, paid:previousPaid, changed:false };
      if (p.payments !== undefined) {
        try { paymentEdit = prepareSalePaymentEdit(sale, p.payments, settings, total, now); }
        catch (error) { fail(error.message, "failed-precondition"); }
      }
      const paid = paymentEdit.paid;
      const reason = text(p.reason || "", 300, false);
      if (paymentEdit.changed && reason.trim().length < 3) fail("Informe o motivo da alteração dos pagamentos.");
      if (paymentEdit.changed && sale.status === "completed" && p.paymentChangeConfirmed !== true)
        fail("Confirme o ajuste dos pagamentos nos meios utilizados.", "failed-precondition");
      if (sale.status === "completed" && Number(sale.outstanding || 0) !== sale.total - previousPaid)
        fail("Esta venda possui recebimentos posteriores. Revise os lançamentos financeiros antes de editar.", "failed-precondition");
      if (paid > total || (!sale.customerId && total !== paid))
        fail("Ajuste os pagamentos ao total da venda ou identifique o cliente.", "failed-precondition");
      if (paymentEdit.changed && (sale.tableId || sale.additions?.length))
        fail("Esta venda exige revisão financeira.", "failed-precondition");
      if (paymentEdit.changed && sale.status === "completed" && sale.customerId) {
        const ledger = await meteredGet(tx, tenant.collection("customerLedger").where("saleId", "==", saleRef.id).limit(101));
        if (ledger.size > 100 || ledger.docs.some(doc => doc.get("allocationSaleId")))
          fail("Esta venda tem recebimentos posteriores. Revise-os no financeiro antes de editar.", "failed-precondition");
      }
      const changes = new Map();
      for (const item of sale.items) if (item.productId) changes.set(item.productId, (changes.get(item.productId) || 0) + item.quantity);
      for (const item of items) if (item.productId) changes.set(item.productId, (changes.get(item.productId) || 0) - item.quantity);
      const products = await Promise.all([...changes.keys()].map(id => meteredGet(tx, ref("products", id))));
      if (sale.status === "completed") {
        [...changes].forEach(([id, delta], index) => {
          const product = products[index].data();
          if (!product || (delta < 0 && !canSellWithStock(product.stock, -delta, settings.allowNegativeStock)))
            fail("Estoque insuficiente para editar a venda.", "failed-precondition");
          if (!delta) return;
          set(ref("products", id), { stock:product.stock + delta }, true);
          set(ref("movements"), { productId:id, product:product.name, delta, stockBefore:product.stock,
            stockAfter:product.stock + delta, reason:"Edição de venda", saleId:saleRef.id, date:now, actorUid:uid, createdAt:stamp() });
        });
        if (sale.customerId && total !== sale.total) set(ref("customerLedger"), {
          customerId:sale.customerId, saleId:saleRef.id, date:now, kind:"saleAdjustment",
          description:"Ajuste de venda", amount:sale.total - total, createdAt:stamp()
        });
      }
      if (paymentEdit.changed && sale.status === "completed") {
        const prefix = saleRef.id + "-payment-edit-" + ((sale.version || 1) + 1);
        paymentEdit.previous.forEach((payment, i) => set(ref("entries", prefix + "-out-" + i), {
          sourceId:saleRef.id, saleId:saleRef.id, customerId:sale.customerId || "",
          description:"Estorno de pagamento na edição • " + payment.method, amount:payment.amount,
          kind:"expense", status:"paid", category:"salePaymentAdjustment", method:payment.method,
          due:now.slice(0,10), createdAt:stamp()
        }));
        paymentEdit.payments.forEach((payment, i) => set(ref("entries", prefix + "-in-" + i), {
          sourceId:saleRef.id, saleId:saleRef.id, customerId:sale.customerId || "",
          description:"Pagamento ajustado • " + payment.method, amount:payment.amount,
          kind:"income", status:"paid", category:"salePaymentAdjustment", method:payment.method,
          due:now.slice(0,10), paymentRecordedAt:payment.recordedAt || now, createdAt:stamp()
        }));
        if (sale.customerId) {
          if (previousPaid) set(ref("customerLedger", prefix + "-out"), {
            customerId:sale.customerId, saleId:saleRef.id, date:now, kind:"paymentReversal",
            description:"Estorno de pagamento na edição: " + reason, amount:-previousPaid, createdAt:stamp()
          });
          if (paid) set(ref("customerLedger", prefix + "-in"), {
            customerId:sale.customerId, saleId:saleRef.id, date:now, kind:"payment",
            description:"Pagamento ajustado: " + reason, amount:paid, payments:paymentEdit.payments, createdAt:stamp()
          });
        }
      }
      const revision = { actorUid:uid, date:now, previousTotal:sale.total, total,
        previousItems:sale.items, items, reason,
        ...(paymentEdit.changed ? { previousPayments:paymentEdit.previous, payments:paymentEdit.payments } : {}) };
      set(saleRef, { items, total,
        ...(paymentEdit.changed ? { payments:paymentEdit.payments,
          payment:paymentEdit.payments.length === 1 ? paymentEdit.payments[0].method : paid === 0 ? "credit" : "mixed" } : {}),
        quantity:items.reduce((sum,item) => sum + item.quantity,0),
        product:[...new Set(items.map(item => item.product))].join(", "),
        outstanding:sale.status === "completed" ? total - paid : 0,
        version:(sale.version || 1) + 1, updatedAt:now, updatedBy:uid,
        editHistory:[...(sale.editHistory || []).slice(-49), revision] }, true);
    } else if (action === "approve") {
      need("sales.approve");
      const saleRef = ref("sales", identifier(p.id));
      const saleSnapshot = await meteredGet(tx, saleRef);
      if (!saleSnapshot.exists) fail("Venda não encontrada.");
      const sale = saleSnapshot.data();
      if (sale.status !== "pending") fail("Venda já processada.", "failed-precondition");
      const items = Array.isArray(sale.items) && sale.items.length
        ? sale.items
        : [{ productId: sale.productId, product: sale.product, quantity: sale.quantity, total: sale.total }];
      const productItems = items.filter((item) => item.productId);
      const productIds = [...new Set(productItems.map((item) => identifier(item.productId)))];
      const productSnapshots = await Promise.all(productIds.map((id) => meteredGet(tx, ref("products", id))));
      const productById = new Map(productIds.map((id, index) => [id, productSnapshots[index]]));
      for (const item of productItems) {
        const snapshot = productById.get(item.productId);
        if (!snapshot?.exists || !canSellWithStock(snapshot.get("stock"), integer(item.quantity, 1, 1e12), settings.allowNegativeStock))
          fail("Estoque insuficiente. O proprietário configurou o bloqueio de vendas sem saldo.", "failed-precondition");
      }
      const customerId = sale.customerId || "";
      const serviceItems = items.filter((item) => item.serviceId);
      if (customerId && serviceItems.length) {
        const customerSnapshot = await meteredGet(tx, ref("customers", identifier(customerId)));
        if (!customerSnapshot.exists) fail("Cliente não encontrado.");
      }
      const payments = Array.isArray(sale.payments)
        ? sale.payments
        : sale.payment === "credit" ? [] : [{ method: sale.payment || "cash", amount: sale.total }];
      const paid = payments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
      set(saleRef, { status: "completed", outstanding: Math.max(0, sale.total - paid), approvedBy: uid, approvedAt: stamp() }, true);
      for (const item of productItems) {
        const snapshot = productById.get(item.productId);
        const product = snapshot.data();
        set(ref("products", item.productId), { stock: product.stock - item.quantity }, true);
        set(ref("movements"), {
          productId: item.productId,
          product: item.product,
          delta: -item.quantity,
          stockBefore: product.stock,
          stockAfter: product.stock - item.quantity,
          reason: "Venda aprovada",
          saleId: saleRef.id,
          date: sale.date || now,
          actorUid: uid,
          createdAt: stamp(),
        });
      }
      payments.forEach((payment, index) => set(ref("entries", saleRef.id + "-payment-" + index), {
        sourceId: saleRef.id,
        customerId,
        description: "Recebimento • " + payment.method,
        amount: payment.amount,
        kind: "income",
        status: "paid",
        due: (sale.date || now).slice(0, 10),
        category: "sale",
        method: payment.method,
        saleId: saleRef.id,
        createdAt: stamp(),
      }));
      if (customerId) {
        set(ref("customerLedger", saleRef.id + "-sale"), {
          customerId,
          saleId: saleRef.id,
          date: sale.date || now,
          kind: "sale",
          description: "Venda " + sale.product,
          amount: -sale.total,
          createdAt: stamp(),
        });
        if (paid > 0) set(ref("customerLedger", saleRef.id + "-payment"), {
          customerId,
          saleId: saleRef.id,
          date: sale.date || now,
          kind: "payment",
          description: "Pagamento da venda",
          amount: paid,
          payments,
          createdAt: stamp(),
        });
        if (serviceItems.length) {
          const reminderDays = Math.min(365, Math.max(1, Number(settings.barbershop?.reminderAfterDays) || 30));
          set(ref("customers", customerId), {
            lastVisitAt: sale.date || now,
            nextReminderAt: new Date(Date.now() + reminderDays * 86400000).toISOString(),
            lastServices: [...new Set(serviceItems.map((item) => item.product))],
            updatedAt: stamp(),
          }, true);
        }
      }
    } else if (action === "employee") {
      need("employees.manage");
      if (employeeUid === settings.ownerUid)
        fail("O proprietário não pode ser alterado aqui.");
      const employeeRef = ref("employees", employeeUid);
      const previousEmployee = await meteredGet(tx, employeeRef);
      const permissions = p.permissions;
      const allowedPermissions = permissionsForSectors(sectors, [...enabledModules]);
      if (
        !Array.isArray(permissions) ||
        permissions.some((permission) => !PERMISSIONS.includes(permission) || !allowedPermissions.has(permission))
      )
        fail("A permissão selecionada não pertence aos módulos habilitados para esta empresa.");
      if (p.role === "broker" && (!sectors.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) || !enabledModules.has("property_management") || !permissions.includes("properties.manage")))
        fail("O perfil de corretor exige o segmento imobiliário e o módulo de imóveis habilitado.");
      const employee = {
        uid: employeeUid,
        email: text(p.email, 254),
        phone: text(p.phone ?? previousEmployee.data()?.phone ?? "", 50, false),
        name: text(p.name),
        role: one(p.role, sectors.includes("public_transport") ? ["manager", "seller", "broker", "planner", "scheduler", "monitor", "legal", "dispatcher", "inspector", "maintenance", "driver", "collector"] : sectors.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) && enabledModules.has("property_management") ? ["manager", "seller", "broker"] : ["manager", "seller"]),
        permissions: [...new Set(permissions)],
        active: p.active === true,
        salary: integer(p.salary, 0, 1e11),
        notes: text(p.notes || "", 1000, false),
        voucherEnabled: p.voucherEnabled === true,
        voucherHistoryEnabled: p.voucherEnabled === true || previousEmployee.data()?.voucherHistoryEnabled === true || previousEmployee.data()?.voucherEnabled === true,
        voucherLimit: integer(p.voucherLimit ?? 0, 0, 1e11),
        settlementFrequency: one(p.settlementFrequency || "monthly", ["daily", "weekly", "biweekly", "monthly"]),
        voucherBalance: previousEmployee.data()?.voucherBalance || 0,
        storePasswordEnabled: previousEmployee.data()?.storePasswordEnabled === true,
        storeAccessUid: previousEmployee.data()?.storeAccessUid || "",
        createdAt: stamp(),
      };
      if (employee.voucherEnabled && employee.voucherLimit <= 0)
        fail("Defina um limite maior que zero para habilitar vales.");
      set(employeeRef, employee);
      const { salary: _salary, notes: _notes, voucherBalance: _voucherBalance, ...access } = employee;
      set(ref("members", employeeUid), access);
      if (employee.storeAccessUid) {
        set(ref("members", employee.storeAccessUid), { ...access, uid:employee.storeAccessUid,
          active:employee.active && employee.storePasswordEnabled });
      }
      set(db.doc(`users/${employeeUid}/tenants/${tid}`), {
        name: settings.name,
      });
    } else if (action === "propertyNews") {
      need("properties.manage");
      if (!Array.isArray(settings.sectors) || !settings.sectors.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) || !settings.enabledModules?.includes("property_management"))
        fail("O módulo imobiliário não está habilitado neste estabelecimento.", "failed-precondition");
      let site;
      try { site = validateStorefront({ ...(settings.publicSite || {}), news: Array.isArray(p.news) ? p.news : [] }); }
      catch (error) { fail(error.message); }
      set(tenant, { publicSite: site }, true);
    } else if (action === "property") {
      need("properties.manage");
      if (!Array.isArray(settings.sectors) || !settings.sectors.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) || !settings.enabledModules?.includes("property_management"))
        fail("O módulo imobiliário não está habilitado neste estabelecimento.", "failed-precondition");
      const propertyRef = ref("properties", p.id ? identifier(p.id) : undefined);
      const previous = await meteredGet(tx, propertyRef);
      if (p.id && !previous.exists && p.createIfMissing !== true) fail("Imóvel não encontrado.", "not-found");
      if (previous.exists && member.role !== "owner" && previous.get("brokerUid") !== uid)
        fail("Você só pode alterar os imóveis atribuídos a você.", "permission-denied");
      if (typeof p.archived === "boolean") {
        if (!previous.exists) fail("Imóvel não encontrado.", "not-found");
        set(propertyRef, { archived: p.archived, updatedAt: stamp() }, true);
      } else {
        const brokerUid = member.role === "owner" ? identifier(p.brokerUid || uid) : uid;
        if (member.role === "owner" && brokerUid !== uid) {
          const broker = await meteredGet(tx, tenant.collection("employees").doc(brokerUid));
          if (!broker.exists || broker.get("active") !== true || broker.get("role") !== "broker")
            fail("Selecione um corretor ativo cadastrado nesta imobiliária.");
        }
        const property = {
          title: text(p.title || "", 120, p.isDraft !== true),
          code: text(p.code || "", 30, false),
          propertyType: one(p.propertyType || "apartment", ["house", "apartment", "land", "lot", "commercial", "rural", "other"]),
          purpose: one(p.purpose || "sale", ["sale", "rent", "both"]),
          status: one(p.status || "available", ["available", "reserved", "negotiating", "sold", "rented"]),
          salePrice: integer(p.salePrice ?? 0, 0, 1e13),
          rentPrice: integer(p.rentPrice ?? 0, 0, 1e13),
          condominium: integer(p.condominium ?? 0, 0, 1e12),
          condominiumStatus: one(p.condominiumStatus || previous.get("condominiumStatus") || (Number(previous.get("condominium") || 0) > 0 ? "known" : "not_applicable"), ["not_applicable", "known", "pending"]),
          condominiumNotes: text(p.condominiumNotes ?? previous.get("condominiumNotes") ?? "", 1000, false),
          propertyTax: integer(p.propertyTax ?? 0, 0, 1e12),
          area: Number(p.area || 0),
          builtArea: Number(p.builtArea ?? p.area ?? 0),
          landArea: Number(p.landArea || 0),
          bedrooms: integer(p.bedrooms ?? 0, 0, 100),
          bathrooms: integer(p.bathrooms ?? 0, 0, 100),
          parkingSpaces: integer(p.parkingSpaces ?? 0, 0, 100),
          street: text(p.street || "", 120, false),
          postalCode: text(p.postalCode || "", 9, false),
          latitude: p.latitude == null || p.latitude === "" ? null : Number(p.latitude),
          longitude: p.longitude == null || p.longitude === "" ? null : Number(p.longitude),
          number: text(p.number || "", 80, false),
          neighborhood: text(p.neighborhood || "", 80, false),
          city: text(p.city || "", 80, p.isDraft !== true),
          state: text(p.state || "", 2, false).toUpperCase(),
          description: text(p.description || "", 3000, false),
          ownerName: text(p.ownerName || "", 120, false),
          ownerPhone: text(p.ownerPhone || "", 50, false),
          ownerEmail: text(p.ownerEmail || "", 254, false),
          marketValue: integer(p.marketValue ?? 0, 0, 1e13),
          ownerAskingPrice: integer(p.ownerAskingPrice ?? 0, 0, 1e13),
          evaluationNotes: text(p.evaluationNotes || "", 3000, false),
          pricingStudy: p.pricingStudy === undefined ? (previous.get("pricingStudy") || null) : normalizePropertyPricingStudy(p.pricingStudy, Number((p.pricingStudy?.subject?.areaBasis === "land" || (!p.pricingStudy?.subject?.areaBasis && ["land", "lot"].includes(p.propertyType)) ? p.landArea : (p.builtArea || p.area)) || 0), p.propertyType || "apartment", [p.neighborhood, p.city, p.state].filter(Boolean).join(", ")),
          acquisitionStage: one(p.acquisitionStage || "new", ["new", "contacted", "visit_scheduled", "under_evaluation", "documentation", "authorized", "published", "closed"]),
          exclusivityUntil: text(p.exclusivityUntil || "", 10, false),
          attachments: previous.data()?.attachments || [],
          scene: previous.data()?.scene || null,
          tour: previous.data()?.tour || { spaces: [] },
          published: p.published === true && p.isDraft !== true,
          isDraft: p.isDraft === true,
          brokerUid,
          archived: false,
          createdAt: previous.get("createdAt") || stamp(),
          updatedAt: stamp(),
        };
        if (property.latitude != null && (!Number.isFinite(property.latitude) || property.latitude < -90 || property.latitude > 90)) fail("Latitude inválida.");
        if (property.longitude != null && (!Number.isFinite(property.longitude) || property.longitude < -180 || property.longitude > 180)) fail("Longitude inválida.");
        if (!Number.isFinite(property.area) || property.area < 0 || property.area > 1e7 || !Number.isFinite(property.builtArea) || property.builtArea < 0 || property.builtArea > 1e7 || !Number.isFinite(property.landArea) || property.landArea < 0 || property.landArea > 1e7)
          fail("Informe uma área válida em metros quadrados.");
        if (property.condominiumStatus !== "pending") property.condominiumNotes = "";
        if (property.condominiumStatus !== "known") property.condominium = 0;
        if (property.published && !["authorized", "published"].includes(property.acquisitionStage)) fail("A captação precisa estar autorizada antes da publicação.");
        if (property.purpose === "sale" && property.status === "rented") fail("Um imóvel somente para venda não pode estar marcado como alugado.");
        if (property.purpose === "rent" && property.status === "sold") fail("Um imóvel somente para locação não pode estar marcado como vendido.");
        set(propertyRef, property);
      }
    } else if (action === "propertyAttachment") {
      const propertyRef = ref("properties", identifier(p.propertyId));
      const propertySnap = await meteredGet(tx, propertyRef);
      if (!propertySnap.exists) fail("Imóvel não encontrado.", "not-found");
      const property = propertySnap.data();
      if (member.role !== "owner" && property.brokerUid !== uid)
        fail("Você só pode alterar imóveis atribuídos a você.", "permission-denied");
      if (!allowed(member, "properties.manage") && !(property.brokerUid === uid && member.active === true)) fail("Sem permissão para gerenciar este imóvel.", "permission-denied");
      const attachments = Array.isArray(property.attachments) ? [...property.attachments] : [];
      if (p.removeId) {
        const removeId = identifier(p.removeId);
        set(propertyRef, { attachments: attachments.filter((file) => file.id !== removeId), updatedAt: stamp() }, true);
      } else {
        const file = p.attachment || {};
        const type = one(file.type, ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "video/mp4", "video/webm", "video/quicktime"]);
        const size = integer(file.size, 1, type.startsWith("video/") ? 200 * 1024 * 1024 : 20 * 1024 * 1024);
        const id = identifier(file.id);
        if (attachments.some((item) => item.id === id)) fail("Este arquivo já está anexado ao imóvel.");
        if (attachments.length >= 30) fail("Este imóvel atingiu o limite de 30 anexos.");
        attachments.push({ id, name: text(file.name, 180), size, type, date: stamp() });
        set(propertyRef, { attachments, updatedAt: stamp() }, true);
      }
    } else if (action === "propertyScene") {
      const propertyRef = ref("properties", identifier(p.propertyId));
      const propertySnap = await meteredGet(tx, propertyRef);
      if (!propertySnap.exists) fail("Imóvel não encontrado.", "not-found");
      const property = propertySnap.data();
      if (member.role !== "owner" && property.brokerUid !== uid)
        fail("Você só pode alterar imóveis atribuídos a você.", "permission-denied");
      if (!allowed(member, "properties.manage") && !(property.brokerUid === uid && member.active === true)) fail("Sem permissão para gerenciar este imóvel.", "permission-denied");
      if (p.scene == null) {
        set(propertyRef, { scene: null, updatedAt: stamp() }, true);
      } else {
        if (property.published !== true || property.archived === true || property.status !== "available")
          fail("Publique o imóvel e o site antes de adicionar o modelo 3D.", "failed-precondition");
        const scene = p.scene || {};
        const normalizedScene = {
          id: identifier(scene.id),
          name: text(scene.name || "visita-3d.glb", 180),
          size: integer(scene.size, 1, 200 * 1024 * 1024),
          type: one(scene.type, ["model/gltf-binary"]),
          date: now,
        };
        if (!normalizedScene.name.toLocaleLowerCase().endsWith(".glb")) fail("Envie um modelo .glb válido.");
        set(propertyRef, { scene: normalizedScene, updatedAt: stamp() }, true);
      }
    } else if (action === "propertyTour") {
      const propertyRef = ref("properties", identifier(p.propertyId));
      const propertySnap = await meteredGet(tx, propertyRef);
      if (!propertySnap.exists) fail("Imóvel não encontrado.", "not-found");
      const property = propertySnap.data();
      if (member.role !== "owner" && property.brokerUid !== uid) fail("Você só pode alterar imóveis atribuídos a você.", "permission-denied");
      if (!allowed(member, "properties.manage") && !(property.brokerUid === uid && member.active === true)) fail("Sem permissão para gerenciar este imóvel.", "permission-denied");
      const spaces = Array.isArray(property.tour?.spaces) ? [...property.tour.spaces] : [];
      if (p.removeId) {
        const removeId = identifier(p.removeId);
        set(propertyRef, { tour: { ...(property.tour || {}), spaces: spaces.filter((space) => space.id !== removeId) }, updatedAt: stamp() }, true);
      } else {
        if (property.published !== true || property.archived === true || property.status !== "available") fail("Publique o imóvel e o site antes de adicionar pontos à visita virtual.", "failed-precondition");
        const input = p.space || {};
        const type = one(input.type, ["entrance", "living", "kitchen", "bedroom", "bathroom", "exterior", "balcony"]);
        const index = integer(input.index ?? 0, 0, 20);
        if ((["entrance", "living", "kitchen", "exterior", "balcony"].includes(type) && index !== 0) || (["bedroom", "bathroom"].includes(type) && index < 1)) fail("Ambiente inválido.");
        const id = identifier(input.id), mediaId = identifier(input.mediaId);
        if (!/^[a-f0-9-]{36}$/i.test(mediaId)) fail("Identificador de panorama inválido.");
        const width = integer(input.width, 1600, 4096), height = integer(input.height, 800, 2048);
        if (Math.abs(width / height - 2) > 0.01) fail("O panorama precisa ter proporção 2:1.");
        const size = integer(input.size ?? 1, 1, 20 * 1024 * 1024);
        const space = { id, type, index, mediaId, width, height, size, contentType: "image/jpeg", capturedAt: now };
        const filtered = spaces.filter((item) => item.id !== id);
        if (filtered.length >= 50) fail("A visita virtual atingiu o limite de 50 ambientes.");
        set(propertyRef, { tour: { ...(property.tour || {}), spaces: [...filtered, space] }, updatedAt: stamp() }, true);
      }
    } else if (action === "propertyRoom") {
      const propertyRef = ref("properties", identifier(p.propertyId));
      const propertySnap = await meteredGet(tx, propertyRef);
      if (!propertySnap.exists) fail("Imóvel não encontrado.", "not-found");
      const property = propertySnap.data();
      if (member.role !== "owner" && property.brokerUid !== uid) fail("Você só pode alterar imóveis atribuídos a você.", "permission-denied");
      if (!allowed(member, "properties.manage") && !(property.brokerUid === uid && member.active === true)) fail("Sem permissão para gerenciar este imóvel.", "permission-denied");
      const tour = property.tour || {};
      const rooms = Array.isArray(tour.rooms) ? [...tour.rooms] : [];
      const roomId = identifier(p.roomId);
      if (p.removeRoom) {
        const filtered = rooms.filter((room) => room.id !== roomId);
        if (filtered.length === rooms.length) fail("Cômodo não encontrado.", "not-found");
        set(propertyRef, { tour: { ...tour, rooms: filtered }, updatedAt: stamp() }, true);
      } else {
        const input = p.room || {};
        const name = text(input.name, 80);
        const type = one(input.type, ["entrance", "living", "kitchen", "bedroom", "bathroom", "office", "balcony", "exterior", "other"]);
        const lengthCm = integer(input.lengthCm, 50, 100000);
        const widthCm = integer(input.widthCm, 50, 100000);
        const heightCm = integer(input.heightCm, 100, 1000);
        const surfacesInput = input.surfaces || {};
        const surfaces = {};
        for (const face of ["north", "east", "south", "west", "floor", "ceiling"]) {
          const raw = surfacesInput[face];
          if (!raw) continue;
          const mediaId = identifier(raw.mediaId);
          if (!/^[a-f0-9-]{36}$/i.test(mediaId)) fail("Identificador de imagem do cômodo inválido.");
          surfaces[face] = { mediaId, width: integer(raw.width, 320, 2048), height: integer(raw.height, 240, 2048), size: integer(raw.size, 1, 20 * 1024 * 1024), contentType: "image/jpeg" };
        }
        if (!Object.keys(surfaces).length) fail("Adicione ao menos uma foto de parede, piso ou teto.");
        const room = { id: roomId, name, type, lengthCm, widthCm, heightCm, floorMaterial: text(input.floorMaterial || "", 80), wallMaterial: text(input.wallMaterial || "", 80), ceilingMaterial: text(input.ceilingMaterial || "", 80), ignoredObjects: text(input.ignoredObjects || "", 300), dimensionsConfirmed: input.dimensionsConfirmed === true, surfaces: { ...(rooms.find((item) => item.id === roomId)?.surfaces || {}), ...surfaces }, updatedAt: now };
        if (!name) fail("Informe o nome do cômodo.");
        const filtered = rooms.filter((item) => item.id !== roomId);
        if (filtered.length >= 50) fail("O tour atingiu o limite de 50 cômodos.");
        set(propertyRef, { tour: { ...tour, rooms: [...filtered, room] }, updatedAt: stamp() }, true);
      }
    } else if (action === "employeeVoucher" || action === "employeeVoucherPayment") {
      const payment = action === "employeeVoucherPayment";
      const targetUid = member.role === "owner"
        ? identifier(p.employeeUid)
        : uid;
      if (payment && member.role !== "owner")
        fail("Somente o proprietário pode registrar pagamentos de vales.", "permission-denied");
      if (member.role !== "owner" && targetUid !== uid)
        fail("Você só pode registrar seus próprios vales.", "permission-denied");
      const targetRef = ref("employees", targetUid);
      const targetSnap = await meteredGet(tx, targetRef);
      if (!targetSnap.exists)
        fail("Funcionário não encontrado.", "not-found");
      const employee = targetSnap.data();
      if (!payment && employee.active !== true)
        fail("Funcionário inativo não pode registrar novos vales.", "failed-precondition");
      if (!payment && employee.voucherEnabled !== true)
        fail("O proprietário ainda não habilitou os vales para este funcionário.", "failed-precondition");
      const amount = integer(p.amount, 1, 1e11);
      const description = text(p.description, 160);
      const entryRef = ref("employeeLedger", identifier(p.requestId));
      const previousEntry = await meteredGet(tx, entryRef);
      if (previousEntry.exists) return { ok: true, replayed: true };
      const balance = integer(employee.voucherBalance || 0, 0, 1e11);
      if (payment && !canRegisterEmployeeVoucherPayment(balance, amount))
        fail("O pagamento não pode ser maior que o saldo devedor do funcionário.", "failed-precondition");
      if (!payment && !canCreateEmployeeVoucher(balance, amount, employee.voucherLimit || 0))
        fail("Este vale ultrapassa o limite autorizado. Saldo disponível: " +
          Math.max(0, (employee.voucherLimit || 0) - balance) + " centavos.", "failed-precondition");
      set(targetRef, { voucherBalance: payment ? balance - amount : balance + amount }, true);
      set(entryRef, {
        employeeUid: targetUid,
        employeeName: employee.name,
        kind: payment ? "payment" : "voucher",
        amount,
        description,
        actorUid: uid,
        actorName: member.name || req.auth.token.name || "Usuário",
        date: now,
        settlementFrequency: employee.settlementFrequency || "monthly",
        createdAt: stamp(),
      });
    } else if (action === "barbershopSettings") {
      if (member.role !== "owner") fail("Apenas o proprietário pode configurar os serviços.", "permission-denied");
      const patch = {};
      if (p.services !== undefined) {
        if (!Array.isArray(p.services)) fail("Lista de serviços inválida.");
        const rawServices = p.services;
        if (rawServices.length > 60) fail("O catálogo aceita até 60 serviços.");
        const seenServiceIds = new Set();
        patch.services = rawServices.map((item) => {
          const serviceId = text(item.id, 64);
          if (!/^[a-zA-Z0-9-]+$/.test(serviceId) || seenServiceIds.has(serviceId)) fail("Identificador de serviço inválido ou repetido.");
          seenServiceIds.add(serviceId);
          return {
            id: serviceId,
            name: text(item.name, 80),
            category: text(item.category || "Geral", 40),
            priceCents: integer(item.priceCents, 0, 1e10),
            active: item.active !== false,
          };
        });
      }
      if (p.reminderAfterDays !== undefined) patch.reminderAfterDays = one(p.reminderAfterDays, [14, 21, 30, 45, 60, 90]);
      if (p.loyaltyVisitsGoal !== undefined) patch.loyaltyVisitsGoal = integer(p.loyaltyVisitsGoal, 2, 50);
      if (p.loyaltyReward !== undefined) patch.loyaltyReward = text(p.loyaltyReward, 120);
      if (!Object.keys(patch).length) fail("Nenhuma configuração de barbearia foi informada.");
      set(tenant, { barbershop: patch }, true);
    } else if (action === "serviceVisit") {
      need("customers.manage");
      const customerId = identifier(p.customerId);
      const visitRef = ref("serviceVisits", identifier(p.requestId));
      const existingVisit = await meteredGet(tx, visitRef);
      if (existingVisit.exists) return { id: visitRef.id, replayed: true };
      const customerRef = ref("customers", customerId);
      const customerSnap = await meteredGet(tx, customerRef);
      if (!customerSnap.exists) fail("Cliente não encontrado.", "not-found");
      const services = selectedBarberServices(settings, p.serviceIds);
      const totalCents = services.reduce((sum, item) => sum + item.priceCents, 0);
      const date = now;
      const reminderAfterDays = Number(settings.barbershop?.reminderAfterDays) || 30;
      const nextReminderAt = new Date(Date.parse(date) + reminderAfterDays * 86400000).toISOString();
      const customer = customerSnap.data();
      set(visitRef, { customerId, customerName: customer.name || "", services, totalCents, date, actorUid: uid, createdAt: stamp() });
      set(customerRef, {
        lastVisitAt: date,
        nextReminderAt,
        lastServices: services.map((item) => item.name),
        updatedAt: stamp(),
      }, true);
    } else if (action === "loyaltyVisit") {
      need("customers.manage");
      if (!enabledModules.has("loyalty")) fail("O cartão de fidelidade está desativado.", "failed-precondition");
      const customerId = identifier(p.customerId);
      const visitRef = ref("loyaltyVisits", identifier(p.requestId));
      const existingVisit = await meteredGet(tx, visitRef);
      if (existingVisit.exists) return { id: visitRef.id, replayed: true };
      const customerRef = ref("customers", customerId);
      const customerSnap = await meteredGet(tx, customerRef);
      if (!customerSnap.exists) fail("Cliente não encontrado.", "not-found");
      let stamps = Number.isSafeInteger(customerSnap.get("loyaltyStamps")) ? customerSnap.get("loyaltyStamps") : 0;
      let rewards = Number.isSafeInteger(customerSnap.get("loyaltyRewards")) ? customerSnap.get("loyaltyRewards") : 0;
      stamps++;
      const goal = Number(settings.barbershop?.loyaltyVisitsGoal) || 10;
      if (stamps >= goal) { stamps = 0; rewards++; }
      set(visitRef, { customerId, actorUid: uid, date: now, createdAt: stamp() });
      set(customerRef, { loyaltyStamps: stamps, loyaltyRewards: rewards, lastLoyaltyVisitAt: now, updatedAt: stamp() }, true);
    } else if (action === "loyaltyRedeem") {
      need("customers.manage");
      if (!enabledModules.has("loyalty")) fail("O cartão de fidelidade está desativado.", "failed-precondition");
      const customerRef = ref("customers", identifier(p.customerId));
      const customerSnap = await meteredGet(tx, customerRef);
      if (!customerSnap.exists) fail("Cliente não encontrado.", "not-found");
      const rewards = Number.isSafeInteger(customerSnap.get("loyaltyRewards")) ? customerSnap.get("loyaltyRewards") : 0;
      if (rewards < 1) fail("Este cliente ainda não possui recompensa disponível.", "failed-precondition");
      set(customerRef, { loyaltyRewards: rewards - 1, lastLoyaltyRedemptionAt: now, updatedAt: stamp() }, true);
    } else if (action === "appointmentCreate") {
      need("customers.manage");
      const appointmentRef = ref("appointments", identifier(p.requestId));
      const existingAppointment = await meteredGet(tx, appointmentRef);
      if (existingAppointment.exists) return { id: appointmentRef.id, replayed: true };
      const customerRef = ref("customers", identifier(p.customerId));
      const customerSnap = await meteredGet(tx, customerRef);
      if (!customerSnap.exists) fail("Cliente não encontrado.", "not-found");
      const services = selectedBarberServices(settings, p.serviceIds);
      const scheduledAt = text(p.scheduledAt, 40);
      if (!Number.isFinite(Date.parse(scheduledAt))) fail("Data e horário do agendamento inválidos.");
      set(appointmentRef, {
        customerId: customerRef.id,
        customerName: customerSnap.get("name") || "",
        customerPhone: customerSnap.get("phone") || "",
        services,
        totalCents: services.reduce((sum, item) => sum + item.priceCents, 0),
        scheduledAt: new Date(scheduledAt).toISOString(),
        notes: text(p.notes || "", 500, false),
        status: "scheduled",
        actorUid: uid,
        createdAt: stamp(),
      });
    } else if (action === "appointmentCancel") {
      need("customers.manage");
      const appointmentRef = ref("appointments", identifier(p.id));
      const appointmentSnap = await meteredGet(tx, appointmentRef);
      if (!appointmentSnap.exists) fail("Agendamento não encontrado.", "not-found");
      if (appointmentSnap.get("status") !== "scheduled") fail("Este agendamento não está mais ativo.", "failed-precondition");
      set(appointmentRef, { status: "canceled", canceledAt: now, canceledBy: uid }, true);
    } else if (action === "deleteItem" || action === "unarchiveItem") {
      if (member.role !== "owner") fail("Apenas o proprietário pode gerenciar estes cadastros.", "permission-denied");
      if (!["products", "customers", "suppliers"].includes(p.collection)) fail("Cadastro inválido.");
      const itemRef = ref(p.collection, identifier(p.id));
      const item = await meteredGet(tx, itemRef);
      if (!item.exists) fail("Cadastro não encontrado.", "not-found");
      // Arquivar preserva vínculos com vendas, notas e lançamentos históricos.
      set(itemRef, action === "deleteItem"
        ? { archived: true, archivedAt: now }
        : { archived: false, archivedAt: FieldValue.delete() }, true);
    } else if (action === "customer" || action === "supplier") {
      need("sales.create");
      const customer = action === "customer";
      set(ref(customer ? "customers" : "suppliers", commandId || undefined), {
        name: text(p.name),
        email: text(p.email || "", 254, false),
        phone: text(p.phone || "", 50, false),
        ...(customer ? { brokerUid: uid, stage: "new", interactions: [] } : {}),
        createdAt: stamp(),
      });
    } else if (action === "customerSaleAccess") {
      need("customers.manage");
      if (typeof p.allowed !== "boolean") fail("Liberação inválida.");
      const customerRef = ref("customers", identifier(p.customerId));
      const snapshot = await meteredGet(tx, customerRef);
      if (!snapshot.exists) fail("Cliente não encontrado.", "not-found");
      set(customerRef, { allowSellerSelection:p.allowed, updatedAt:stamp() }, true);
    } else if (action === "customerStage") {
      need("customers.manage");
      const customerRef = ref("customers", identifier(p.customerId));
      const customerSnap = await meteredGet(tx, customerRef);
      if (!customerSnap.exists) fail("Cliente não encontrado.", "not-found");
      if (member.role === "broker" && customerSnap.get("brokerUid") !== uid)
        fail("Este cliente não pertence à sua carteira.", "permission-denied");
      const stage = one(p.stage, ["new", "contacted", "qualified", "visit_scheduled", "proposal", "converted", "inactive"]);
      set(customerRef, { stage, updatedAt: stamp() }, true);
    } else if (action === "customerInteraction") {
      need("customers.manage");
      const customerRef = ref("customers", identifier(p.customerId));
      const customerSnap = await meteredGet(tx, customerRef);
      if (!customerSnap.exists) fail("Cliente não encontrado.", "not-found");
      const customer = customerSnap.data();
      if (member.role === "broker" && customer.brokerUid !== uid)
        fail("Este cliente não pertence à sua carteira.", "permission-denied");
      const interactions = Array.isArray(customer.interactions) ? customer.interactions : [];
      if (interactions.length >= 100) fail("Este histórico atingiu o limite de 100 registros.");
      if (!Array.isArray(p.attachments) || p.attachments.length > 10)
        fail("Anexos inválidos.");
      const attachments = p.attachments.map((file) => ({
        id: identifier(file.id),
        name: text(file.name, 180),
        size: integer(file.size, 1, 20 * 1024 * 1024),
        type: one(file.type, ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]),
      }));
      const note = text(p.text || "", 3000, false);
      if (!note && !attachments.length) fail("Escreva uma observação ou anexe um arquivo.");
      const interaction = {
        id: identifier(p.interactionId),
        channel: one(p.channel, ["whatsapp", "phone", "in_person", "email", "note"]),
        text: note,
        attachments,
        actorUid: uid,
        actorName: text(member.name || req.auth.token.name || "Corretora", 120),
        date: now,
      };
      set(customerRef, { interactions: [...interactions, interaction], ...(interaction.channel === "whatsapp" && customer.stage === "new" ? { stage: "contacted" } : {}), updatedAt: stamp() }, true);
    } else if (action === "financeSupplier") {
      need("finance.manage");
      const name = text(p.name, 120);
      const phone = text(p.phone || "", 50, false);
      const email = text(p.email || "", 254, false);
      const supplierRef = ref("suppliers", commandId || undefined);
      createdSupplierId = supplierRef.id;
      set(supplierRef, { name, email, phone, createdAt: stamp() });
    } else if (action === "entry") {
      need("finance.manage");
      const due = text(p.due, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || isNaN(Date.parse(due)))
        fail("Data inválida.");
      const supplierId = p.supplierId ? identifier(p.supplierId) : "";
      let supplierName = "";
      if (supplierId) {
        const supplierSnap = await meteredGet(tx, ref("suppliers", supplierId));
        if (!supplierSnap.exists) fail("Fornecedor não encontrado.", "not-found");
        supplierName = text(supplierSnap.get("name"), 120);
      }
      set(ref("entries", commandId || undefined), {
        description: text(p.description, 200),
        amount: integer(p.amount, 1, 1e11),
        due,
        kind: one(p.kind, ["income", "expense"]),
        category: one(p.category, ["fixed", "variable"]),
        status: one(p.status, ["paid", "planned"]),
        ...(p.method ? { method:one(p.method, paymentChoices([], settings).map(row => row.id)) } : {}),
        ...(supplierId ? { supplierId, supplierName } : {}),
        createdAt: stamp(),
      });
    } else if (action === "settle") {
      need("finance.manage");
      const er = ref("entries", identifier(p.id)),
        es = await meteredGet(tx, er);
      if (!es.exists) fail("Lançamento não encontrado.");
      if (!enabledModules.has("finance") && es.data().kind !== "expense") fail("Financeiro desativado.", "failed-precondition");
      if (es.data().status === "paid") return { alreadyPaid: true };
      set(er, { status: "paid", paidAt: stamp(), paidBy: uid,
        ...(p.method ? { method:one(p.method, paymentChoices([], settings).map(row => row.id)) } : {}) }, true);
    } else if (action === "websiteSettings") {
      need("website.manage");
      let site;
      try {
        site = validateStorefront(p);
      } catch (e) {
        fail(e.message);
      }
      const path = publicPath(tid, settings),
        route = db.doc(`publicStoreRoutes/${routeKey(path)}`);
      const existing = await meteredGet(tx, route);
      if (existing.exists && existing.data().tenantId !== tid)
        fail("Endereço já utilizado.");
      set(tenant, { publicSite: site }, true);
      set(route, { tenantId: tid });
    } else if (action === "companyLogo") {
      if (member.role !== "owner")
        fail("Apenas o proprietário pode alterar a logo da loja.", "permission-denied");
      const logoId = p.logoId ? identifier(p.logoId) : "";
      if (logoId && !/^[a-f0-9-]{36}$/i.test(logoId))
        fail("Identificador da logo inválido.");
      set(tenant, { logoId }, true);
    } else if (action === "cashPolicy") {
      if (member.role !== "owner") fail("Apenas o proprietário pode configurar o caixa.", "permission-denied");
      if (typeof p.cashRegisterRequired !== "boolean") fail("Configuração inválida.", "invalid-argument");
      set(tenant, { cashRegisterRequired:p.cashRegisterRequired, cashPolicyVersion:FieldValue.increment(1) }, true);
    } else if (action === "stockPolicy") {
      if (member.role !== "owner") fail("Apenas o proprietário pode configurar o estoque.", "permission-denied");
      if (typeof p.allowNegativeStock !== "boolean") fail("Configuração de estoque inválida.", "invalid-argument");
      set(tenant, { allowNegativeStock: p.allowNegativeStock }, true);
    } else if (action === "settings") {
      if (member.role !== "owner")
        fail(
          "Apenas o proprietário pode configurar a loja.",
          "permission-denied",
        );
      let stockEntryReasons;
      if (p.stockEntryReasons !== undefined) {
        try { stockEntryReasons = validateStockEntryReasons(p.stockEntryReasons); } catch (error) { fail(error.message); }
      }
      let paymentMethods = settings.paymentMethods;
      if (p.paymentMethods !== undefined) {
        try { paymentMethods = validatePaymentMethods(p.paymentMethods); } catch (error) { fail(error.message); }
      }
      const saleGroupPageSize = p.saleGroupPageSize === undefined ? (settings.saleGroupPageSize || 20) : integer(p.saleGroupPageSize, 1, 100);
      for (const key of ["sellerViewAllSales","sellerEditAllSales"])
        if (p[key] !== undefined && typeof p[key] !== "boolean") fail("Permissão de vendas inválida.");
      const salePageSize = p.salePageSize === undefined ? (settings.salePageSize || 20) : integer(p.salePageSize, 1, 100);
      const currency = one(p.currency, ["BRL", "USD", "EUR"]);
      const sectors = selectedCatalogValues(p.sectors, ACTIVE_INDUSTRIES, settings.sectors || (settings.sector === "distributor" ? ["distributor"] : settings.sector === "snack" ? ["snack_bar"] : ["independent_seller"]));
      if (!sectors.length) fail("Selecione pelo menos um segmento disponível.");
      const enabledModules = compatibleModules(p.modules, sectors, effectiveModulesForSettings(settings).filter(id => compatibleModulesForSectors(sectors).includes(id)), p.moduleSelectionVersion);
      const cashModuleChanged = cashModuleEnabled(settings) !== enabledModules.includes("cash_sessions");
      if (cashModuleChanged && !enabledModules.includes("cash_sessions")) {
        const currentCash = await meteredGet(tx, tenant.collection("cashRegister").doc("current"));
        if (currentCash.data()?.status === "open") fail("Feche o caixa antes de desativar este módulo.", "failed-precondition");
      }
      if (!enabledModules.length) fail("Mantenha pelo menos um módulo ativo.");
      const wasTransport = (settings.sectors || []).includes("public_transport");
      if (sectors.includes("public_transport") !== wasTransport) fail("O segmento de transporte exige solicitação e aprovação próprias.", "permission-denied");
      const transportProfile = sectors.includes("public_transport") ? normalizeTransportProfile(p.transportProfile || settings.transportProfile, text(p.name || settings.name, 120)) : null;
      if (transportProfile && settings.transportProfile?.customerType && transportProfile.customerType !== settings.transportProfile.customerType) fail("A alteração do tipo de cliente exige nova aprovação.", "permission-denied");
      if (transportProfile && transportProfile.customerType !== "operator" && enabledModules.includes("maintenance")) fail("Manutenção de frota é exclusiva do perfil operador.");
      if (transportProfile && !enabledModules.some(id => id.startsWith("transport_") || id === "maintenance")) fail("Mantenha pelo menos um módulo operacional do transporte ativo.");
      if (p.allowAnonymousCardPayments !== undefined && typeof p.allowAnonymousCardPayments !== "boolean")
        fail("Configuração de cartões sem identificação inválida.");
      if (p.tablesEnabled !== undefined && typeof p.tablesEnabled !== "boolean")
        fail("Configuração de mesas inválida.");
      if (p.allowNegativeStock !== undefined && typeof p.allowNegativeStock !== "boolean")
        fail("Configuração de estoque inválida.");
      if (p.allowUninvoicedPurchases !== undefined && typeof p.allowUninvoicedPurchases !== "boolean")
        fail("Configuração de compras sem nota inválida.");
      if (p.requireVoiceProfile !== undefined && typeof p.requireVoiceProfile !== "boolean")
        fail("Configuração de voz inválida.");
      const allowNegativeStock = enabledModules.includes("stock") && (p.allowNegativeStock === undefined
        ? settings.allowNegativeStock === true
        : p.allowNegativeStock);
      let themeSettings = {};
      if (p.appearanceThemes !== undefined) {
        try {
          const themes = validateCompanyThemes(p.appearanceThemes, p.appearanceThemeId, p.appearanceDefaultMode);
          themeSettings = { appearanceThemes:themes, appearanceThemeId:p.appearanceThemeId, appearanceDefaultMode:p.appearanceDefaultMode };
        } catch (error) { fail(error.message); }
      }
      const clearBackground = p.clearBackground === true || p.clearBackground === "on";
      const selectedColors = themeSettings.appearanceThemes?.[themeSettings.appearanceThemeId]?.[themeSettings.appearanceDefaultMode];
      const backgroundColor = clearBackground ? "" : selectedColors?.background || text(p.backgroundColor ?? settings.backgroundColor ?? "", 7, false);
      const accentColor = clearBackground ? "" : selectedColors?.accent || text(p.accentColor ?? settings.accentColor ?? "", 7, false);
      if ((backgroundColor && !/^#[0-9a-f]{6}$/i.test(backgroundColor)) ||
          (accentColor && !/^#[0-9a-f]{6}$/i.test(accentColor)))
        fail("Informe cores válidas no formato hexadecimal.");
      const fontFamily = one(p.fontFamily || settings.fontFamily || "system", ["system", "classic", "friendly", "clean"]);
      const accessibilityProfile = one(p.accessibilityProfile || settings.accessibilityProfile || "standard", ["standard", "protanopia", "deuteranopia", "tritanopia", "achromatopsia", "high-contrast"]);
      // O formulário omite salePolicy quando o módulo de vendas está desativado.
      const salePolicy = one(p.salePolicy || settings.salePolicy || "automatic", ["automatic", "approval"]);
      if (currency !== settings.currency) {
        const q = await meteredGet(tx, tenant.collection("entries").limit(1));
        const products = await meteredGet(
          tx,
          tenant.collection("products").limit(1),
        );
        if (!q.empty || !products.empty)
          fail(
            "Moeda bloqueada após o primeiro produto ou lançamento financeiro.",
          );
      }
      const current = storeAccess(tid, settings),
        next = {
          ...settings,
          accountSlug: slug(p.accountSlug || current.accountSlug),
          storeSlug: slug(p.storeSlug || current.storeSlug),
        };
      const path = publicPath(tid, next),
        route = db.doc(`publicStoreRoutes/${routeKey(path)}`);
      const existing = await meteredGet(tx, route);
      if (existing.exists && existing.data().tenantId !== tid)
        fail("Endereço público já utilizado.");
      set(route, { tenantId: tid });
      if (publicPath(tid, settings) !== path) {
        tx.delete(
          db.doc(`publicStoreRoutes/${routeKey(publicPath(tid, settings))}`),
        );
        writes++;
      }
      set(
        tenant,
        {
          accountSlug: next.accountSlug,
          storeSlug: next.storeSlug,
          name: text(p.name),
          sector: sectors[0] === "distributor" ? "distributor" : sectors[0] === "snack_bar" ? "snack" : "other",
          sectors,
          enabledModules,
          moduleSelectionVersion: 2,
          ...(cashModuleChanged ? { cashPolicyVersion: FieldValue.increment(1) } : {}),
          transportProfile: transportProfile || FieldValue.delete(),
          currency,
          backgroundColor,
          accentColor,
          ...themeSettings,
          ...(clearBackground ? { appearanceThemes:FieldValue.delete(), appearanceThemeId:FieldValue.delete(), appearanceDefaultMode:FieldValue.delete() } : {}),
          fontFamily,
          accessibilityProfile,
          location: text(p.location || "", 300, false),
          website: text(p.website || "", 300, false),
          salePolicy,
          ...(p.tablesEnabled === undefined ? {} : { tablesEnabled:p.tablesEnabled === true }),
          ...(paymentMethods ? { paymentMethods } : {}),
          ...(stockEntryReasons ? { stockEntryReasons } : {}),
          salePageSize, saleGroupPageSize,
          allowAnonymousCardPayments:p.allowAnonymousCardPayments ?? (settings.allowAnonymousCardPayments === true),
          sellerViewAllSales:p.sellerViewAllSales ?? (settings.sellerViewAllSales === true),
          sellerEditAllSales:p.sellerEditAllSales ?? (settings.sellerEditAllSales === true),
          allowNegativeStock,
          allowUninvoicedPurchases: p.allowUninvoicedPurchases === undefined
            ? settings.allowUninvoicedPurchases !== false
            : p.allowUninvoicedPurchases,
          requireVoiceProfile: p.requireVoiceProfile === true,
          ...(typeof p.promoteOnOrbita === "boolean" ? {
            sponsorPromotionEnabled: p.promoteOnOrbita,
            sponsorPromotionUntil: p.promoteOnOrbita ? Timestamp.fromMillis(sponsorPromotion.until) : FieldValue.delete(),
          } : {}),
        },
        true,
      );
    } else if (action === "voiceProfile") {
      const profileRef = tenant.collection("members").doc(uid);
      if (p.remove === true) {
        set(profileRef, { voiceProfile: FieldValue.delete() }, true);
        const previousConsent = member.voiceConsent || {};
        if (p.revokeConsent === true) {
          set(profileRef, {
            voiceConsent: {
              ...previousConsent,
              status: "revoked",
              revokedAt: stamp(),
              updatedAt: stamp(),
            },
          }, true);
        } else if (p.storage === "device" && previousConsent.status === "accepted") {
          set(profileRef, {
            voiceConsent: { ...previousConsent, storage: "device", updatedAt: stamp() },
          }, true);
        }
      } else {
        const profile = p.profile;
        if (!profile || profile.storage !== "cloud" || profile.termsVersion !== "voice-profile-v1" || typeof profile.termsAcceptedAt !== "string")
          fail("O aceite dos termos do perfil de voz é obrigatório.", "failed-precondition");
        if (!Array.isArray(profile.embeddings) || profile.embeddings.length < 2 || profile.embeddings.length > 5)
          fail("O perfil precisa conter de duas a cinco amostras de voz.", "invalid-argument");
        const embeddings = profile.embeddings.map((embedding) => {
          if (!Array.isArray(embedding) || embedding.length !== 192 ||
              embedding.some((value) => typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1.5))
            fail("A amostra do perfil de voz é inválida.", "invalid-argument");
          return embedding;
        });
        set(profileRef, {
          voiceProfile: {
            storage: "cloud",
            embeddings,
            model: text(profile.model || "", 100),
            termsVersion: "voice-profile-v1",
            termsAcceptedAt: stamp(),
            updatedAt: stamp(),
          },
          voiceConsent: {
            status: "accepted",
            storage: "cloud",
            termsVersion: "voice-profile-v1",
            acceptedAt: member.voiceConsent?.status === "accepted" && member.voiceConsent?.termsVersion === "voice-profile-v1"
              ? member.voiceConsent.acceptedAt
              : stamp(),
            updatedAt: stamp(),
          },
        }, true);
      }
    } else if (action === "voiceConsent") {
      const profileRef = tenant.collection("members").doc(uid);
      if (p.accepted === true) {
        if (p.termsVersion !== "voice-profile-v1" || !["device", "cloud"].includes(p.storage))
          fail("O aceite dos termos do perfil de voz é inválido.", "failed-precondition");
        set(profileRef, {
          voiceConsent: {
            status: "accepted",
            storage: p.storage,
            termsVersion: "voice-profile-v1",
            acceptedAt: stamp(),
            updatedAt: stamp(),
          },
        }, true);
      } else if (p.revoked === true) {
        const previousConsent = member.voiceConsent || {};
        set(profileRef, {
          voiceConsent: {
            ...previousConsent,
            status: "revoked",
            revokedAt: stamp(),
            updatedAt: stamp(),
          },
        }, true);
      } else fail("Informe se o aceite foi concedido ou revogado.", "invalid-argument");
    } else fail("Comando desconhecido.");
    const auditDetail = action === "employee" ? { targetUid:employeeUid, role:p.role, permissions:[...new Set(p.permissions)], active:p.active === true }
      : action === "inventoryCount" ? { productId:p.productId, counted:p.counted, kind:p.kind, reason:p.reason }
      : action === "product" ? { productId:p.id || "", name:p.name, ...(p.openingInventory ? { counted:p.openingInventory.counted, reason:p.openingInventory.reason } : {}) }
      : action === "movement" ? { productId:p.productId, reason:p.reason }
      : ["saleEdit", "saleCancel"].includes(action) ? { saleId:p.saleId, reason:p.reason || "", ...(action === "saleEdit" ? { paymentsSubmitted:p.payments !== undefined } : {}) }
      : action === "sale" ? { saleId:p.requestId }
      : {};
    set(ref("audit"), { action, actorUid: uid, date: now, detail:auditDetail, createdAt: stamp() });
    tx.set(
      ref("metrics", "usage"),
      {
        commands: FieldValue.increment(1),
        writes: FieldValue.increment(writes),
        updatedAt: stamp(),
      },
      { merge: true },
    );
    tx.set(tenant, { workspaceRevision: FieldValue.increment(1) }, { merge: true });
    if (action === "settings" || action === "stockPolicy" || action === "cashPolicy" || action === "companyLogo")
      tx.set(db.doc(`users/${uid}`), { ownedRevision: FieldValue.increment(1) }, { merge: true });
    meter.firestoreWrites += writes + 2 + (action === "settings" || action === "stockPolicy" || action === "cashPolicy" || action === "companyLogo" ? 1 : 0);
    const result = { ok: true, employeeCreated, ...(createdSupplierId ? { supplierId: createdSupplierId } : {}) };
    if (commandReceipt) {
      tx.create(commandReceipt, { hash: commandHash, result, actorUid: uid, ...(productRecovery?{productRecovery}:{}), createdAt: stamp() });
      meter.firestoreWrites++;
    }
    return result;
  });
}
const publicImageHosts = new Set(["images.openfoodfacts.org", "static.openfoodfacts.org"]);
function validateProductImageSource(value) {
  if (!value) return "";
  let source;
  try { source = new URL(String(value)); } catch { fail("A fonte da imagem do produto é inválida."); }
  if (
    source.protocol !== "https:" ||
    source.hostname !== "world.openfoodfacts.org" ||
    source.username ||
    source.password ||
    source.port ||
    source.search ||
    source.hash ||
    !/^\/(?:|product\/\d{6,20})$/.test(source.pathname)
  ) fail("A fonte da imagem deve ser uma página válida do Open Food Facts.");
  return source.toString();
}
function publicProductImageUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch { return null; }
  if (
    url.protocol !== "https:" ||
    !publicImageHosts.has(url.hostname.toLowerCase()) ||
    url.username ||
    url.password ||
    url.port
  ) return null;
  return url;
}
async function checkProductImageAccess(req, permission = "products.write") {
  const uid = uidOf(req);
  const tenantId = identifier(req.data?.tenantId);
  const [tenant, member] = await Promise.all([
    db.doc("tenants/" + tenantId).get(),
    db.doc("tenants/" + tenantId + "/members/" + uid).get(),
  ]);
  if (!tenant.exists || tenant.get("archived") === true) fail("Estabelecimento não encontrado.", "not-found");
  if (!member.exists || !allowed(member.data(), permission)) fail("Sem permissão para gerenciar imagens dos produtos.", "permission-denied");
  return { tenantId };
}
const productImageSearchCache = new Map();
const productImageSearchCacheTtlMs = 5 * 60 * 1000;
function relaxedProductImageSearchTerms(query) {
  return String(query || "")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:ml|l|kg|g|unidades?|un)\b/gi, " ")
    .replace(/\b(?:refrigerante|bebida|bebidas|original|tradicional|lata|garrafa|garrafas|pet|vidro|produto)\b/gi, " ")
    .replace(/[,:;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
async function requestOpenFoodFactsProducts(searchTerms, page, headers) {
  const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  url.searchParams.set("search_terms", searchTerms);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", "8");
  url.searchParams.set("page", String(page));
  url.searchParams.set("fields", "product_name,product_name_pt,brands,quantity,code,categories_tags,image_front_small_url,image_front_url");
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  if (!response.ok) {
    const error = new Error("Open Food Facts HTTP " + response.status);
    error.status = response.status;
    error.retryAfter = response.headers.get("retry-after") || "";
    throw error;
  }
  try {
    return await response.json();
  } catch (cause) {
    const error = new Error("Open Food Facts returned invalid JSON");
    error.code = "INVALID_JSON";
    error.cause = cause;
    throw error;
  }
}
function mapOpenFoodFactsProducts(body) {
  return (Array.isArray(body.products) ? body.products : [])
    .map((item) => {
      const image = publicProductImageUrl(item.image_front_small_url || item.image_front_url);
      if (!image) return null;
      return {
        name: text(item.product_name_pt || item.product_name || "Produto sem nome", 180, false),
        brand: text(item.brands || "", 100, false),
        quantity: text(item.quantity || "", 80, false),
        barcode: text(item.code || "", 40, false),
        categories: Array.isArray(item.categories_tags) ? item.categories_tags.slice(0, 20).map((tag) => text(tag, 80, false)) : [],
        imageUrl: image.toString(),
        productUrl: /^\d{6,20}$/.test(String(item.code || "")) ? `https://world.openfoodfacts.org/product/${encodeURIComponent(item.code)}` : "",
        source: "Open Food Facts",
      };
    })
    .filter(Boolean);
}
export const searchProductImages = onCall({ timeoutSeconds: 30 }, async (req) => {
  await checkProductImageAccess(req);
  const query = String(req.data?.query || "").trim().slice(0, 180);
  const page = Math.min(12, Math.max(1, Number(req.data?.page) || 1));
  if (query.length < 3) fail("Informe o nome completo do produto para pesquisar.");
  const cacheKey = query.toLocaleLowerCase("pt-BR") + "|" + page;
  const cached = productImageSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < productImageSearchCacheTtlMs) return cached.value;
  const headers = {
    "Accept": "application/json",
    "User-Agent": "Orbita/0.34.8 (https://github.com/lincomdistribuidora/comercio-cloud)",
  };
  const relaxed = page === 1 ? relaxedProductImageSearchTerms(query) : "";
  const searchTerms = [query];
  if (relaxed && relaxed.length >= 3 && relaxed.toLocaleLowerCase("pt-BR") !== query.toLocaleLowerCase("pt-BR"))
    searchTerms.push(relaxed);
  for (let index = 0; index < searchTerms.length; index += 1) {
    const terms = searchTerms[index];
    let body;
    try {
      body = await requestOpenFoodFactsProducts(terms, page, headers);
    } catch (error) {
      console.warn("searchProductImages: upstream request failed", {
        name: error?.name || "Error",
        code: error?.code || error?.cause?.code || "",
        status: error?.status || 0,
        retryAfter: error?.retryAfter || "",
        message: error?.message || String(error),
      });
      if (error?.status === 429 || error?.status === 503)
        fail("O Open Food Facts está limitando ou indisponível temporariamente. Aguarde alguns minutos ou anexe a imagem manualmente.", "unavailable");
      if (error?.code === "INVALID_JSON")
        fail("A fonte pública de imagens retornou uma resposta inválida. Tente novamente mais tarde.", "unavailable");
      fail("Não foi possível conectar à fonte pública de imagens. Confira a conexão do emulador e tente novamente.", "unavailable");
    }
    const results = mapOpenFoodFactsProducts(body);
    if (results.length || index === searchTerms.length - 1) {
      const value = { page, total: Math.max(0, Number(body.count) || 0), results, searchTerms: terms };
      productImageSearchCache.set(cacheKey, { savedAt: Date.now(), value });
      if (productImageSearchCache.size > 200) {
        const oldestKey = productImageSearchCache.keys().next().value;
        productImageSearchCache.delete(oldestKey);
      }
      return value;
    }
  }
  return { page, total: 0, results: [], searchTerms: query };
});
export const importProductImage = onCall({ timeoutSeconds: 20, memory: "256MiB" }, async (req) => {
  const { tenantId } = await checkProductImageAccess(req);
  const url = publicProductImageUrl(req.data?.url);
  if (!url) fail("A imagem selecionada não pertence a uma fonte permitida.");
  let response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": "Orbita/0.34.8 (https://github.com/lincomdistribuidora/comercio-cloud)" },
      signal: AbortSignal.timeout(10000),
    });
  } catch { fail("Não foi possível baixar a imagem selecionada.", "unavailable"); }
  const finalUrl = publicProductImageUrl(response.url);
  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!response.ok || !finalUrl || !["image/jpeg", "image/png", "image/webp"].includes(type))
    fail("A fonte não retornou uma imagem PNG, JPEG ou WebP válida.");
  const length = Number(response.headers.get("content-length") || 0);
  if (length > 5 * 1024 * 1024) fail("A imagem selecionada excede 5 MB.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) fail("A imagem selecionada excede 5 MB.");
  const id = randomUUID();
  const path = `tenants/${tenantId}/private/products/${id}`;
  await getStorage().bucket().file(path).save(bytes, {
    resumable: false,
    metadata: {
      contentType: type,
      metadata: { tenantId, id, category: "products", name: "open-food-facts" },
    },
  });
  return { id, type, size: bytes.length };
});
export const recruitment = onCall({ timeoutSeconds: 120 }, (req) => observed(db, (request, meter) => handleRecruitment(db, request, meter), req));
export const command = onCall((req) => observed(db, handleCommand, req));
export const workspace = onCall((req) =>
  observed(db, (req, meter) => workspaceSnapshot(db, req, meter), req),
);
export const publicStore = onCall(instagramOptions, (req) =>
  observed(
    db,
    (req, meter) =>
      readPublicStore(db, req.data?.path, publicInstagramService(), meter),
    req,
  ),
);
export const tenantUsage = onCall((req) => usageReport(db, req));
/** Visão global privada: somente operadores autorizados podem consultar os estabelecimentos. */
export const platformUsage = onCall(async (req) => {
  uidOf(req);
  if (!isPlatformOperator(req.auth.token))
    fail("Acesso exclusivo do operador da plataforma.", "permission-denied");
  const tenants = await db.collection("tenants").limit(500).get();
  const asDate = (value) => {
    if (!value) return null;
    if (typeof value.toDate === "function") return value.toDate();
    if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  return Promise.all(tenants.docs.map(async (t) => {
    const data = t.data();
    const billing = data.billing || data.subscription || {};
    const dueAtValue = billing.dueAt || data.billingDueAt || data.subscriptionDueAt || null;
    const status = subscriptionBillingStatus({ plan: data.plan || "free", billingStatus: billing.status, dueAt: dueAtValue, billing });
    const owner = data.ownerUid
      ? await getAuth().getUser(data.ownerUid).catch(() => null)
      : null;
    const [usageMonth, metrics] = await Promise.all([
      t.ref.collection("usageMonths").doc(new Date().toISOString().slice(0, 7)).get(),
      t.ref.collection("metrics").doc("usage").get(),
    ]);
    return {
      id: t.id,
      name: data.name || "Estabelecimento sem nome",
      plan: data.plan || "free",
      ownerUid: data.ownerUid || "",
      ownerEmail: owner?.email || "",
      createdAt: asDate(data.createdAt)?.toISOString() || null,
      dueAt: asDate(dueAtValue)?.toISOString() || null,
      daysOverdue: status.daysOverdue,
      billingStatus: status.status,
      archived: data.archived === true,
      usageMonth: usageMonth.data() || {},
      ...(metrics.data() || {}),
    };
  }));
});


/** Gerenciamento destrutivo de dados: proprietário validado no servidor, nunca pelo payload. */
export const tenantData = onCall((req) =>
  observed(db, (req, meter) => manageTenantData(db, req, meter), req),
);


/** Preços de consumo definidos pelo operador e consultados pelo proprietário do tenant. */
export const usagePricingConfig = onCall((req) => readUsagePricingConfig(db, req));


export { supportTickets } from "./support.js";
export { notificationCenter } from "./notifications.js";
export { industrySuggestions } from "./industrySuggestions.js";
export { paymentAdministration } from "./paymentAdministration.js";
export { billingAdministration, billingCycle, partnerTestTrialCycle } from "./billingAdministration.js";
export { qualityManagement } from "./qualityManagement.js";

/** Lista empresas que optaram pela divulgação e ainda têm patrocínio válido. */
export const getPublicSponsorCarousel = onCall({ region: "southamerica-east1", cors: true }, async (req) => {
  const requestedCursor = Number.isSafeInteger(req.data?.cursor) && req.data.cursor >= 0 ? req.data.cursor : 0;
  const pageSize = 12;
  const now = Date.now();
  const snapshot = await db.collection("tenants").where("sponsorPromotionEnabled", "==", true).get();
  const candidates = snapshot.docs.filter((doc) => {
    const data = doc.data();
    const until = data.sponsorPromotionUntil;
    const untilMillis = typeof until?.toMillis === "function"
      ? until.toMillis()
      : typeof until?.seconds === "number"
        ? until.seconds * 1000
        : Number(until || 0);
    // A validade é gravada pelo servidor somente após validar um patrocínio.
    // Reconsultar sponsorPayments aqui causava divergência entre a opção salva
    // e a vitrine pública para pagamentos legados já reconhecidos na ativação.
    return !data.archived && Boolean(data.logoId) && Boolean(data.ownerUid) &&
      data.sponsorPromotionEnabled === true && untilMillis > now;
  });
  const active = candidates
    .map((doc) => ({
      id: doc.id,
      name: doc.get("name") || "Empresa parceira",
      logoId: doc.get("logoId"),
      location: doc.get("location") || "",
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
  const selected = active.slice(requestedCursor, requestedCursor + pageSize);
  const items = await Promise.all(selected.map(async (item) => {
    try {
      const file = getStorage().bucket().file(`tenants/${item.id}/public/logo/${item.logoId}`);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [logoUrl] = await file.getSignedUrl({ action: "read", expires: Date.now() + 60 * 60 * 1000 });
      return { ...item, logoUrl };
    } catch (error) {
      console.warn("Could not sign sponsored company logo", { tenantId: item.id, message: error?.message });
      return null;
    }
  }));
  const visible = items.filter(Boolean);
  const next = requestedCursor + selected.length;
  return { items: visible, total: active.length, nextCursor: next < active.length ? next : null };
});

export { createSponsorPix, createSponsorPixTest, getSponsorPaymentStatus, getSponsorPayments, sponsorPaymentWebhook, getSponsorPaymentConfig, setSponsorPaymentEnvironment, expireMonthlySponsorships } from "./sponsorPayments.js";


/** Catálogo público do parceiro: somente conteúdo editorial explicitamente publicado. */
export const partnerPublicCatalog = onCall(async req => {
  const code = req.data?.code;
  if (typeof code !== "string" || !/^[a-zA-Z0-9]{20}$/.test(code)) fail("Link de catálogo inválido.", "invalid-argument");
  const invite = await db.collection("partnerInvites").doc(code).get();
  if (!invite.exists || ["inactive_unpaid", "canceled_by_customer"].includes(invite.get("status"))) fail("Este catálogo não está disponível.", "not-found");
  const uid = invite.get("uid");
  const partner = await db.collection("partners").doc(uid).get();
  const catalog = partner.get("catalog");
  if (!partner.exists || !collaborationProfiles(partner.get("profiles")).commercial || !catalog || catalog.published !== true) fail("Este parceiro ainda não publicou seu catálogo.", "not-found");
  const contact = partner.get("contact") || {};
  return { name: text(contact.name || "Parceiro Órbita", 80), phone: catalog.showPhone === true ? (contact.phone || "") : "", headline: catalog.headline || "Conheça a Órbita", description: catalog.description || "", items: Array.isArray(catalog.items) ? catalog.items.slice(0, 8) : [] };
});


