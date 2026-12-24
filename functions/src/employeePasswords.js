import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { routeKey, storeAccess } from "./workspace.js";

const derive = promisify(scrypt);
const digest = value => createHash("sha256").update(value).digest("hex");
const emailKey = email => digest(email.trim().toLowerCase());
const validEmail = email => typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
export function scopedEmployeeUid(tenantId, employeeUid) {
  return "orbita_emp_" + digest(tenantId + ":" + employeeUid);
}
export async function hashStorePassword(password) {
  if (typeof password !== "string" || password.length < 8 || password.length > 128)
    throw new HttpsError("invalid-argument", "A senha deve ter de 8 a 128 caracteres.");
  const salt = randomBytes(32).toString("hex");
  const hash = (await derive(password, salt, 64)).toString("hex");
  return { salt, hash };
}
export async function verifyStorePassword(password, credential) {
  if (typeof password !== "string" || password.length > 128 ||
    !/^[a-f0-9]{64}$/.test(credential?.salt || "") || !/^[a-f0-9]{128}$/.test(credential?.hash || "")) return false;
  const actual = await derive(password, credential.salt, 64);
  return timingSafeEqual(actual, Buffer.from(credential.hash, "hex"));
}
function accessFor(employee, uid, active) {
  const { salary: _salary, notes: _notes, voucherBalance: _balance, ...access } = employee;
  return { ...access, uid, active };
}

/** Credencial exclusiva da loja. Apenas o proprietário pode administrá-la. */
export const employeePasswordAdministration = onCall({ region: "southamerica-east1" }, async req => {
  const actor = req.auth?.uid;
  const { tenantId, employeeUid, enabled, password } = req.data || {};
  if (!actor) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  if (!validId(tenantId) || !validId(employeeUid) || typeof enabled !== "boolean")
    throw new HttpsError("invalid-argument", "Dados de acesso inválidos.");
  const db = getFirestore();
  const tenant = db.doc("tenants/" + tenantId);
  // Valida autorização antes de executar a derivação de senha.
  const [settings, member] = await Promise.all([tenant.get(), tenant.collection("members").doc(actor).get()]);
  if (!settings.exists || settings.data().archived || member.data()?.active !== true || member.data()?.role !== "owner")
    throw new HttpsError("permission-denied", "Somente o proprietário pode configurar senhas da loja.");
  const credential = enabled ? await hashStorePassword(password) : null;
  const scopedUid = scopedEmployeeUid(tenantId, employeeUid);
  await db.runTransaction(async tx => {
    const [currentTenant, currentMember, employee] = await Promise.all([
      tx.get(tenant), tx.get(tenant.collection("members").doc(actor)),
      tx.get(tenant.collection("employees").doc(employeeUid)),
    ]);
    if (!currentTenant.exists || currentTenant.data().archived || currentMember.data()?.active !== true || currentMember.data()?.role !== "owner")
      throw new HttpsError("permission-denied", "Acesso negado.");
    const data = employee.data();
    if (!data || employeeUid === currentTenant.data().ownerUid || !validEmail(data.email))
      throw new HttpsError("failed-precondition", "Funcionário com e-mail válido não encontrado.");
    if (enabled && data.active !== true)
      throw new HttpsError("failed-precondition", "Ative o funcionário antes de configurar a senha.");
    const key = emailKey(data.email);
    const credentialRef = tenant.collection("employeePasswords").doc(key);
    const prior = await tx.get(credentialRef);
    if (prior.exists && prior.data().employeeUid !== employeeUid)
      throw new HttpsError("already-exists", "E-mail já associado a outra credencial.");
    // Garante resolução do link mesmo quando a vitrine pública está desativada.
    const home = storeAccess(tenantId, currentTenant.data()).path.replace(/login$/, "home");
    const route = db.doc("publicStoreRoutes/" + routeKey(home));
    const routeDoc = await tx.get(route);
    if (routeDoc.exists && routeDoc.data().tenantId !== tenantId)
      throw new HttpsError("already-exists", "Endereço da loja indisponível.");
    tx.set(route, { tenantId });
    tx.update(tenant, { workspaceRevision:FieldValue.increment(1) });
    if (credential) tx.set(credentialRef, { ...credential, employeeUid, scopedUid });
    else tx.delete(credentialRef);
    tx.set(tenant.collection("employees").doc(employeeUid), { storePasswordEnabled: enabled, storeAccessUid: scopedUid }, { merge: true });
    tx.set(tenant.collection("members").doc(scopedUid), accessFor({ ...data, storeAccessUid:scopedUid, storePasswordEnabled:enabled }, scopedUid, enabled && data.active === true));
    tx.set(db.doc("users/" + scopedUid + "/tenants/" + tenantId), { name: currentTenant.data().name });
    tx.set(tenant.collection("audit").doc(), { action: "employeePassword", actorUid: actor,
      date: new Date().toISOString(), detail: { targetUid: employeeUid, enabled } });
  });
  return { ok: true };
});

/** Login por senha da loja emite identidade isolada, sem alterar o Firebase Auth pessoal. */
export const employeePasswordLogin = onCall({ region: "southamerica-east1" }, async req => {
  const { path, email, password } = req.data || {};
  if (typeof path !== "string" || !/^\/[a-z0-9-]{1,60}\/[a-z0-9-]{1,60}\/login$/.test(path) ||
    !validEmail(email) || typeof password !== "string" || password.length > 128)
    throw new HttpsError("invalid-argument", "Dados de acesso inválidos.");
  const db = getFirestore();
  const home = path.replace(/login$/, "home");
  const key = emailKey(email);
  // Limites persistentes por identidade e endereço de rede.
  const now = Date.now(), windowMs = 15 * 60 * 1000;
  const limitRefs = [
    db.doc("employeeLoginLimits/" + digest(path + ":" + key)),
    db.doc("employeeLoginLimits/" + digest("ip:" + (req.rawRequest?.ip || "unknown"))),
  ];
  await db.runTransaction(async tx => {
    const snapshots = await Promise.all(limitRefs.map(ref => tx.get(ref)));
    const counts = snapshots.map(s => now - (s.data()?.start || 0) < windowMs ? s.data().count || 0 : 0);
    if (counts[0] >= 12 || counts[1] >= 120)
      throw new HttpsError("resource-exhausted", "Muitas tentativas. Aguarde 15 minutos.");
    limitRefs.forEach((ref, i) => tx.set(ref, { start: counts[i] ? snapshots[i].data().start : now, count: counts[i] + 1 }));
  });
  const route = await db.doc("publicStoreRoutes/" + routeKey(home)).get();
  if (!route.exists || !validId(route.data().tenantId)) return { configured: false };
  const tenantId = route.data().tenantId;
  const tenant = db.doc("tenants/" + tenantId);
  const [settings, credential] = await Promise.all([tenant.get(), tenant.collection("employeePasswords").doc(key).get()]);
  if (!settings.exists || settings.data().archived || storeAccess(tenantId, settings.data()).path !== path || !credential.exists)
    return { configured: false };
  const data = credential.data();
  if (!validId(data.employeeUid) || data.scopedUid !== scopedEmployeeUid(tenantId, data.employeeUid) ||
    !await verifyStorePassword(password, data))
    throw new HttpsError("unauthenticated", "E-mail ou senha inválidos.");
  const member = await tenant.collection("members").doc(data.scopedUid).get();
  if (member.data()?.active !== true) throw new HttpsError("unauthenticated", "E-mail ou senha inválidos.");
  const token = await getAuth().createCustomToken(data.scopedUid, { orbitaEmployee: true });
  return { configured: true, token };
});



// A rota pública só divulga nome e logo já destinados à identificação da loja.
export async function readEmployeeLoginBranding(db, path, readLogo) {
  if (typeof path !== "string" || !/^\/[a-z0-9-]{1,60}\/[a-z0-9-]{1,60}\/login$/.test(path)) return null;
  const route = await db.doc("publicStoreRoutes/" + routeKey(path.replace(/login$/, "home"))).get();
  const tenantId = route.data()?.tenantId;
  if (!validId(tenantId)) return null;
  const snapshot = await db.doc("tenants/" + tenantId).get();
  const settings = snapshot.data();
  if (!settings || settings.archived || storeAccess(tenantId, settings).path !== path) return null;
  let logo = "";
  if (/^[a-f0-9-]{36}$/i.test(settings.logoId || "")) {
    try { logo = await readLogo(tenantId, settings.logoId); } catch { /* Nome da loja continua disponível. */ }
  }
  return { name: String(settings.name || "").slice(0, 120), logo };
}

export const employeeLoginBranding = onCall({ region:"southamerica-east1" }, async req =>
  readEmployeeLoginBranding(getFirestore(), req.data?.path, async (tenantId, logoId) => {
    const file = getStorage().bucket().file(`tenants/${tenantId}/public/logo/${logoId}`);
    const [metadata] = await file.getMetadata();
    const mime = metadata.contentType;
    const size = Number(metadata.size);
    if (!["image/png", "image/jpeg", "image/webp"].includes(mime) || !Number.isFinite(size) || size <= 0 || size > 5 * 1024 * 1024) return "";
    const [bytes] = await file.download();
    if (bytes.length > 5 * 1024 * 1024) return "";
    return `data:${mime};base64,${bytes.toString("base64")}`;
  })
);
