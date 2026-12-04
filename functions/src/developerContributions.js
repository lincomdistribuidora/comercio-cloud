import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";

const db = () => getFirestore();
const contributors = () => db().collection("developerContributors");
const githubLoginPattern = /^[a-zA-Z0-9-]{1,39}$/;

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
    await ref.set({
      status: "inactive",
      deactivatedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { status: "inactive" };
  }

  if (["list", "decide"].includes(action) && !isPlatformOperator(request.auth.token)) {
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
        };
      }).sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR")),
    };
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
      const requestedAccess = request.data?.accessSettings || {};
      const accessSettings = {
        branchOnly: requestedAccess.branchOnly !== false,
        repositoryWrite: requestedAccess.repositoryWrite === true,
        pullRequestToMain: true,
        requireAdminApproval: true,
      };
      if (accessSettings.branchOnly && accessSettings.repositoryWrite) {
        throw new HttpsError("invalid-argument", "Escolha entre limitar à branch pessoal ou permitir escrita no repositório inteiro.");
      }
      if (!accessSettings.branchOnly && !accessSettings.repositoryWrite) {
        throw new HttpsError("invalid-argument", "Selecione uma política de acesso antes de aprovar.");
      }
      const branchName = "dev-orbita-" + String(profile.githubUsername || "").toLowerCase();
      await target.set({
        status: "active",
        branchName,
        accessSettings,
        githubAccessStatus: "not_configured",
        approvedAt: FieldValue.serverTimestamp(),
        approvedBy: uid,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      return { status: "active", branchName, accessSettings, githubAccessStatus: "not_configured" };
    }
    if (decision === "reject") {
      if (profile.status !== "pending") throw new HttpsError("failed-precondition", "Somente solicitações pendentes podem ser recusadas.");
      await target.set({ status: "rejected", rejectedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { status: "rejected" };
    }
    if (profile.status !== "active") throw new HttpsError("failed-precondition", "O perfil não está ativo.");
    await target.set({ status: "inactive", deactivatedAt: FieldValue.serverTimestamp(), deactivatedBy: uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { status: "inactive" };
  }

  throw new HttpsError("invalid-argument", "Ação de desenvolvedor inválida.");
});
