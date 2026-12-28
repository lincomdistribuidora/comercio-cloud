import { expandLegacyModules } from "./domain/industryCatalog.js";
import {isTransportOperationalAction,handleTransportOperational} from "./transportOperationalManagement.js";
import {DEFAULT_OPER_CONFIG,classifyPrefix} from "./domain/transportOperationalRules.js";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue, FieldPath } from "firebase-admin/firestore";
import { digest } from "./domain/transportPlanningRules.js";
import { isTransportScaleAction, handleTransportScale } from "./transportScaleManagement.js";
import { isTransportPlanningDataAction, handleTransportPlanningData } from "./transportPlanningData.js";
import { isPlatformOperator } from "./domain/platformOperator.js";

const BASE_MODULES = ["quality", "suppliers", "finance", "website", "cash_sessions", "expenses", "communication"];
const FEATURE_MODULES = [
  "transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops",
  "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications",
  "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal",
];
const DEFAULT_FEATURES = {
  authority: ["transport_planning", "transport_scheduling", "transport_traffic_admin", "transport_staff", "transport_fleet", "transport_communications"],
  union: ["transport_staff", "transport_communications"],
  operator: [...FEATURE_MODULES],
};
const MODULE_PERMISSIONS = {
  recruitment: ["recruitment.manage", "people_development.manage"],
  transport: [],
  transport_planning: ["transport.plan"],
  transport_video: ["transport.video", "transport.video.request"], transport_legal: ["transport.legal"],
  transport_scheduling: ["transport.shifts"],
  transport_workpoints: ["transport.attendance"],
  transport_traffic_ops: ["transport.operations"],
  transport_traffic_admin: ["transport.admin"],
  transport_staff: ["transport.staff", "employees.manage"],
  transport_fleet: ["transport.fleet"],
  maintenance: ["transport.maintenance"],
  transport_communications: ["transport.communicate"],
  transport_inspector_portal: ["transport.operations", "transport.attendance"],
  transport_driver_portal: ["transport.shifts", "transport.attendance"],
  transport_collector_portal: ["transport.shifts", "transport.attendance"],
  quality: [], suppliers: [], finance: ["finance.manage"], cash_sessions: ["finance.manage"], expenses: ["finance.manage"], website: ["website.manage"],
};
function selectedModules(value, customerType, allowLegacyFallback = false) {
  const type = TYPES.has(customerType) ? customerType : "operator";
  const allowed = new Set([...BASE_MODULES, ...FEATURE_MODULES, "transport", "recruitment"]);
  const requested = Array.isArray(value) ? value.filter((module) => typeof module === "string" && allowed.has(module)) : [];
  const selected = new Set(requested);
  const hasFeature = FEATURE_MODULES.some((module) => selected.has(module));
  if (!hasFeature) {
    if (Array.isArray(value) && !allowLegacyFallback) fail("Selecione ao menos um módulo do transporte para solicitar acesso.");
    BASE_MODULES.forEach((module) => selected.add(module));
    (DEFAULT_FEATURES[type] || DEFAULT_FEATURES.operator).forEach((module) => selected.add(module));
  }
  if (type !== "operator") selected.delete("maintenance");
  selected.add("transport");
  return [...selected];
}
function effectiveTransportModules(tenant) {
  const selected = new Set(Array.isArray(tenant.enabledModules) ? tenant.enabledModules : []);
  const hasFeature = FEATURE_MODULES.some((module) => selected.has(module));
  if (selected.has("transport") && !hasFeature) {
    BASE_MODULES.forEach((module) => selected.add(module));
    (DEFAULT_FEATURES[tenant.transportProfile?.customerType] || DEFAULT_FEATURES.operator).forEach((module) => selected.add(module));
  }
  return selected;
}
function permissionsForModules(modules) {
  return [...new Set(modules.flatMap((module) => MODULE_PERMISSIONS[module] || []))];
}
const TYPES = new Set(["authority", "union", "operator"]);
const COLLECTIONS = new Set(["lines", "lineVersions", "departments", "vehicleTypes", "vehicles", "dayTypes", "employees", "shifts", "operations", "attendance", "settings"]);
const FIELDS = {
  lines: ["code", "name", "routeType", "circularMode", "vehicleTypeId", "dayTypeIds", "startDate", "endDate", "routeKml", "routeCoordinates", "notes", "status", "sourceLineId", "published", "version"],
  departments: ["name", "acronym", "description", "parentId", "active"],
  lineVersions: ["lineId", "code", "name", "routeType", "circularMode", "vehicleTypeId", "dayTypeIds", "startDate", "endDate", "routeKml", "routeCoordinates", "notes", "status", "sourceLineId", "published", "version", "supersededAt"],
  vehicleTypes: ["name", "category", "seats", "airConditioned", "accessible", "active"],
  vehicles: ["prefix", "vehicleTypeId", "plate", "status", "companyName", "maintenanceDue", "notes"],
  dayTypes: ["code", "name", "weekdays", "active"],
  employees: ["name", "role", "phone", "email", "active", "employeeCode", "departmentId"],
  shifts: ["serviceDate", "dayTypeId", "lineId", "vehicleTypeId", "vehicleId", "vehicleLabel", "employeeId", "employeeName", "role", "status", "departureTime", "terminal", "notes"],
  attendance: ["serviceDate", "time", "employeeId", "employeeName", "eventType", "location", "notes"],
  operations: ["serviceDate", "lineId", "vehicleLabel", "employeeName", "location", "eventType", "occurredAt", "notes", "status"],
  settings: ["dispatcherReminderMinutes", "terminalReminderMinutes", "whatsappMessage", "attendanceEnabled", "driverPortalEnabled"],
};
const MAX_TEXT = 700000;

function fail(message, code = "failed-precondition") { throw new HttpsError(code, message); }
function authUid(req) {
  const uid = req.auth?.uid;
  if (!uid) fail("Entre na sua conta para continuar.", "unauthenticated");
  return uid;
}
function safeText(value, max = 240) {
  return typeof value === "string" ? value.replace(/\p{Cc}/gu, "").trim().slice(0, max) : "";
}
function normalizeProfile(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) value = {};
  const customerType = TYPES.has(value.customerType) ? value.customerType : "";
  const country = typeof value.country === "string" ? safeText(value.country, 80) : "Brasil";
  const state = typeof value.state === "string" ? safeText(value.state, 80) : (country === "Brasil" ? "Espírito Santo" : "");
  const city = safeText(value.city, 100);
  let organizationName = safeText(value.organizationName, 120);
  const isEs = country.trim().toLocaleLowerCase("pt-BR") === "brasil"
    && state.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").trim().toLocaleLowerCase("pt-BR") === "espirito santo";
  if (isEs && customerType === "authority" && !organizationName) organizationName = "CETURB";
  if (isEs && customerType === "union" && !organizationName) organizationName = "GVBUS";
  return { customerType, country, state, city, organizationName };
}

function recordsFor(tenantRef, kind, id) {
  if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return Promise.resolve(null);
  return tenantRef.collection("transportData").doc(kind).collection("records").doc(id).get();
}

export const transportEnrollment = onCall({ region: "southamerica-east1", cors: true }, async (req) => {
  const uid = authUid(req);
  if (req.auth.token.orbitaEmployee === true) fail("Acesso restrito à conta do proprietário.", "permission-denied");
  const action = req.data?.action;
  if (action === "submit") {
    const name = safeText(req.data?.name, 120);
    const profile = normalizeProfile(req.data?.profile);
    const requestedModules = req.data?.moduleSelectionVersion === 2 || !Array.isArray(req.data?.modules) ? req.data?.modules : expandLegacyModules(req.data.modules, ["public_transport"]);
    const modules = selectedModules(requestedModules, profile.customerType);
    profile.organizationName = name;
    if (name.length < 2) fail("Informe o nome da organização.");
    if (!profile.customerType) fail("Selecione se você representa um Órgão Gestor, Sindicato ou Empresa.");
    if ((profile.customerType === "authority" || profile.customerType === "union") && !profile.organizationName)
      fail("Informe o nome do órgão ou sindicato.");
    const parentTenantId = req.data?.parentTenantId || null;
    if (parentTenantId !== null && (typeof parentTenantId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(parentTenantId))) fail("Empresa matriz inválida.");
    const ref = getFirestore().doc(`transportApplications/${uid}`);
    await getFirestore().runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (snap.exists && snap.get("status") === "pending") fail("Já existe uma solicitação pendente nesta conta. Aguarde a decisão antes de enviar outra.");
      if (parentTenantId) {
        const parent = await tx.get(getFirestore().doc(`tenants/${parentTenantId}`));
        if (parent.get("ownerUid") !== uid || parent.get("archived") === true || parent.get("parentTenantId") || !parent.get("sectors")?.includes("public_transport") || parent.get("transportProfile.customerType") !== profile.customerType) fail("Selecione uma matriz própria e ativa do mesmo perfil de transporte.","permission-denied");
      }
      tx.set(ref,{
      uid,
      parentTenantId,
      name,
      email: safeText(req.auth.token.email, 200),
      profile,
      modules,
      moduleSelectionVersion:2,
      status: "pending",
      submittedAt: FieldValue.serverTimestamp(),
      reviewedAt: null,
      tenantId: null,
      }, { merge: true });
    });
    return { status: "pending" };
  }
  if (action === "status") {
    const snap = await getFirestore().doc(`transportApplications/${uid}`).get();
    return snap.exists ? {
      status: snap.get("status"),
      organizationName: snap.get("profile.organizationName") || snap.get("name"),
      reviewedAt: snap.get("reviewedAt")?.toDate?.()?.toISOString?.() || null,
    } : { status: "none" };
  }
  if (action === "list") {
    if (!isPlatformOperator(req.auth?.token || {})) fail("Acesso exclusivo da administração da plataforma.", "permission-denied");
    const snaps = await getFirestore().collection("transportApplications").where("status", "==", "pending").limit(200).get();
    return { applications: snaps.docs.map((doc) => ({ id: doc.id, ...doc.data(), submittedAt: doc.get("submittedAt")?.toDate?.()?.toISOString?.() || null })) };
  }
  if (action === "decide") {
    if (!isPlatformOperator(req.auth?.token || {})) fail("Acesso exclusivo da administração da plataforma.", "permission-denied");
    const applicationUid = safeText(req.data?.uid, 128);
    const decision = req.data?.decision;
    if (!applicationUid || !["approve", "reject"].includes(decision)) fail("Decisão de aprovação inválida.");
    const appRef = getFirestore().doc(`transportApplications/${applicationUid}`);
    const tenantRef = getFirestore().collection("tenants").doc();
    await getFirestore().runTransaction(async (tx) => {
      const appSnap = await tx.get(appRef);
      if (!appSnap.exists || appSnap.get("status") !== "pending") fail("A solicitação não está mais pendente.");
      if (decision === "reject") {
        tx.update(appRef, { status: "rejected", reviewedAt: FieldValue.serverTimestamp(), reviewedBy: req.auth.uid });
        return;
      }
      const app = appSnap.data();
      const profileRef = getFirestore().doc(`users/${applicationUid}`);
      const profileSnap = await tx.get(profileRef);
      const ownedCount = Number(profileSnap.get("ownedCount")) || 0;
      const limits = await tx.get(getFirestore().doc("platformSettings/accountLimits"));
      const max = Number.isSafeInteger(limits.get("maxEstablishments")) ? Math.min(10000,Math.max(1,limits.get("maxEstablishments"))) : 1000;
      if (ownedCount >= max) fail("Limite de estabelecimentos atingido.","resource-exhausted");
      const sameName = await tx.get(getFirestore().collection("tenants").where("ownerUid","==",applicationUid));
      if (sameName.docs.some(doc => doc.get("archived") !== true && String(doc.get("name") || "").trim().toLowerCase() === app.name.toLowerCase())) fail("Já existe uma empresa ativa com esse nome.");
      let parent = null;
      if (app.parentTenantId) {
        parent = await tx.get(getFirestore().doc(`tenants/${app.parentTenantId}`));
        if (parent.get("ownerUid") !== applicationUid || parent.get("archived") === true || parent.get("parentTenantId") || !parent.get("sectors")?.includes("public_transport") || parent.get("transportProfile.customerType") !== app.profile.customerType) fail("A matriz deixou de estar disponível.","permission-denied");
      }
      const sectors = ["public_transport"];
      const enabledModules = selectedModules(app.moduleSelectionVersion === 2 ? app.modules : expandLegacyModules(app.modules, ["public_transport"]), app.profile?.customerType, true);
      const permissions = permissionsForModules(enabledModules);
      tx.create(tenantRef, {
        name: app.name,
        plan: "free",
        ownerUid: applicationUid,
        parentTenantId: app.parentTenantId || null,
        companyId: parent ? (parent.get("companyId") || parent.id) : tenantRef.id,
        sector: "other",
        sectors,
        enabledModules,
        moduleSelectionVersion: 2,
        transportProfile: app.profile,
        transportApproval: { status: "approved", approvedAt: FieldValue.serverTimestamp(), approvedBy: req.auth.uid },
        onboardingComplete: true,
        currency: "BRL",
        locale: "pt-BR",
        salePolicy: "automatic",
        allowNegativeStock: false,
        location: [app.profile.city, app.profile.state, app.profile.country].filter(Boolean).join(", "),
        website: "",
        publicSite: { enabled: false, headline: "", description: "", message: "", socials: [], posts: [] },
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(profileRef, { ownedCount: ownedCount + 1, ownedRevision: FieldValue.increment(1) }, { merge: true });
      tx.create(tenantRef.collection("members").doc(applicationUid), {
        uid: applicationUid, role: "owner", permissions, active: true,
        name: safeText(app.name, 120),
      });
      tx.create(getFirestore().doc(`users/${applicationUid}/tenants/${tenantRef.id}`), { name: app.name });
      tx.create(tenantRef.collection("metrics").doc("usage"), { commands: 1, writes: 5 });
      tx.update(appRef, {
        status: "approved", reviewedAt: FieldValue.serverTimestamp(), reviewedBy: req.auth.uid, tenantId: tenantRef.id,
      });
    });
    return { ok: true };
  }
  fail("Ação de acesso ao transporte inválida.");
});

export const transportManagement = onCall({ region: "southamerica-east1" }, async (req) => {
  const uid = authUid(req);
  const tenantId = safeText(req.data?.tenantId, 128);
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(tenantId)) fail("Identificador do estabelecimento inválido.", "invalid-argument");
  const action = req.data?.action;
  const tenantRef = getFirestore().doc(`tenants/${tenantId}`);
  const memberRef = tenantRef.collection("members").doc(uid);
  const [tenantSnap, memberSnap] = await Promise.all([tenantRef.get(), memberRef.get()]);
  if (!tenantSnap.exists || !memberSnap.exists || memberSnap.get("active") !== true)
    fail("Você não tem acesso a este estabelecimento.", "permission-denied");
  const tenant = tenantSnap.data();
  if (!Array.isArray(tenant.sectors) || !tenant.sectors.includes("public_transport") ||
      !Array.isArray(tenant.enabledModules) || !tenant.enabledModules.includes("transport"))
    fail("O módulo de transporte coletivo não está ativo.", "failed-precondition");
  const member = memberSnap.data();
  const legacyTransport = Array.isArray(tenant.enabledModules) && tenant.enabledModules.includes("transport")
    && !FEATURE_MODULES.some((module) => tenant.enabledModules.includes(module));
  const enabledModules = effectiveTransportModules(tenant);
  const hasPermission = (permission) => member.role === "owner" ||
    (Array.isArray(member.permissions) && (member.permissions.includes(permission) || (legacyTransport && member.permissions.includes("transport.manage"))));
  const moduleForKind = (kind) => ({
    lines: ["transport_planning"], lineVersions: ["transport_planning"], dayTypes: ["transport_planning"],
    departments: ["transport_traffic_admin"], vehicleTypes: ["transport_fleet"],
    vehicles: ["transport_fleet", "maintenance"], employees: ["transport_staff"],
    shifts: ["transport_scheduling", "transport_driver_portal", "transport_collector_portal"], operations: ["transport_traffic_ops", "transport_inspector_portal"],
    attendance: ["transport_workpoints", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal"], settings: ["transport_traffic_admin"],
  })[kind] || [];
  const permissionForKind = (kind) => ({
    lines: "transport.plan", lineVersions: "transport.plan", dayTypes: "transport.plan", departments: "transport.admin",
    vehicleTypes: "transport.fleet", vehicles: "transport.fleet", employees: "transport.staff",
    shifts: "transport.shifts", operations: "transport.operations", attendance: "transport.attendance", settings: "transport.admin",
  })[kind];
  if (["driver", "collector"].includes(member.role)) {
    const profileModule = member.role === "driver" ? "transport_driver_portal" : "transport_collector_portal";
    if (!legacyTransport && !enabledModules.has(profileModule)) fail("O portal deste perfil não foi habilitado pela organização.", "permission-denied");
    const config = await tenantRef.collection("transportData").doc("settings").collection("records").doc("config").get();
    if (config.exists && config.get("driverPortalEnabled") === false) fail("O portal de motorista e cobrador está desabilitado pela empresa.", "permission-denied");
  }
  if (member.role === "inspector" && !legacyTransport && !enabledModules.has("transport_inspector_portal")) fail("O portal de fiscal não foi habilitado pela organização.", "permission-denied");
  if (isTransportOperationalAction(action)) return handleTransportOperational({action,data:req.data,tenantRef,uid,member,enabledModules,hasPermission});
  if (isTransportScaleAction(action)) return handleTransportScale({ action, data: req.data, tenantRef, uid, member, enabledModules, hasPermission });
  if (isTransportPlanningDataAction(action)) return handleTransportPlanningData({ action, data: req.data, tenantRef, uid, member, enabledModules, hasPermission });
  if (action === "list") {
    const results = {};
    const hasAnyModule = (...ids) => ids.some((id) => enabledModules.has(id));
    const readable = {
      departments: enabledModules.has("transport_traffic_admin") && hasPermission("transport.admin"),
      lines: hasAnyModule("transport_planning", "transport_scheduling", "transport_traffic_ops", "transport_driver_portal", "transport_collector_portal") && (hasPermission("transport.plan") || hasPermission("transport.shifts") || hasPermission("transport.operations")),
      dayTypes: hasAnyModule("transport_planning", "transport_scheduling") && (hasPermission("transport.plan") || hasPermission("transport.shifts")),
      lineVersions: enabledModules.has("transport_planning") && hasPermission("transport.plan"),
      vehicleTypes: hasAnyModule("transport_fleet", "transport_scheduling", "transport_traffic_ops") && (hasPermission("transport.fleet") || hasPermission("transport.shifts") || hasPermission("transport.operations")),
      vehicles: hasAnyModule("transport_fleet", "transport_scheduling", "transport_traffic_ops", "maintenance") && (hasPermission("transport.fleet") || hasPermission("transport.shifts") || hasPermission("transport.operations") || hasPermission("transport.maintenance")),
      employees: hasAnyModule("transport_staff", "transport_scheduling", "transport_traffic_ops", "transport_workpoints", "transport_driver_portal", "transport_collector_portal") && (hasPermission("transport.staff") || hasPermission("employees.manage") || hasPermission("transport.shifts") || hasPermission("transport.operations") || hasPermission("transport.attendance")),
      shifts: hasAnyModule("transport_scheduling", "transport_traffic_ops", "transport_workpoints", "transport_driver_portal", "transport_collector_portal") && (hasPermission("transport.shifts") || hasPermission("transport.operations") || hasPermission("transport.attendance")),
      operations: hasAnyModule("transport_traffic_ops", "transport_inspector_portal") && hasPermission("transport.operations"),
      attendance: hasAnyModule("transport_workpoints", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal") && hasPermission("transport.attendance"),
      settings: hasAnyModule("transport_traffic_admin", "transport_traffic_ops") && (hasPermission("transport.admin") || hasPermission("transport.operations")),
    };
    const selfService = ["driver","collector"].includes(member.role);
    let ownEmployees = [];
    if (selfService && readable.employees) {
      const email = safeText(member.email,200);
      const emailCandidates = [...new Set([email,email.toLowerCase()].filter(Boolean))];
      if (emailCandidates.length) {
        const employees = tenantRef.collection("transportData").doc("employees").collection("records");
        const found = await Promise.all(emailCandidates.map(value=>employees.where("email","==",value).limit(20).get()));
        ownEmployees = [...new Map(found.flatMap(snap=>snap.docs).map(doc=>[doc.id,{...doc.data(),id:doc.id}])).values()];
      }
    }
    await Promise.all([...COLLECTIONS].filter((kind) => readable[kind]).map(async (kind) => {
      const records = tenantRef.collection("transportData").doc(kind).collection("records");
      if (selfService && kind === "employees") { results.employees = ownEmployees; return; }
      if (selfService && ["shifts","attendance"].includes(kind)) {
        const snapshots = await Promise.all(ownEmployees.map(employee=>records.where("employeeId","==",employee.id).limit(500).get()));
        results[kind] = snapshots.flatMap(snap=>snap.docs.map(doc=>({...doc.data(),id:doc.id})));
        return;
      }
      const snap = await records.orderBy(FieldPath.documentId()).limit(500).get();
      results[kind] = snap.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    }));
    let sharedLines = [];
    if (((enabledModules.has("transport_planning") && hasPermission("transport.plan")) || (enabledModules.has("transport_scheduling") && hasPermission("transport.shifts"))) && (tenant.transportProfile?.country || tenant.transportProfile?.state)) {
      const snapshot = await getFirestore().collection("transportProgrammes").limit(500).get();
      sharedLines = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })).filter((line) => line.tenantId !== tenantId && (!tenant.transportProfile?.country || line.country === tenant.transportProfile.country) && (!tenant.transportProfile?.state || line.state === tenant.transportProfile.state));
    }
    if (["driver", "collector"].includes(member.role)) {
      const ownEmail = safeText(member.email, 200).toLowerCase();
      const ownEmployees = (results.employees || []).filter((employee) => ownEmail && safeText(employee.email, 200).toLowerCase() === ownEmail);
      const ownIds = new Set(ownEmployees.map((employee) => employee.id));
      results.employees = ownEmployees;
      results.shifts = (results.shifts || []).filter((shift) => ownIds.has(shift.employeeId));
      results.attendance = (results.attendance || []).filter((entry) => ownIds.has(entry.employeeId));
      results.operations = [];
    }
    return { records: results, sharedLines, employeeCursor: !["driver", "collector"].includes(member.role) && results.employees?.length === 500 ? results.employees.at(-1).id : "" };
  }
  const kind = req.data?.kind;
  if (!COLLECTIONS.has(kind)) fail("Tipo de cadastro inválido.");
  const selfServiceRole = ["driver", "collector"].includes(member.role);
  if (selfServiceRole && !(kind === "attendance" && action === "save")) {
    fail("Motoristas e cobradores podem consultar a própria escala e registrar o próprio ponto.", "permission-denied");
  }
  if (["dispatcher", "inspector"].includes(member.role) && kind === "shifts" && action !== "list") {
    fail("Este perfil pode consultar a escala, mas não alterá-la.", "permission-denied");
  }
  const requiredModules = moduleForKind(kind);
  if (!requiredModules.some((module) => enabledModules.has(module))) fail("Este módulo do transporte não está habilitado para a organização.", "permission-denied");
  if (!hasPermission(permissionForKind(kind)) && !(kind === "vehicles" && hasPermission("transport.maintenance")) && !(kind === "employees" && hasPermission("employees.manage"))) fail("Seu perfil não tem permissão para este módulo.", "permission-denied");
  const records = tenantRef.collection("transportData").doc(kind).collection("records");
  if (kind==="operations" && member.role==="inspector") fail("Fiscal registra vistorias no painel de operação diária.","permission-denied");
  if (action === "delete") {
    if (kind === "vehicles" && !enabledModules.has("transport_fleet")) fail("O perfil de manutenção não pode excluir veículos.", "permission-denied");
    const id = safeText(req.data?.id, 128);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) fail("Identificador inválido.");
    await records.doc(id).delete();
    if (kind === "lines" && tenant.transportProfile?.customerType === "authority") await getFirestore().collection("transportProgrammes").doc(tenantId + "_" + id).delete();
    return { ok: true };
  }
  if (action !== "save") fail("Ação de transporte inválida.");
  const raw = req.data?.record;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("Registro inválido.");
  const fleetEdit = kind === "vehicles" && enabledModules.has("transport_fleet") && hasPermission("transport.fleet");
  const allowed = new Set(kind === "vehicles" && !fleetEdit ? ["status", "maintenanceDue", "notes"] : FIELDS[kind]);
  const record = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!allowed.has(key)) continue;
    if (key === "routeCoordinates" && Array.isArray(value)) record[key] = value.slice(0, 10000).map((point) => safeText(String(point), 60)).filter((point) => /^-?\d{1,3}(?:\.\d+)?,-?\d{1,2}(?:\.\d+)?$/.test(point));
    else if (typeof value === "string") record[key] = safeText(value, key === "routeKml" ? MAX_TEXT : 2000);
    else if (typeof value === "number" && Number.isFinite(value)) record[key] = value;
    else if (typeof value === "boolean") record[key] = value;
    else if (Array.isArray(value)) record[key] = value.slice(0, 100).map((item) => safeText(String(item), 100));
  }
  if (JSON.stringify(record).length > MAX_TEXT) fail("O registro é muito grande.");
  if (kind === "lines" && (!record.code || !record.name || !["circular", "non_circular"].includes(record.routeType)))
    fail("Informe código, nome e tipo da linha.");
  if (kind === "lines" && record.circularMode && !["round_trip", "continuous"].includes(record.circularMode)) fail("Modo de operação circular inválido.");
  if (kind === "lines" && record.startDate && record.endDate && record.endDate < record.startDate) fail("O fim da vigência não pode ser anterior ao início.");
  const warnings=[];
  if(fleetEdit){
    if(!record.prefix)fail("Informe o prefixo do veículo.");
    const config=await tenantRef.collection("transportData").doc("operationalConfiguration").collection("records").doc("config").get();
    const cfg=config.exists?config.data():DEFAULT_OPER_CONFIG,level=cfg.validation?.prefix||"warn";
    if(level!=="off"&&!classifyPrefix(record.prefix,cfg).valid){const msg="Prefixo não corresponde ao padrão de frota configurado.";if(level==="required")fail(msg);warnings.push(msg);}
  }
  if (kind === "vehicleTypes" && (!record.name || !record.category)) fail("Informe nome e categoria do veículo.");
  if (kind === "dayTypes" && (!record.code || !record.name || !/^[A-Z0-9_-]{2,8}$/.test(record.code))) fail("Informe uma sigla de 2 a 8 caracteres e o nome do tipo de dia.");
  if (kind === "employees" && (!record.name || !record.employeeCode || !["driver", "collector", "inspector", "dispatcher", "maintenance", "planner", "scheduler", "monitor", "legal", "manager", "seller"].includes(record.role))) fail("Informe matrícula, nome e função válida do funcionário.");
  if (kind === "shifts" && (!record.serviceDate || !record.dayTypeId || !record.lineId)) fail("Informe a data, tipo de dia e linha da escala.");
  if (kind === "shifts" && record.departureTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(record.departureTime)) fail("Informe um horário de saída válido.");
  if (kind === "operations" && (!record.serviceDate || !["delay", "employee_swap", "vehicle_swap", "maintenance", "inspection", "absence", "other"].includes(record.eventType) || !record.location)) fail("Informe a data, ocorrência válida e local.");
  if (kind === "attendance") {
    const config = await tenantRef.collection("transportData").doc("settings").collection("records").doc("config").get();
    if (config.exists && config.get("attendanceEnabled") === false) fail("O registro de ponto está desabilitado pela empresa.", "failed-precondition");
    if (["driver", "collector"].includes(member.role)) {
      const own = await recordsFor(tenantRef, "employees", record.employeeId);
      if (!own?.exists || safeText(own.get("email"), 200).toLowerCase() !== safeText(member.email, 200).toLowerCase()) fail("Você só pode registrar o próprio ponto.", "permission-denied");
    }
    if (!record.serviceDate || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(record.time || "") || !record.employeeId || !["entry", "exit", "break_start", "break_end"].includes(record.eventType)) fail("Informe data, horário, funcionário e tipo de marcação.");
  }
  if (kind === "settings") {
    for (const key of ["dispatcherReminderMinutes", "terminalReminderMinutes"]) if (record[key] !== undefined && (!Number.isSafeInteger(record[key]) || record[key] < 0 || record[key] > 240)) fail("Os lembretes devem ser configurados entre 0 e 240 minutos.");
  }
  if (kind === "shifts") {
    const references = await Promise.all([
      recordsFor(tenantRef, "lines", record.lineId), recordsFor(tenantRef, "dayTypes", record.dayTypeId),
      record.vehicleId ? recordsFor(tenantRef, "vehicles", record.vehicleId) : Promise.resolve(null),
      record.employeeId ? recordsFor(tenantRef, "employees", record.employeeId) : Promise.resolve(null),
    ]);
    if (references.slice(0, 2).some((snap) => !snap?.exists) || references.slice(2).some((snap) => snap && !snap.exists)) fail("A escala referencia uma linha, tipo de dia, veículo ou funcionário inexistente neste estabelecimento.");
  }
  const id = safeText(req.data?.id, 128);
  if (kind === "employees") {
    if (record.email) record.email = record.email.toLowerCase();
    if (record.employeeCode.length > 80) fail("Matrícula deve conter até 80 caracteres.");
    const employeeRef = id && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? records.doc(id) : records.doc("mat_" + digest(record.employeeCode));
    await getFirestore().runTransaction(async tx => {
      const [matches, previous] = await Promise.all([tx.get(records.where("employeeCode","==",record.employeeCode).limit(2)), tx.get(employeeRef)]);
      if (matches.docs.some(doc => doc.id !== employeeRef.id)) fail("Já existe um funcionário com esta matrícula.");
      if (!id && previous.exists) fail("Já existe um funcionário com esta matrícula.");
      tx.set(employeeRef, { ...record, updatedAt:FieldValue.serverTimestamp(), ...(previous.exists ? {} : {version:1,createdAt:FieldValue.serverTimestamp(),createdBy:uid}) }, {merge:true});
    });
    return {id:employeeRef.id,ok:true};
  }
  const ref = id && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? records.doc(id) : records.doc();
  if (kind === "lines" && id) {
    const previous = await ref.get();
    if (previous.exists) {
      const old = previous.data();
      const version = Number(old.version) || 1;
      await tenantRef.collection("transportData").doc("lineVersions").collection("records").doc(ref.id + "_" + String(version).padStart(4, "0")).set({
        ...old, lineId: ref.id, version, supersededAt: FieldValue.serverTimestamp(),
      });
      record.version = version + 1;
    }
  }
  await ref.set({ ...record, updatedAt: FieldValue.serverTimestamp(), ...(id ? {} : { version: 1, createdAt: FieldValue.serverTimestamp(), createdBy: uid }) }, { merge: true });
  if (kind === "lines" && tenant.transportProfile?.customerType === "authority") {
    const publicRef = getFirestore().collection("transportProgrammes").doc(tenantId + "_" + ref.id);
    if (record.published === true) await publicRef.set({
      tenantId, lineId: ref.id, tenantName: safeText(tenant.name, 120),
      country: safeText(tenant.transportProfile.country, 80), state: safeText(tenant.transportProfile.state, 80),
      code: record.code, name: record.name, routeType: record.routeType, circularMode: record.circularMode,
      vehicleTypeId: record.vehicleTypeId, dayTypeIds: record.dayTypeIds || [],
      startDate: record.startDate || "", endDate: record.endDate || "",
      routeKml: record.routeKml || "", routeCoordinates: record.routeCoordinates || [],
      version: record.version || 1, publishedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    else await publicRef.delete();
  }
  return { id: ref.id, ok: true, warnings };
});
