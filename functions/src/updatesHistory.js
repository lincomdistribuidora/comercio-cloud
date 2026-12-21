import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { getFirestore } from "firebase-admin/firestore";
import { isAncestorComparison, publishedPullRequests } from "./domain/publishedPullRequests.js";

const githubReadToken = defineSecret("GITHUB_CHANGELOG_TOKEN");
const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;
const PAGE_SIZE = 100;
const PR_PAGE_SIZE = 25;
const ancestryCache = new Map();
const MAX_PAGE = 1000;
const API_ROOT = "https://api.github.com/repos/lincomdistribuidora/comercio-cloud";

function trimCommit(commit) {
  return {
    sha: commit.sha,
    html_url: commit.html_url,
    commit: {
      message: commit.commit?.message || "",
      author: { name: commit.commit?.author?.name || "", date: commit.commit?.author?.date || "" },
      committer: { date: commit.commit?.committer?.date || "" },
    },
  };
}

function publicContributor(pr) {
  if (String(pr.user?.login || "").toLowerCase() === "lincomdistribuidora") return "Yuri Takeo Miyazaki - Órbita";
  const body = String(pr.body || "");
  const section = body.match(/##\s*Cr[eé]dito p[uú]blico da contribui[cç][aã]o[\s\S]*?(?=\n##\s|$)/i)?.[0] || "";
  const allowed = /\[\s*x\s*\]\s*Autorizo exibir meu nome\/apelido na p[aá]gina p[uú]blica de atualiza[cç][oõ]es/i.test(section);
  if (!allowed) return "Contribuidor Órbita";
  const name = section.match(/Nome\/apelido p[uú]blico\s*:\s*([^\n]+)/i)?.[1]?.replace(/[*_`]/g, "").trim();
  return name && name.length <= 60 && !/^_{2,}$/.test(name) ? name : "Contribuidor Órbita";
}

function trimPullRequest(pr) {
  const description = String(pr.body || "").replace(/##\s*Cr[eé]dito p[uú]blico da contribui[cç][aã]o[\s\S]*$/i, "").trim();
  return {
    number: pr.number,
    title: pr.title || "",
    description,
    mergedAt: pr.merged_at,
    html_url: pr.html_url,
    contributorDisplay: publicContributor(pr),
    baseBranch: pr.base?.ref || "main",
  };
}

function getGithubReadToken() {
  // Local-only override: functions/.env.local is loaded by the Functions emulator.
  // Production always uses the Secret Manager value bound to this callable.
  if (process.env.FUNCTIONS_EMULATOR === "true") {
    return String(process.env.GITHUB_CHANGELOG_TOKEN || "").trim();
  }
  try {
    return String(githubReadToken.value() || "").trim();
  } catch {
    return "";
  }
}

async function githubFetch(url, token) {
  if (!token) {
    throw new HttpsError("failed-precondition", "Configure GITHUB_CHANGELOG_TOKEN no ambiente atual.");
  }
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (response.status === 404) {
    throw new HttpsError("failed-precondition", "O token não tem acesso à consulta solicitada. Confira Contents: read e Pull requests: read.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new HttpsError("permission-denied", "O GitHub recusou o token. Confira se está ativo e se possui Contents: read e Pull requests: read.");
  }
  if (!response.ok) throw new HttpsError("unavailable", "O GitHub não conseguiu fornecer o histórico agora. Tente novamente em alguns minutos.");
  return response.json();
}

export const updatesHistory = onCall({
  region: "southamerica-east1",
  cors: true,
  timeoutSeconds: 30,
  minInstances: 0,
  maxInstances: 2,
  secrets: process.env.FUNCTIONS_EMULATOR === "true" ? [] : [githubReadToken],
}, async request => {
  if (request.data?.kind === "commitDetail") {
    if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Entre na sua conta Órbita.");
    const access = await getFirestore().collection("developerContributors").doc(request.auth.uid).get();
    if (!access.exists || access.get("status") !== "active") {
      throw new HttpsError("permission-denied", "Os detalhes do repositório privado estão disponíveis para desenvolvedores Órbita ativos.");
    }
    const sha = request.data?.sha;
    if (typeof sha !== "string" || !/^[a-f0-9]{7,40}$/i.test(sha)) {
      throw new HttpsError("invalid-argument", "Identificador de commit inválido.");
    }
    const commit = await githubFetch(API_ROOT + "/commits/" + encodeURIComponent(sha), getGithubReadToken());
    return {
      commit: trimCommit(commit),
      files: Array.isArray(commit.files) ? commit.files.slice(0, 30).map(file => ({
        filename: String(file.filename || "").slice(0, 300),
        status: String(file.status || "").slice(0, 30),
        additions: Number(file.additions || 0),
        deletions: Number(file.deletions || 0),
        patch: String(file.patch || "").slice(0, 12000),
      })) : [],
    };
  }
  const kind = request.data?.kind === "pullRequests" ? "pullRequests" : request.data?.kind === "commits" || !request.data?.kind ? "commits" : null;
  const page = request.data?.page ?? 1;
  if (!kind) throw new HttpsError("invalid-argument", "Tipo de histórico inválido.");
  if (!Number.isSafeInteger(page) || page < 1 || page > MAX_PAGE) {
    throw new HttpsError("invalid-argument", "Número de página inválido.");
  }
  const cacheKey = kind + ":" + page;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) return cached.result;

  const url = kind === "pullRequests"
    ? API_ROOT + "/pulls?state=closed&sort=updated&direction=desc&per_page=" + PR_PAGE_SIZE + "&page=" + page
    : API_ROOT + "/commits?sha=main&per_page=" + PAGE_SIZE + "&page=" + page;
  const items = await githubFetch(url, getGithubReadToken());
  if (!Array.isArray(items)) throw new HttpsError("data-loss", "O GitHub retornou um histórico em formato inesperado.");

  let result;
  if (kind === "pullRequests") {
    const merged = items.filter(pr => pr.merged_at);
    let mainSha;
    const containsCommit = async sha => {
      if (!mainSha) {
        mainSha = githubFetch(API_ROOT + "/commits/main", getGithubReadToken()).then(commit => commit.sha);
      }
      const target = await mainSha;
      if (sha === target) return true;
      const key = sha + ":" + target;
      if (ancestryCache.has(key)) return ancestryCache.get(key);
      const comparison = await githubFetch(API_ROOT + "/compare/" + sha + "..." + target + "?per_page=1", getGithubReadToken());
      const included = isAncestorComparison(comparison.status);
      ancestryCache.set(key, included);
      if (ancestryCache.size > 500) ancestryCache.delete(ancestryCache.keys().next().value);
      return included;
    };
    const published = await publishedPullRequests(merged, containsCommit);
    result = { page, pullRequests: published.map(trimPullRequest), hasMore: items.length === PR_PAGE_SIZE };
  } else {
    result = { page, commits: items.map(trimCommit), hasMore: items.length === PAGE_SIZE };
  }
  cache.set(cacheKey, { savedAt: Date.now(), result });
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return result;
});
