import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const ROLES = new Set(["manager", "seller", "planner", "scheduler", "monitor", "legal", "dispatcher", "inspector", "maintenance", "driver", "collector"]);
const TYPES = new Set(["authority", "union", "operator"]);


function fail(message, code = "failed-precondition") { throw new HttpsError(code, message); }
function clean(value, max = 240) {
  return typeof value === "string"
    ? value.replace(/\p{Cc}/gu, (character) => ["\t", "\n", "\r"].includes(character) ? character : "").trim().slice(0, max)
    : "";
}
function uniqueStrings(value, max = 30) {
  return [...new Set((Array.isArray(value) ? value : []).filter((item) => typeof item === "string").map((item) => clean(item, 128)).filter(Boolean))].slice(0, max);
}
function iso(value) { return value?.toDate?.()?.toISOString?.() || null; }
function recipientTypesFor(senderType) {
  if (senderType === "authority") return new Set(["union", "operator"]);
  if (senderType === "union") return new Set(["authority", "operator"]);
  if (senderType === "operator") return new Set(["authority", "union", "operator"]);
  return new Set();
}
function canPublish(member, legacy = false) {
  return member.role === "owner" || member.permissions?.includes("transport.communicate") || (legacy && member.permissions?.includes("transport.manage"));
}
function audienceMatches(message, uid, roles, departmentIds) {
  if (message.createdBy === uid || message.audienceMode === "all") return true;
  const wantedRoles = Array.isArray(message.roles) ? message.roles : [];
  const wantedDepartments = Array.isArray(message.departmentIds) ? message.departmentIds : [];
  return wantedRoles.some((role) => roles.has(role)) || wantedDepartments.some((id) => departmentIds.has(id));
}

export const transportCommunications = onCall({ region: "southamerica-east1" }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) fail("Entre na sua conta para continuar.", "unauthenticated");
  const tenantId = clean(req.data?.tenantId, 128);
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(tenantId)) fail("Identificador do estabelecimento inválido.", "invalid-argument");
  const db = getFirestore();
  const tenantRef = db.doc(`tenants/${tenantId}`);
  const [tenantSnap, memberSnap] = await Promise.all([
    tenantRef.get(),
    tenantRef.collection("members").doc(uid).get(),
  ]);
  if (!tenantSnap.exists || !memberSnap.exists || memberSnap.get("active") !== true) fail("Você não tem acesso a este estabelecimento.", "permission-denied");
  const tenant = tenantSnap.data();
  if (!Array.isArray(tenant.sectors) || !tenant.sectors.includes("public_transport") ||
      !Array.isArray(tenant.enabledModules) || !tenant.enabledModules.includes("transport"))
    fail("O módulo de transporte coletivo não está ativo.", "failed-precondition");
  const member = memberSnap.data();
  const enabledModules = new Set(Array.isArray(tenant.enabledModules) ? tenant.enabledModules : []);
  const transportFeatureModules = ["transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops", "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal"];
  const legacyTransport = enabledModules.has("transport") && !transportFeatureModules.some((module) => enabledModules.has(module));
  if (!enabledModules.has("transport_communications") && !legacyTransport) fail("O portal de comunicação não está habilitado para esta organização.", "permission-denied");
  const memberWithLegacy = { ...member, legacyTransport };
  const profile = tenant.transportProfile || {};
  const customerType = TYPES.has(profile.customerType) ? profile.customerType : "operator";
  const email = clean(req.auth.token.email, 254).toLowerCase();
  const employeeSnap = await tenantRef.collection("transportData").doc("employees").collection("records").limit(500).get();
  const ownEmployee = employeeSnap.docs.find((doc) => clean(doc.get("email"), 254).toLowerCase() === email && doc.get("active") !== false);
  const roles = new Set([clean(member.role, 40), clean(ownEmployee?.get("role"), 40)].filter(Boolean));
  const departmentIds = new Set([clean(ownEmployee?.get("departmentId"), 128)].filter(Boolean));
  const internalRef = tenantRef.collection("transportData").doc("communications").collection("records");
  const action = req.data?.action;

  if (action === "list") {
    const [internalSnap, regionalSnap, tenantsSnap] = await Promise.all([
      internalRef.orderBy("createdAt", "desc").limit(200).get(),
      db.collection("transportCommunications").orderBy("createdAt", "desc").limit(300).get(),
      db.collection("tenants").where("sectors", "array-contains", "public_transport").limit(500).get(),
    ]);
    const messages = internalSnap.docs
      .map((doc) => ({ id: doc.id, channel: "internal", ...doc.data(), createdAt: iso(doc.get("createdAt")) }))
      .filter((message) => audienceMatches(message, uid, roles, departmentIds))
      .map(({ createdBy: _createdBy, ...message }) => message);
    const regionalMessages = regionalSnap.docs
      .map((doc) => ({ id: doc.id, channel: "regional", ...doc.data(), createdAt: iso(doc.get("createdAt")) }))
      .filter((message) =>
        (message.senderTenantId === tenantId || message.targetTenantIds?.includes(tenantId) || message.targetTypes?.includes(customerType)) &&
        (!message.country || message.country === profile.country) &&
        (!message.state || message.state === profile.state),
      )
      .map(({ senderTenantId: _senderTenantId, targetTenantIds: _targetTenantIds, createdBy: _createdBy, ...message }) => message);
    const directory = tenantsSnap.docs
      .filter((doc) => doc.id !== tenantId)
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((item) =>
        item.transportProfile && TYPES.has(item.transportProfile.customerType) &&
        (!profile.country || !item.transportProfile.country || item.transportProfile.country === profile.country) &&
        (!profile.state || !item.transportProfile.state || item.transportProfile.state === profile.state),
      )
      .map((item) => ({
        id: item.id,
        name: clean(item.transportProfile.organizationName || item.name, 120),
        customerType: item.transportProfile.customerType,
      }));
    return {
      messages: [...messages, ...regionalMessages].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 300),
      directory,
      customerType,
    };
  }

  if (action !== "send") fail("Ação de comunicação inválida.");
  if (!canPublish(memberWithLegacy, legacyTransport)) fail("Seu perfil não tem permissão para publicar comunicados.", "permission-denied");
  const channel = req.data?.channel;
  const title = clean(req.data?.title, 140);
  const body = clean(req.data?.body, 6000);
  if (!["internal", "regional"].includes(channel) || title.length < 3 || body.length < 3) fail("Informe o canal, um título e o conteúdo do comunicado.");

  if (channel === "internal") {
    const departmentIdsRequested = uniqueStrings(req.data?.departmentIds);
    const rolesRequested = uniqueStrings(req.data?.roles, 20);
    if (departmentIdsRequested.some((id) => !/^[A-Za-z0-9_-]{1,128}$/.test(id)) || rolesRequested.some((role) => !ROLES.has(role))) {
      fail("Um dos destinatários internos é inválido.");
    }
    if (departmentIdsRequested.length > 0) {
      const departmentDocs = await Promise.all(departmentIdsRequested.map((id) =>
        tenantRef.collection("transportData").doc("departments").collection("records").doc(id).get(),
      ));
      if (departmentDocs.some((department) => !department.exists)) fail("Uma das diretorias selecionadas não existe neste estabelecimento.");
    }
    const ref = internalRef.doc();
    const record = {
      channel: "internal",
      title,
      body,
      audienceMode: departmentIdsRequested.length || rolesRequested.length ? "selected" : "all",
      departmentIds: departmentIdsRequested,
      roles: rolesRequested,
      senderName: clean(req.auth.token.name, 100) || "Equipe",
      senderOrganization: clean(tenant.name, 120),
      createdBy: uid,
      createdAt: FieldValue.serverTimestamp(),
    };
    await ref.create(record);
    return { ok: true, id: ref.id };
  }

  const allowedTypes = recipientTypesFor(customerType);
  const targetTypes = uniqueStrings(req.data?.targetTypes, 3);
  const targetTenantIds = uniqueStrings(req.data?.targetTenantIds, 50);
  if (targetTypes.some((type) => !TYPES.has(type)) || targetTenantIds.some((id) => !/^[A-Za-z0-9_-]{1,128}$/.test(id))) {
    fail("Uma das organizações destinatárias é inválida.");
  }
  if (!targetTypes.every((type) => allowedTypes.has(type))) fail("Este perfil não pode publicar para um dos tipos de organização selecionados.");
  if (targetTypes.length === 0 && targetTenantIds.length === 0) fail("Selecione ao menos uma organização destinatária.");
  if (targetTenantIds.includes(tenantId)) fail("Não é possível enviar uma mensagem para o próprio estabelecimento.");
  let recipients;
  if (targetTenantIds.length) {
    const snapshots = await Promise.all(targetTenantIds.map((id) => db.doc(`tenants/${id}`).get()));
    recipients = snapshots.map((snap) => ({ snap, data: snap.data() }));
    for (const { snap, data } of recipients) {
      const recipientProfile = data?.transportProfile || {};
      if (!snap.exists || !data?.sectors?.includes("public_transport") || !TYPES.has(recipientProfile.customerType) ||
          (profile.country && recipientProfile.country && profile.country !== recipientProfile.country) ||
          (profile.state && recipientProfile.state && profile.state !== recipientProfile.state) ||
          !allowedTypes.has(recipientProfile.customerType))
        fail("A lista inclui uma organização indisponível ou fora da região permitida.");
    }
  }
  const ref = db.collection("transportCommunications").doc();
  await ref.create({
    channel: "regional",
    title,
    body,
    senderTenantId: tenantId,
    senderType: customerType,
    senderOrganization: clean(profile.organizationName || tenant.name, 120),
    senderName: clean(req.auth.token.name, 100) || "Equipe",
    country: clean(profile.country, 80),
    state: clean(profile.state, 80),
    targetTypes,
    targetTenantIds,
    createdBy: uid,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { ok: true, id: ref.id };
});
