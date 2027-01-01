import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { eligibleDelegatedDeveloper, activeDelegation } from "./domain/platformDelegation.js";

const validUid = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
const deny = () => new HttpsError("permission-denied", "Esta ação requer autorização específica.");
const safeRecord = (uid, value = {}) => ({ uid, status: value.status || "not_requested", githubUsername: value.githubUsername || "", branchName: value.branchName || "", displayName: value.displayName || "", email: value.email || "" });
const emulator = () => process.env.FUNCTIONS_EMULATOR === "true";

export const platformDelegation = onCall({ region: "southamerica-east1", maxInstances: 2 }, async request => {
  const uid = request.auth?.uid;
  const token = request.auth?.token;
  if (!uid || token?.email_verified !== true) throw new HttpsError("unauthenticated", "Entre com uma conta de e-mail verificado.");
  if (token.orbitaEmployee === true) throw deny();
  const action = request.data?.action;
  const db = getFirestore(), delegates = db.collection("platformDelegates"), devs = db.collection("developerContributors");
  const own = delegates.doc(uid), dev = devs.doc(uid);
  const owner = isPlatformOperator(token);
  if (action === "list") {
    if (!owner) throw deny();
    const rows = await delegates.limit(250).get();
    return { profiles: rows.docs.map(row => safeRecord(row.id, row.data())) };
  }
  if (action === "review") {
    if (!owner) throw deny();
    const target = request.data?.uid, decision = request.data?.decision;
    if (!validUid(target) || !["approve", "reject", "revoke"].includes(decision)) throw new HttpsError("invalid-argument", "Solicitação inválida.");
    return db.runTransaction(async tx => {
      const ref = delegates.doc(target), [record, profile] = await Promise.all([tx.get(ref), tx.get(devs.doc(target))]);
      if (!record.exists || (decision !== "revoke" && record.get("status") !== "pending") || (decision === "revoke" && record.get("status") !== "approved")) throw new HttpsError("failed-precondition", "Esta solicitação não está mais disponível.");
      const current = profile.data(), saved = record.data();
      if (decision === "approve" && (!eligibleDelegatedDeveloper(current, emulator()) || saved.githubUsername !== current.githubUsername.toLowerCase() || saved.branchName !== current.branchName)) throw new HttpsError("failed-precondition", "Confirme primeiro o GitHub, a branch pessoal e o acesso DEV ativo.");
      const status = { approve: "approved", reject: "rejected", revoke: "revoked" }[decision];
      tx.update(ref, { status, reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp() });
      return { status };
    });
  }
  if (action === "status") {
    const [record, profile] = await Promise.all([own.get(), dev.get()]);
    const developer = profile.data(), delegation = record.data();
    return { profile: safeRecord(uid, delegation), eligible: eligibleDelegatedDeveloper(developer, emulator()), active: activeDelegation(delegation, developer, emulator()) };
  }
  if (action === "request") return db.runTransaction(async tx => {
    const [record, profile] = await Promise.all([tx.get(own), tx.get(dev)]);
    const developer = profile.data();
    if (!eligibleDelegatedDeveloper(developer, emulator())) throw new HttpsError("failed-precondition", "Seu perfil DEV deve estar aprovado, com GitHub confirmado e acesso limitado à branch pessoal.");
    if (["pending", "approved"].includes(record.get("status"))) throw new HttpsError("failed-precondition", "Já existe uma solicitação ou autorização.");
    tx.set(own, {
      status: "pending", githubUsername: developer.githubUsername.toLowerCase(), branchName: developer.branchName,
      email: String(token.email || "").slice(0, 254), displayName: String(token.name || developer.displayName || "").slice(0, 100),
      requestedAt: FieldValue.serverTimestamp(),
    });
    return { status: "pending" };
  });
  if (action === "requestBranch") {
    const username = String(request.data?.githubUsername || "").trim().toLowerCase();
    if (!/^[a-z0-9-]{1,39}$/.test(username)) throw new HttpsError("invalid-argument", "Informe o GitHub do administrador delegado.");
    const candidates = await delegates.where("githubUsername", "==", username).where("status", "==", "approved").limit(2).get();
    if (candidates.size !== 1 || candidates.docs[0].id === uid) throw new HttpsError("not-found", "Administrador delegado não disponível.");
    const target = candidates.docs[0].ref;
    return db.runTransaction(async tx => {
      const ref = target.collection("branchRequests").doc(uid);
      const [developer, admin, adminDev, previous] = await Promise.all([tx.get(dev), tx.get(target), tx.get(devs.doc(target.id)), tx.get(ref)]);
      if (!eligibleDelegatedDeveloper(developer.data(), emulator()) || !activeDelegation(admin.data(), adminDev.data(), emulator())) throw deny();
      if (["pending", "approved"].includes(previous.get("status"))) throw new HttpsError("already-exists", "Já existe uma solicitação para esta branch.");
      tx.set(ref, { status: "pending", githubUsername: developer.get("githubUsername").toLowerCase(),
        sourceBranch: developer.get("branchName"), branchName: admin.get("branchName"), requestedAt: FieldValue.serverTimestamp() });
      return { status: "pending", branchName: admin.get("branchName") };
    });
  }
  if (action === "branchRequests") {
    const [record, profile] = await Promise.all([own.get(), dev.get()]);
    if (!activeDelegation(record.data(), profile.data(), emulator())) throw deny();
    const list = await own.collection("branchRequests").limit(200).get();
    return { requests: list.docs.map(row => ({ uid: row.id, status: row.get("status"), githubUsername: row.get("githubUsername"), sourceBranch: row.get("sourceBranch"), branchName: row.get("branchName") })).filter(row => row.branchName === profile.get("branchName")) };
  }
  if (action === "reviewBranch") {
    const target = request.data?.uid, decision = request.data?.decision;
    if (!validUid(target) || target === uid || !["approve", "reject", "revoke"].includes(decision)) throw new HttpsError("invalid-argument", "Solicitação inválida.");
    return db.runTransaction(async tx => {
      // The owner of the branch is always the authenticated uid; never accept it from input.
      const ref = own.collection("branchRequests").doc(target);
      const [record, profile, collaborator, proposal] = await Promise.all([tx.get(own), tx.get(dev), tx.get(devs.doc(target)), tx.get(ref)]);
      if (!activeDelegation(record.data(), profile.data(), emulator())) throw deny();
      if (!proposal.exists || proposal.get("branchName") !== profile.get("branchName") ||
          (decision === "revoke" ? proposal.get("status") !== "approved" : proposal.get("status") !== "pending")) throw deny();
      if (decision === "approve" && (!eligibleDelegatedDeveloper(collaborator.data(), emulator()) ||
          collaborator.get("githubUsername").toLowerCase() !== proposal.get("githubUsername") || collaborator.get("branchName") !== proposal.get("sourceBranch"))) throw deny();
      const status = { approve: "approved", reject: "rejected", revoke: "revoked" }[decision];
      tx.update(ref, { status, reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp() });
      // No global DEV approval, GitHub invitation or ruleset mutation. Collaboration is through PRs.
      return { status, branchName: profile.get("branchName") };
    });
  }
  throw new HttpsError("invalid-argument", "Ação desconhecida.");
});
