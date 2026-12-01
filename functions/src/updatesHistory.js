import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

const githubReadToken = defineSecret("GITHUB_CHANGELOG_TOKEN");
const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;
const PAGE_SIZE = 100;
const MAX_PAGE = 1000;
const API_URL = "https://api.github.com/repos/lincomdistribuidora/comercio-cloud/commits";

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

export const updatesHistory = onCall({
  region: "southamerica-east1",
  timeoutSeconds: 30,
  minInstances: 0,
  maxInstances: 3,
  secrets: [githubReadToken],
}, async request => {
  const page = request.data?.page ?? 1;
  if (!Number.isSafeInteger(page) || page < 1 || page > MAX_PAGE) {
    throw new HttpsError("invalid-argument", "Número de página inválido.");
  }

  const cached = cache.get(page);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) return cached.result;

  const response = await fetch(`${API_URL}?sha=main&per_page=${PAGE_SIZE}&page=${page}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${githubReadToken.value()}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  if (response.status === 404) {
    throw new HttpsError("failed-precondition", "O token configurado não tem acesso de leitura ao repositório privado da Órbita.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new HttpsError("permission-denied", "O GitHub recusou o token. Confira se ele está ativo e tem permissão Contents: read.");
  }
  if (!response.ok) {
    throw new HttpsError("unavailable", "O GitHub não conseguiu fornecer o histórico agora. Tente novamente em alguns minutos.");
  }

  const commits = await response.json();
  if (!Array.isArray(commits)) throw new HttpsError("data-loss", "O GitHub retornou um histórico em formato inesperado.");

  const result = { page, commits: commits.map(trimCommit), hasMore: commits.length === PAGE_SIZE };
  cache.set(page, { savedAt: Date.now(), result });
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return result;
});
