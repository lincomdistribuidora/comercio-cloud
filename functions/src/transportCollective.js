import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { isPlatformOperator } from "./domain/platformOperator.js";

const DEFAULT_MODULES = ["transport", "quality", "suppliers", "finance", "website", "team"];
const OPERATOR_MODULES = [...DEFAULT_MODULES, "maintenance"];
const MODULE_PERMISSIONS = {
  transport: ["transport.manage", "transport.plan", "transport.fleet", "transport.shifts", "transport.operations", "transport.attendance", "transport.communicate"],
  maintenance: ["transport.fleet", "transport.operations"],
  quality: [], suppliers: [], finance: ["finance.manage"], website: ["website.manage"], team: ["employees.manage"],
};
function selectedModules(value, customerType) {
  const allowed = new Set(customerType === "operator" ? OPERATOR_MODULES : DEFAULT_MODULES);
  const requested = Array.isArray(value) ? value.filter((module) => typeof module === "string" && allowed.has(module)) : [];
  const selected = new Set(requested.length ? requested : (customerType === "operator" ? OPERATOR_MODULES : DEFAULT_MODULES));
  selected.add("transport");
  return [...selected];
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
  return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, max) : "";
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

export const transportEnrollment = onCall(async (req) => {
  const uid = authUid(req);
  const action = req.data?.action;
  if (action === "submit") {
    const name = safeText(req.data?.name, 120);
    const profile = normalizeProfile(req.data?.profile);
    const modules = selectedModules(req.data?.modules, profile.customerType);
    if (profile.customerType === "operator" && !profile.organizationName) profile.organizationName = name;
    if (name.length < 2) fail("Informe o nome da organização.");
    if (!profile.customerType) fail("Selecione se você representa um Órgão Gestor, Sindicato ou Empresa.");
    if ((profile.customerType === "authority" || profile.customerType === "union") && !profile.organizationName)
      fail("Informe o nome do órgão ou sindicato.");
    const ref = getFirestore().doc(`transportApplications/${uid}`);
    const snap = await ref.get();
    if (snap.exists && snap.get("status") === "pending") return { status: "pending" };
    await ref.set({
      uid,
      name,
      email: safeText(req.auth.token.email, 200),
      profile,
      modules,
      status: "pending",
      submittedAt: FieldValue.serverTimestamp(),
      reviewedAt: null,
      tenantId: null,
    }, { merge: true });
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
      const sectors = ["public_transport"];
      const enabledModules = selectedModules(app.modules, app.profile?.customerType);
      const permissions = permissionsForModules(enabledModules);
      tx.create(tenantRef, {
        name: app.name,
        plan: "free",
        ownerUid: applicationUid,
        sector: "other",
        sectors,
        enabledModules,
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

export const transportManagement = onCall(async (req) => {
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
  const hasPermission = (permission) => member.role === "owner" || (Array.isArray(member.permissions) && (member.permissions.includes("transport.manage") || member.permissions.includes(permission)));
  const permissionForKind = (kind) => ({
    lines: "transport.plan", lineVersions: "transport.plan", dayTypes: "transport.plan", departments: "transport.manage",
    vehicleTypes: "transport.fleet", vehicles: "transport.fleet",
    employees: "employees.manage", shifts: "transport.shifts",
    operations: "transport.operations", attendance: "transport.attendance", settings: "transport.manage",
  })[kind];
  if (["driver", "collector"].includes(member.role)) {
    const config = await tenantRef.collection("transportData").doc("settings").collection("records").doc("config").get();
    if (config.exists && config.get("driverPortalEnabled") === false) fail("O portal de motorista e cobrador está desabilitado pela empresa.", "permission-denied");
  }
  if (action === "list") {
    const results = {};
    const readable = {
      departments: hasPermission("transport.manage"),
      lines: hasPermission("transport.plan") || hasPermission("transport.shifts"),
      dayTypes: hasPermission("transport.plan") || hasPermission("transport.shifts"),
      lineVersions: hasPermission("transport.plan"),
      vehicleTypes: hasPermission("transport.fleet") || hasPermission("transport.shifts"),
      vehicles: hasPermission("transport.fleet") || hasPermission("transport.shifts") || hasPermission("transport.operations"),
      employees: hasPermission("employees.manage") || hasPermission("transport.shifts") || hasPermission("transport.operations") || hasPermission("transport.attendance"),
      shifts: hasPermission("transport.shifts") || hasPermission("transport.operations"),
      operations: hasPermission("transport.operations"),
      attendance: hasPermission("transport.attendance"),
      settings: hasPermission("transport.manage") || hasPermission("transport.operations"),
    };
    await Promise.all([...COLLECTIONS].filter((kind) => readable[kind]).map(async (kind) => {
      const snap = await tenantRef.collection("transportData").doc(kind).collection("records").limit(500).get();
      results[kind] = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    }));
    let sharedLines = [];
    if ((hasPermission("transport.plan") || hasPermission("transport.shifts")) && (tenant.transportProfile?.country || tenant.transportProfile?.state)) {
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
    return { records: results, sharedLines };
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
  if (!hasPermission(permissionForKind(kind))) fail("Seu perfil não tem permissão para este módulo.", "permission-denied");
  const records = tenantRef.collection("transportData").doc(kind).collection("records");
  if (action === "delete") {
    const id = safeText(req.data?.id, 128);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) fail("Identificador inválido.");
    await records.doc(id).delete();
    if (kind === "lines" && tenant.transportProfile?.customerType === "authority") await getFirestore().collection("transportProgrammes").doc(tenantId + "_" + id).delete();
    return { ok: true };
  }
  if (action !== "save") fail("Ação de transporte inválida.");
  const raw = req.data?.record;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("Registro inválido.");
  const allowed = new Set(FIELDS[kind]);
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
  if (kind === "vehicleTypes" && (!record.name || !record.category)) fail("Informe nome e categoria do veículo.");
  if (kind === "dayTypes" && (!record.code || !record.name || !/^[A-Z0-9_-]{2,8}$/.test(record.code))) fail("Informe uma sigla de 2 a 8 caracteres e o nome do tipo de dia.");
  if (kind === "employees" && (!record.name || !["driver", "collector", "inspector", "dispatcher", "maintenance", "planner", "manager"].includes(record.role))) fail("Informe nome e função válida do funcionário.");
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
  return { id: ref.id, ok: true };
});
