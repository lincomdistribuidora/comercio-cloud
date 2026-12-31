import { collaborationProfiles } from "./domain/collaborationProfiles.js";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { recentQualityArtifacts } from "./qualityArtifacts.js";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { sanitizeFunctionsInventory } from "./domain/functionsInventory.js";
import { buildDeveloperRulesets, preserveLastPushApproval } from "./githubBranchRules.js";

const db = () => getFirestore();
const contributors = () => db().collection("developerContributors");
const githubLoginPattern = /^[a-zA-Z0-9-]{1,39}$/;
const githubAdminToken = defineSecret("GITHUB_DEVELOPER_ADMIN_TOKEN");
const githubRepository = "lincomdistribuidora/comercio-cloud";
const githubOwner = "lincomdistribuidora";
const branchRulesetPrefix = "orbita-dev-";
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
  try { data = raw ? JSON.parse(raw) : null; } catch { /* Invalid response bodies use the safe null fallback. */ }
  return { status: response.status, data };
}

async function githubRequest(path, options = {}) {
  const response = await githubFetch(path, options);
  if (response.status < 200 || response.status >= 300) {
    const reason = String(response.data?.message || "erro sem detalhes").slice(0, 220);
    const planHint = response.status === 404 ? " Em repositório privado, rulesets exigem GitHub Pro, Team ou Enterprise; confirme também o acesso do token ao repositório." : "";
    throw new HttpsError("failed-precondition", "GitHub recusou a operação (HTTP " + response.status + "): " + reason + ". Confira as permissões Administration: write e Contents: write do token." + planHint);
  }
  return response;
}

async function githubRulesetRequest(path, options = {}) {
  try { return await githubRequest(path, options); }
  catch (error) {
    const message = String(error?.message || "");
    if (/HTTP 403/.test(message)) {
      throw new HttpsError("failed-precondition", "O GitHub negou a configuração das regras. Confirme Administration: write no PAT, o escopo do token para comercio-cloud e o plano GitHub Pro (ou superior) para repositório privado. " + message);
    }
    if (/HTTP 404/.test(message)) {
      throw new HttpsError("failed-precondition", "O GitHub não disponibilizou a API de rulesets. Rulesets em repositório privado exigem GitHub Pro, Team ou Enterprise. " + message);
    }
    throw error;
  }
}

async function githubUserId(username) {
  const response = await githubRequest("/users/" + encodeURIComponent(username));
  const id = Number(response.data?.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpsError("failed-precondition", "O GitHub não retornou um identificador válido para @" + username + ".");
  return id;
}

async function syncGithubRules(activeOverrides = []) {
  const snapshot = await contributors().where("status", "==", "active").limit(200).get();
  if (snapshot.size >= 200) throw new HttpsError("resource-exhausted", "Há 200 ou mais perfis DEV ativos. O Órbita não consegue confirmar o escopo completo das regras com segurança.");
  const profilesByUid = new Map(snapshot.docs.map(doc => [doc.id, { uid: doc.id, ...doc.data() }]));
  for (const profile of activeOverrides) {
    if (profile?.uid && profile.status === "active") profilesByUid.set(profile.uid, profile);
  }
  const profiles = [...profilesByUid.values()].filter(profile => profile.status === "active" && githubLoginPattern.test(String(profile.githubUsername || "")));
  const usernames = profiles.map(profile => String(profile.githubUsername).toLowerCase());
  if (new Set(usernames).size !== usernames.length) throw new HttpsError("failed-precondition", "A mesma conta GitHub está vinculada a mais de um perfil DEV ativo. Resolva a duplicidade antes de sincronizar permissões.");
  const branchOnly = profiles.filter(profile => profile.accessSettings?.branchOnly !== false);
  const repositoryWriters = profiles.filter(profile => profile.accessSettings?.repositoryWrite === true);
  if (branchOnly.length > 73) throw new HttpsError("resource-exhausted", "O limite de rulesets do GitHub foi atingido para branches pessoais. Remova perfis DEV inativos ou use escrita ampla após avaliação da administração.");

  const ownerId = branchOnly.length ? await githubUserId(githubOwner) : null;
  const actorIds = {};
  const actorsToResolve = branchOnly.length ? [...branchOnly, ...repositoryWriters] : [];
  for (const profile of actorsToResolve) {
    const username = String(profile.githubUsername).toLowerCase();
    if (!actorIds[username]) actorIds[username] = await githubUserId(profile.githubUsername);
  }
  const desired = buildDeveloperRulesets(profiles, ownerId, actorIds);
  const listResponse = await githubRulesetRequest("/repos/" + githubRepository + "/rulesets?per_page=100");
  const current = Array.isArray(listResponse.data) ? listResponse.data : [];
  const desiredNames = new Set(desired.map(item => item.name));

  for (const ruleset of desired) {
    const existing = current.find(item => item.name === ruleset.name && item.source_type === "Repository");
    if (existing) {
      const currentDetails = ruleset.name === "orbita-main-pr-review"
        ? (await githubRulesetRequest("/repos/" + githubRepository + "/rulesets/" + existing.id)).data
        : null;
      await githubRulesetRequest("/repos/" + githubRepository + "/rulesets/" + existing.id, { method: "PUT", body: preserveLastPushApproval(ruleset, currentDetails) });
    } else {
      await githubRulesetRequest("/repos/" + githubRepository + "/rulesets", { method: "POST", body: ruleset });
    }
  }

  for (const ruleset of current) {
    if (ruleset.source_type === "Repository" && String(ruleset.name || "").startsWith(branchRulesetPrefix) && !desiredNames.has(ruleset.name)) {
      await githubRulesetRequest("/repos/" + githubRepository + "/rulesets/" + ruleset.id, { method: "DELETE" });
    }
  }
  return { mainPullRequestProtection: true, branchIsolationEnforced: branchOnly.length > 0 };
}

async function provisionGithubAccess(username, branchName, settings, profileOverride) {
  if (process.env.FUNCTIONS_EMULATOR === "true" && !getGithubToken()) return { status: "simulated", invitationUrl: "", invitationId: null };
  if (!githubLoginPattern.test(String(username || ""))) throw new HttpsError("invalid-argument", "Informe um usuário GitHub válido.");
  await githubRequest("/users/" + encodeURIComponent(username));
  const branchPath = "/repos/" + githubRepository + "/git/ref/heads/" + encodeURIComponent(branchName);
  const existingBranch = await githubFetch(branchPath);
  if (existingBranch.status === 404) {
    const mainRef = await githubRequest("/repos/" + githubRepository + "/git/ref/heads/main");
    await githubRequest("/repos/" + githubRepository + "/git/refs", { method: "POST", body: { ref: "refs/heads/" + branchName, sha: mainRef.data.object.sha } });
  } else if (existingBranch.status < 200 || existingBranch.status >= 300) {
    throw new HttpsError("failed-precondition", "Não foi possível verificar a branch " + branchName + " no GitHub (HTTP " + existingBranch.status + ").");
  }

  const profile = { ...profileOverride, status: "active", githubUsername: username, branchName, accessSettings: settings };
  await syncGithubRules([profile]);
  const invite = await githubRequest("/repos/" + githubRepository + "/collaborators/" + encodeURIComponent(username), { method: "PUT", body: { permission: "push" } });
  return { status: invite.status === 201 ? "invited" : "granted", invitationUrl: invite.data?.html_url || (invite.status === 201 ? "https://github.com/" + githubRepository + "/invitations" : ""), invitationId: invite.data?.id || null, branchRulesEnforced: settings.branchOnly };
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
  if (request.auth.token.orbitaEmployee === true) throw new HttpsError("permission-denied", "Acesso restrito à loja.");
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
  timeoutSeconds: 120,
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

  if (action === "functionsInventory" || action === "saveFunctionsInventory") {
    const admin = isPlatformOperator(request.auth.token);
    const inventory = db().doc("platformDevelopment/functionsInventory");
    if (action === "saveFunctionsInventory") {
      if (!admin) throw new HttpsError("permission-denied", "Somente a administração pode publicar o inventário.");
      let report;
      try { report = sanitizeFunctionsInventory(request.data?.report); }
      catch (error) { throw new HttpsError("invalid-argument", error.message); }
      await inventory.set({ report, importedAt: FieldValue.serverTimestamp(), importedBy: uid });
      return { report };
    }
    if (!admin && (await ref.get()).get("status") !== "active") throw new HttpsError("permission-denied", "Acesso exclusivo de desenvolvedores ativos.");
    const stored = await inventory.get();
    return { report: stored.get("report") || null, importedAt: stored.get("importedAt")?.toDate()?.toISOString() || null };
  }

  if (action === "qualityHistory") {
    const profile = await ref.get();
    if (!profile.exists || profile.get("status") !== "active") {
      throw new HttpsError("permission-denied", "O histórico de desenvolvimento está disponível apenas para perfis DEV ativos.");
    }
    if (process.env.FUNCTIONS_EMULATOR === "true" && !getGithubToken()) return { configured: false, reports: [] };
    const response = await githubFetch("/repos/" + githubRepository + "/contents/reports/history.json?ref=quality-history");
    if (response.status !== 404 && (response.status < 200 || response.status >= 300)) {
      throw new HttpsError("unavailable", "Não foi possível carregar o histórico de qualidade do GitHub (HTTP " + response.status + ").");
    }
    let stored = { reports: [] };
    if (response.status !== 404) {
      try { stored = JSON.parse(Buffer.from(String(response.data?.content || ""), "base64").toString("utf8")); }
      catch { throw new HttpsError("data-loss", "O histórico de qualidade armazenado no GitHub está inválido."); }
    }
    let warning = "";
    try {
      const recent = await recentQualityArtifacts(getGithubToken());
      const byId = new Map([...(stored.reports || []), ...recent].map(report => [report.id, report]));
      stored = { reports: [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)) };
    } catch (error) {
      warning = String(error.message || "Não foi possível consultar os artifacts do GitHub Actions.").slice(0, 250);
    }
    const reports = Array.isArray(stored?.reports) ? stored.reports.slice(-50).reverse().map(item => ({
      id: String(item.id || "").slice(0, 80),
      createdAt: String(item.createdAt || "").slice(0, 40),
      version: String(item.version || "").slice(0, 24),
      branch: String(item.branch || "").slice(0, 120),
      commit: String(item.commit || "").slice(0, 40),
      runId: String(item.runId || "").slice(0, 32),
      runUrl: /^https:\/\/github\.com\/lincomdistribuidora\/comercio-cloud\/actions\/runs\/[0-9]+$/.test(String(item.runUrl || "")) ? item.runUrl : "",
      lint: {
        status: String(item.lint?.status || "unknown"),
        errors: Number.isSafeInteger(item.lint?.errors) ? item.lint.errors : null,
        warnings: Number.isSafeInteger(item.lint?.warnings) ? item.lint.warnings : null,
        findings: Array.isArray(item.lint?.findings) ? item.lint.findings.slice(0, 30).map(finding => ({
          file: String(finding.file || "").slice(0, 180),
          line: Number.isSafeInteger(finding.line) ? finding.line : null,
          rule: String(finding.rule || "").slice(0, 100),
          severity: finding.severity === 2 ? 2 : 1,
          message: String(finding.message || "").slice(0, 280),
        })) : [],
      },
      buildMetrics: item.buildMetrics && Number.isSafeInteger(item.buildMetrics.totalBytes) && item.buildMetrics.totalBytes >= 0 ? {
        measuredAt: String(item.buildMetrics.measuredAt || "").slice(0, 40),
        assetCount: Number.isSafeInteger(item.buildMetrics.assetCount) ? item.buildMetrics.assetCount : null,
        totalBytes: item.buildMetrics.totalBytes,
        totalGzipBytes: Number.isSafeInteger(item.buildMetrics.totalGzipBytes) ? item.buildMetrics.totalGzipBytes : null,
        javascript: item.buildMetrics.javascript && Number.isSafeInteger(item.buildMetrics.javascript.bytes) ? {
          assetCount: Number(item.buildMetrics.javascript.assetCount || 0),
          bytes: item.buildMetrics.javascript.bytes,
          gzipBytes: Number.isSafeInteger(item.buildMetrics.javascript.gzipBytes) ? item.buildMetrics.javascript.gzipBytes : null,
        } : null,
        styles: item.buildMetrics.styles && Number.isSafeInteger(item.buildMetrics.styles.bytes) ? {
          assetCount: Number(item.buildMetrics.styles.assetCount || 0),
          bytes: item.buildMetrics.styles.bytes,
          gzipBytes: Number.isSafeInteger(item.buildMetrics.styles.gzipBytes) ? item.buildMetrics.styles.gzipBytes : null,
        } : null,
        largestAssets: Array.isArray(item.buildMetrics.largestAssets) ? item.buildMetrics.largestAssets.slice(0, 8).map(asset => ({
          name: String(asset.name || "").slice(0, 180),
          bytes: Number.isSafeInteger(asset.bytes) ? asset.bytes : 0,
          gzipBytes: Number.isSafeInteger(asset.gzipBytes) ? asset.gzipBytes : null,
        })) : [],
      } : null,
      checks: {
        buildMetrics: String(item.checks?.buildMetrics || "unknown"),
        tests: String(item.checks?.tests || "unknown"),
        functionsTests: String(item.checks?.functionsTests || "unknown"),
        functionsCheck: String(item.checks?.functionsCheck || "unknown"),
        build: String(item.checks?.build || "unknown"),
        securityAudit: String(item.checks?.securityAudit || "unknown"),
      },
      vulnerabilities: Object.fromEntries(["critical", "high", "moderate", "low"].map(level => [
        level, Number.isSafeInteger(item.vulnerabilities?.[level]) ? item.vulnerabilities[level] : null,
      ])),
      sonar: {
        status: String(item.sonar?.status || "not_configured"),
        coverage: Number.isFinite(item.sonar?.coverage) && item.sonar.coverage >= 0 && item.sonar.coverage <= 100 ? item.sonar.coverage : null,
        qualityGate: String(item.sonar?.qualityGate || "not_configured"),
      },
    })) : [];
    return { configured: true, reports, warning };
  }


  if (action === "connectLocal") {
    if (process.env.FUNCTIONS_EMULATOR !== "true") {
      throw new HttpsError("failed-precondition", "O vínculo simulado só funciona no Firebase Emulator.");
    }
    const username = request.data?.githubUsername;
    if (typeof username !== "string" || !githubLoginPattern.test(username)) {
      throw new HttpsError("invalid-argument", "Informe um usuário GitHub válido.");
    }
    const partner = await db().collection("partners").doc(uid).get();
    if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de colaboração Órbita.");
    const existing = await ref.get();
    if (!collaborationProfiles(partner.get("profiles"), existing.data()).developer) throw new HttpsError("permission-denied", "Ative o perfil DEV.");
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
    if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de colaboração Órbita.");
    const data = profile.data() || {};
    if (!collaborationProfiles(partner.get("profiles"), data).developer) throw new HttpsError("permission-denied", "Ative o perfil DEV.");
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
        portfolio: data.portfolio ? {
          displayName: String(data.portfolio.displayName || ""),
          headline: String(data.portfolio.headline || ""),
          bio: String(data.portfolio.bio || ""),
          experience: String(data.portfolio.experience || ""),
          skills: String(data.portfolio.skills || ""),
          linkedinUrl: String(data.portfolio.linkedinUrl || ""),
          websiteUrl: String(data.portfolio.websiteUrl || ""),
          contactEmail: String(data.portfolio.contactEmail || ""),
          contactPhone: String(data.portfolio.contactPhone || ""),
          photoURL: String(data.portfolio.photoURL || ""),
          published: data.portfolio.published === true,
        } : { published: false },
      } : { status: "not_requested", githubUsername: "", branchName: "", portfolio: { published: false } },
    };
  }

  if (action === "savePortfolio") {
    const current = await ref.get();
    if (!current.exists || current.get("status") !== "active") {
      throw new HttpsError("permission-denied", "Somente desenvolvedores aprovados e ativos podem configurar este portfólio.");
    }
    const input = request.data?.portfolio || {};
    const text = (key, max) => String(input[key] || "").trim().slice(0, max);
    const safeUrl = (value, label, hosts = null) => {
      const raw = String(value || "").trim();
      if (!raw) return "";
      let parsed;
      try { parsed = new URL(raw); } catch { throw new HttpsError("invalid-argument", label + " precisa ser um endereço HTTPS válido."); }
      if (parsed.protocol !== "https:" || (hosts && !hosts.some(host => parsed.hostname === host || parsed.hostname.endsWith("." + host)))) {
        throw new HttpsError("invalid-argument", label + " precisa usar um endereço HTTPS válido.");
      }
      return parsed.href.slice(0, 300);
    };
    const contactEmail = text("contactEmail", 160);
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new HttpsError("invalid-argument", "Informe um e-mail público válido.");
    const photoURL = safeUrl(input.photoURL, "A foto", ["firebasestorage.googleapis.com","storage.googleapis.com"]);
    const portfolio = {
      displayName: text("displayName", 80),
      headline: text("headline", 120),
      bio: text("bio", 1000),
      experience: text("experience", 1500),
      skills: text("skills", 500),
      linkedinUrl: safeUrl(input.linkedinUrl, "O LinkedIn", ["linkedin.com"]),
      websiteUrl: safeUrl(input.websiteUrl, "O portfólio"),
      contactEmail,
      contactPhone: text("contactPhone", 40),
      photoURL,
      published: input.published === true,
      updatedAt: FieldValue.serverTimestamp(),
    };
    await ref.set({ portfolio }, { merge: true });
    return { portfolio: { ...portfolio, updatedAt: new Date().toISOString() } };
  }

  if (action === "request") {
    const partner = await db().collection("partners").doc(uid).get();
    if (!partner.exists) throw new HttpsError("failed-precondition", "Conclua primeiro o cadastro de colaboração Órbita.");
    const snapshot = await ref.get();
    const profile = snapshot.data() || {};
    if (!collaborationProfiles(partner.get("profiles"), profile).developer) throw new HttpsError("permission-denied", "Ative o perfil DEV.");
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
    if (snapshot.get("githubAccessStatus") !== "simulated") await syncGithubRules();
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
    const grant = await provisionGithubAccess(profile.githubUsername, branchName, settings, { uid: targetUid, ...profile });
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
      const grant = await provisionGithubAccess(profile.githubUsername, branchName, accessSettings, { uid: targetUid, ...profile });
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
    if (profile.githubAccessStatus !== "simulated") await syncGithubRules();
    return { status: "inactive" };
  }

  throw new HttpsError("invalid-argument", "Ação de desenvolvedor inválida.");
});

