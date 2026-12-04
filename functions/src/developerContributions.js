import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { isPlatformOperator } from "./domain/platformOperator.js";

const db = () => getFirestore();
const contributors = () => db().collection("developerContributors");
const githubLoginPattern = /^[a-zA-Z0-9-]{1,39}$/;
const githubAdminToken = defineSecret("GITHUB_DEVELOPER_ADMIN_TOKEN");
const githubRepository = "lincomdistribuidora/comercio-cloud";
const githubApiBase = "https://api.github.com";

function accessSettingsFrom(value = {}) {
  const settings = { branchOnly: value.branchOnly !== false, repositoryWrite: value.repositoryWrite === true, pullRequestToMain: true, requireAdminApproval: true };
  if (settings.branchOnly === settings.repositoryWrite) throw new HttpsError("invalid-argument", "Escolha somente uma política: branch pessoal ou escrita em todo o repositório.");
  return settings;
}

function getGithubToken() {
  try { return String(githubAdminToken.value() || "").trim(); }
  catch { return String(process.env.GITHUB_DEVELOPER_ADMIN_TOKEN || "").trim(); }
}

async function githubFetch(path, options = {}) {
  const token = getGithubToken();
  if (!token) throw new HttpsError("failed-precondition", "A integração GitHub não está configurada. Configure GITHUB_DEVELOPER_ADMIN_TOKEN no Firebase Functions.");
  let response;
  try { response = await fetch(githubApiBase + path, { method: options.method || "GET", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token, "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" }, ...(options.body ? { body: JSON.stringify(options.body) } : {}) }); }
  catch { throw new HttpsError("unavailable", "Não foi possível conectar à API do GitHub."); }
  const raw = await response.text(); let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch {}
  return { status: response.status, data };
}

async function githubRequest(path, options = {}) {
  const response = await githubFetch(path, options);
  if (response.status < 200 || response.status >= 300) { const reason = String(response.data?.message || "erro sem detalhes").slice(0, 220); throw new HttpsError("failed-precondition", "GitHub recusou a operação (HTTP " + response.status + "): " + reason + ". Confira as permissões Administration e Contents do token."); }
  return response;
}

async function provisionGithubAccess(username, branchName, settings) {
  if (process.env.FUNCTIONS_EMULATOR === "true" && !getGithubToken()) return { status: "simulated", invitationUrl: "", invitationId: null };
  if (settings.branchOnly) throw new HttpsError("failed-precondition", "O Órbita ainda não aplica nem verifica restrições por branch. Para não conceder escrita mais ampla do que a solicitada, selecione escrita em todo o repositório ou aguarde a integração de rulesets.");
  await githubRequest("/users/" + encodeURIComponent(username));
  const branchPath = "/repos/" + githubRepository + "/git/ref/heads/" + encodeURIComponent(branchName);
  const existingBranch = await githubFetch(branchPath);
  if (existingBranch.status === 404) { const mainRef = await githubRequest("/repos/" + githubRepository + "/git/ref/heads/main"); await githubRequest("/repos/" + githubRepository + "/git/refs", { method: "POST", body: { ref: "refs/heads/" + branchName, sha: mainRef.data.object.sha } }); }
  else if (existingBranch.status < 200 || existingBranch.status >= 300) throw new HttpsError("failed-precondition", "Não foi possível verificar a branch " + branchName + " no GitHub (HTTP " + existingBranch.status + ").");
  const invite = await githubRequest("/repos/" + githubRepository + "/collaborators/" + encodeURIComponent(username), { method: "PUT", body: { permission: "push" } });
  return { status: invite.status === 201 ? "invited" : "granted", invitationUrl: invite.data?.html_url || (invite.status === 201 ? "https://github.com/" + githubRepository + "/invitations" : ""), invitationId: invite.data?.id || null };
}

async function revokeGithubAccess(profile) {
  if (!["invited", "granted"].includes(profile.githubAccessStatus)) return;
  const username = String(profile.githubUsername || ""); if (!username) throw new HttpsError("failed-precondition", "O perfil não tem usuário GitHub para revogar.");
  if (profile.githubInvitationId) { const invite = await githubFetch("/repos/" + githubRepository + "/invitations/" + profile.githubInvitationId, { method: "DELETE" }); if (invite.status >= 200 && invite.status < 300) return; if (invite.status !== 404) throw new HttpsError("failed-precondition", "Não foi possível cancelar o convite GitHub (HTTP " + invite.status + ")."); }
  const removed = await githubFetch("/repos/" + githubRepository + "/collaborators/" + encodeURIComponent(username), { method: "DELETE" });
  if (removed.status < 200 || removed.status >= 300) throw new HttpsError("failed-precondition", "Não foi possível remover o acesso GitHub (HTTP " + removed.status + ").");
}


function requireUser(request) {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  return request.auth.uid;
}

function iso(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return null;
}

function publicProfile(id, data) {
  return {
    id,
    displayName: String(data.displayName || "Desenvolvedor Órbita").slice(0, 80),
    githubUsername: String(data.githubUsername || "").slice(0, 39),
    githubUrl: data.githubUsername ? "https://github.com/" + encodeURIComponent(data.githubUsername) : "",
    branchName: String(data.branchName || ""),
    activeSince: iso(data.approvedAt),
  };
}

export const developerContributions = onCall({
  region: "southamerica-east1",
  timeoutSeconds: 30,
  secrets: [githubAdminToken],
}, async request => {
  const action = request.data?.action;

  if (action === "directory") {
    const snapshot = await contributors().where("status", "==", "active").limit(200).get();
    return {
      developers: snapshot.docs
        .map(doc => {
          const profile = publicProfile(doc.id, doc.data());
          return {
            displayName: profile.displayName,
            githubUsername: profile.githubUsername,
            githubUrl: profile.githubUrl,
            activeSince: profile.activeSince,
          };
        })
        .filter(item => item.githubUsername)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR")),
    };
  }

  const uid = requireUser(request);
  const ref = contributors().doc(uid);

  if (action === "connectLocal") {
    if (process.env.FUNCTIONS_EMULATOR !== "true") {
      throw new HttpsError("failed-precondition", "O vínculo simulado só funciona no Firebase Emulator.");
    }
    const username = request.data?.githubUsername;
    if (typeof username !== "string" || !githubLoginPattern.test(username)) {
      throw new HttpsError("invalid-argument", "Informe um usuário GitHub válido.");
    }
    const partner = await db().collection("partners").doc(uid).get();
    if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de sócio Órbita.");
    const existing = await ref.get();
    if (existing.exists && existing.get("status") === "active") {
      throw new HttpsError("failed-precondition", "Desative o perfil DEV antes de trocar a conta GitHub.");
    }
    await ref.set({
      uid,
      displayName: String(partner.get("contact.name") || request.auth.token.name || "Sócio Órbita").slice(0, 80),
      githubUsername: username,
      email: String(request.auth.token.email || ""),
      githubConnected: true,
      githubConnectionMode: "emulator",
      status: existing.exists ? (existing.get("status") || "not_requested") : "not_requested",
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: existing.exists ? existing.get("createdAt") : FieldValue.serverTimestamp(),
    }, { merge: true });
    const saved = await ref.get();
    return { profile: { status: saved.get("status"), githubUsername: username, githubConnectionMode: saved.get("githubConnectionMode"), branchName: saved.get("branchName") || "" } };
  }

  if (action === "status") {
    const [partner, profile] = await Promise.all([
      db().collection("partners").doc(uid).get(),
      ref.get(),
    ]);
    if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de sócio Órbita.");
    const data = profile.data() || {};
    return {
      enrolled: true,
      profile: profile.exists ? {
        status: data.status || "not_requested",
        githubUsername: data.githubUsername || "",
        githubConnectionMode: data.githubConnectionMode || "",
        branchName: data.branchName || "",
        requestedAt: iso(data.requestedAt),
        approvedAt: iso(data.approvedAt),
        reason: data.reason || "",
        githubAccessStatus: data.githubAccessStatus || "not_configured",
        githubInvitationUrl: data.githubInvitationUrl || "",
      } : { status: "not_requested", githubUsername: "", branchName: "" },
    };
  }

  if (action === "request") {
    const partner = await db().collection("partners").doc(uid).get();
    if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de sócio Órbita.");
    const snapshot = await ref.get();
    const profile = snapshot.data() || {};
    if (profile.githubConnected !== true || !profile.githubUsername) {
      throw new HttpsError("failed-precondition", "Conecte uma conta GitHub antes de solicitar acesso DEV.");
    }
    if (profile.status === "pending") throw new HttpsError("already-exists", "Sua solicitação já está aguardando análise.");
    if (profile.status === "active") throw new HttpsError("failed-precondition", "Seu perfil DEV já está ativo.");
    await ref.set({
      uid,
      displayName: profile.displayName || String(partner.get("contact.name") || "Sócio Órbita").slice(0, 80),
      status: "pending",
      requestedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      reason: "",
    }, { merge: true });
    return { status: "pending" };
  }

  if (action === "deactivate") {
    const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.get("status") !== "active") {
      throw new HttpsError("failed-precondition", "Não há um perfil DEV ativo para desativar.");
    }
    await revokeGithubAccess(snapshot.data());
    await ref.set({
      status: "inactive",
      githubAccessStatus: snapshot.get("githubAccessStatus") === "simulated" ? "simulated" : "revoked",
      deactivatedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { status: "inactive" };
  }

  if (["list", "decide", "syncAccess"].includes(action) && !isPlatformOperator(request.auth.token)) {
    throw new HttpsError("permission-denied", "Somente a administração da plataforma pode analisar solicitações DEV.");
  }

  if (action === "list") {
    const status = request.data?.status;
    if (!["pending", "active", "inactive", "rejected"].includes(status)) {
      throw new HttpsError("invalid-argument", "Filtro de desenvolvedores inválido.");
    }
    const snapshot = await contributors().where("status", "==", status).limit(200).get();
    return {
      developers: snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          ...publicProfile(doc.id, data),
          status: data.status,
          requestedAt: iso(data.requestedAt),
          approvedAt: iso(data.approvedAt),
          deactivatedAt: iso(data.deactivatedAt),
          email: String(data.email || ""),
          accessSettings: data.accessSettings || { branchOnly: true, repositoryWrite: false, pullRequestToMain: true, requireAdminApproval: true },
          githubAccessStatus: data.githubAccessStatus || "not_configured",
          githubInvitationUrl: data.githubInvitationUrl || "",
          githubInvitationId: data.githubInvitationId || null,
        };
      }).sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR")),
    };
  }

  if (action === "syncAccess") {
    const targetUid = request.data?.uid;
    if (typeof targetUid !== "string" || !targetUid || targetUid.length > 128) throw new HttpsError("invalid-argument", "Sócio inválido.");
    const target = contributors().doc(targetUid); const snapshot = await target.get();
    if (!snapshot.exists || snapshot.get("status") !== "active") throw new HttpsError("failed-precondition", "O perfil DEV não está ativo.");
    const profile = snapshot.data(); const settings = accessSettingsFrom(request.data?.accessSettings || profile.accessSettings || {});
    const branchName = "dev-orbita-" + String(profile.githubUsername || "").toLowerCase();
    const grant = await provisionGithubAccess(profile.githubUsername, branchName, settings);
    await target.set({ accessSettings: settings, branchName, githubAccessStatus: grant.status, githubInvitationUrl: grant.invitationUrl, githubInvitationId: grant.invitationId, githubAccessUpdatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { status: "active", branchName, accessSettings: settings, ...grant };
  }
  if (action === "decide") {
    const targetUid = request.data?.uid;
    const decision = request.data?.decision;
    if (typeof targetUid !== "string" || !targetUid || targetUid.length > 128) {
      throw new HttpsError("invalid-argument", "Sócio inválido.");
    }
    if (!["approve", "reject", "deactivate"].includes(decision)) {
      throw new HttpsError("invalid-argument", "Decisão inválida.");
    }
    const target = contributors().doc(targetUid);
    const snapshot = await target.get();
    if (!snapshot.exists) throw new HttpsError("not-found", "Solicitação DEV não encontrada.");
    const profile = snapshot.data();
    if (decision === "approve") {
      if (profile.status !== "pending") throw new HttpsError("failed-precondition", "A solicitação já foi processada.");
      const accessSettings = accessSettingsFrom(request.data?.accessSettings || {});
      const branchName = "dev-orbita-" + String(profile.githubUsername || "").toLowerCase();
      const grant = await provisionGithubAccess(profile.githubUsername, branchName, accessSettings);
      await target.set({
        status: "active",
        branchName,
        accessSettings,
        githubAccessStatus: grant.status,
        githubInvitationUrl: grant.invitationUrl,
        githubInvitationId: grant.invitationId,
        approvedAt: FieldValue.serverTimestamp(),
        approvedBy: uid,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      return { status: "active", branchName, accessSettings, ...grant };
    }
    if (decision === "reject") {
      if (profile.status !== "pending") throw new HttpsError("failed-precondition", "Somente solicitações pendentes podem ser recusadas.");
      await target.set({ status: "rejected", rejectedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { status: "rejected" };
    }
    if (profile.status !== "active") throw new HttpsError("failed-precondition", "O perfil não está ativo.");
    await revokeGithubAccess(profile);
    await target.set({ status: "inactive", githubAccessStatus: profile.githubAccessStatus === "simulated" ? "simulated" : "revoked", deactivatedAt: FieldValue.serverTimestamp(), deactivatedBy: uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { status: "inactive" };
  }

  throw new HttpsError("invalid-argument", "Ação de desenvolvedor inválida.");
});
