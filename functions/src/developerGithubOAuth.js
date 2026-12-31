import { collaborationProfiles } from "./domain/collaborationProfiles.js";
import { createHash, randomBytes } from "node:crypto";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";

const oauthClientId = defineSecret("GITHUB_DEVELOPER_OAUTH_CLIENT_ID");
const oauthClientSecret = defineSecret("GITHUB_DEVELOPER_OAUTH_CLIENT_SECRET");
const REGION = "southamerica-east1";
const PRODUCTION_ORIGIN = "https://comercio-cloud.onrender.com";
const FRONTEND_ROUTE = "/#/desenvolvedores/portal";
const STATE_TTL_MS = 10 * 60 * 1000;
const githubLoginPattern = /^[a-zA-Z0-9-]{1,39}$/;

function secretValue(secret, name) {
  try {
    const value = String(secret.value() || "").trim();
    if (value) return value;
  } catch { /* Secret Manager may be unavailable; fall back to the environment. */ }
  return String(process.env[name] || "").trim();
}

function projectId() {
  if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
  try {
    return JSON.parse(process.env.FIREBASE_CONFIG || "{}").projectId || "";
  } catch {
    return "";
  }
}

function callbackUrl() {
  const project = projectId();
  if (!project) throw new HttpsError("failed-precondition", "O projeto Firebase não foi identificado.");
  const functionName = "githubDeveloperOAuthCallback";
  return process.env.FUNCTIONS_EMULATOR === "true"
    ? `http://localhost:5001/${project}/${REGION}/${functionName}`
    : `https://${REGION}-${project}.cloudfunctions.net/${functionName}`;
}

function allowedOrigin(origin) {
  if (origin === PRODUCTION_ORIGIN) return true;
  return process.env.FUNCTIONS_EMULATOR === "true"
    && ["http://localhost:5173", "http://127.0.0.1:5173"].includes(origin);
}

function stateRef(state) {
  const id = createHash("sha256").update(state).digest("hex");
  return getFirestore().collection("githubDeveloperOAuthStates").doc(id);
}

function redirectToPartner(res, origin, status) {
  const safeOrigin = allowedOrigin(origin) ? origin : PRODUCTION_ORIGIN;
  res.set("Cache-Control", "no-store");
  res.set("Referrer-Policy", "no-referrer");
  res.redirect(302, `${safeOrigin}${FRONTEND_ROUTE}?github_oauth=${encodeURIComponent(status)}`);
}

export const githubDeveloperOAuthStart = onCall({
  region: REGION,
  timeoutSeconds: 15,
  secrets: [oauthClientId],
}, async request => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  if (request.auth.token.orbitaEmployee === true) throw new HttpsError("permission-denied", "Acesso restrito à loja.");
  const clientId = secretValue(oauthClientId, "GITHUB_DEVELOPER_OAUTH_CLIENT_ID");
  if (!clientId) throw new HttpsError("failed-precondition", "A autenticação GitHub ainda não foi configurada.");

  const origin = String(request.rawRequest.get("origin") || "");
  if (!allowedOrigin(origin)) throw new HttpsError("permission-denied", "Origem do portal não autorizada.");

  const db = getFirestore();
  const [partner, profile] = await Promise.all([
    db.collection("partners").doc(uid).get(),
    db.collection("developerContributors").doc(uid).get(),
  ]);
  if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de colaboração Órbita.");
  if (!collaborationProfiles(partner.get("profiles"), profile.data()).developer) throw new HttpsError("permission-denied", "Ative o perfil DEV.");
  if (profile.exists && ["active", "pending"].includes(profile.get("status"))) {
    throw new HttpsError("failed-precondition", "Finalize ou desative sua solicitação DEV antes de trocar a conta GitHub.");
  }

  const state = randomBytes(32).toString("base64url");
  await stateRef(state).set({
    uid,
    frontendOrigin: origin,
    expiresAt: Date.now() + STATE_TTL_MS,
    createdAt: FieldValue.serverTimestamp(),
  });

  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", clientId);
  authorize.searchParams.set("redirect_uri", callbackUrl());
  authorize.searchParams.set("state", state);
  return { authorizationUrl: authorize.toString() };
});

export const githubDeveloperOAuthCallback = onRequest({
  region: REGION,
  timeoutSeconds: 30,
  secrets: [oauthClientId, oauthClientSecret],
}, async (req, res) => {
  const state = String(req.query?.state || "");
  const originFallback = PRODUCTION_ORIGIN;
  if (req.method !== "GET") {
    res.set("Allow", "GET");
    res.status(405).send("Method not allowed");
    return;
  }

  if (!state || state.length > 200) {
    redirectToPartner(res, originFallback, "error");
    return;
  }

  let stateData;
  try {
    const ref = stateRef(state);
    await getFirestore().runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      const data = snapshot.data();
      if (!snapshot.exists || !data || Number(data.expiresAt) <= Date.now()) {
        if (snapshot.exists) transaction.delete(ref);
        throw new Error("invalid-or-expired-state");
      }
      stateData = data;
      transaction.delete(ref);
    });
  } catch {
    redirectToPartner(res, originFallback, "error");
    return;
  }

  const origin = String(stateData.frontendOrigin || originFallback);
  if (req.query?.error) {
    redirectToPartner(res, origin, "cancelled");
    return;
  }

  const code = String(req.query?.code || "");
  if (!code || code.length > 512) {
    redirectToPartner(res, origin, "error");
    return;
  }

  try {
    const clientId = secretValue(oauthClientId, "GITHUB_DEVELOPER_OAUTH_CLIENT_ID");
    const clientSecret = secretValue(oauthClientSecret, "GITHUB_DEVELOPER_OAUTH_CLIENT_SECRET");
    if (!clientId || !clientSecret) throw new Error("oauth-not-configured");

    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: callbackUrl(),
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error("oauth-exchange-failed");

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenData.access_token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(10000),
    });
    const githubUser = await userResponse.json().catch(() => ({}));
    if (!userResponse.ok || !githubLoginPattern.test(String(githubUser.login || "")) || !githubUser.id) {
      throw new Error("github-identity-failed");
    }

    const db = getFirestore();
    const uid = String(stateData.uid || "");
    const partnerRef = db.collection("partners").doc(uid);
    const profileRef = db.collection("developerContributors").doc(uid);
    await db.runTransaction(async transaction => {
      const [partner, profile] = await Promise.all([
        transaction.get(partnerRef),
        transaction.get(profileRef),
      ]);
      if (!partner.exists) throw new Error("partner-not-found");
      if (profile.exists && ["active", "pending"].includes(profile.get("status"))) {
        throw new Error("developer-request-already-started");
      }
      const partnerData = partner.data() || {};
      const profileData = profile.data() || {};
      transaction.set(profileRef, {
        uid,
        displayName: String(profileData.displayName || partnerData.contact?.name || "Sócio Órbita").slice(0, 80),
        email: String(profileData.email || ""),
        githubUsername: String(githubUser.login),
        githubUserId: Number(githubUser.id),
        githubConnected: true,
        githubConnectionMode: "oauth",
        status: profileData.status === "rejected" ? "rejected" : "not_requested",
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: profileData.createdAt || FieldValue.serverTimestamp(),
      }, { merge: true });
    });

    // O token OAuth serve somente para verificar a identidade e é descartado.
    redirectToPartner(res, origin, "connected");
  } catch (error) {
    console.error("GitHub developer OAuth callback failed", { code: error?.message || "unknown" });
    redirectToPartner(res, origin, "error");
  }
});
