import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "temp", "quality-reports");
await mkdir(outputDir, { recursive: true });
const owner = "lincomdistribuidora";
const repo = "comercio-cloud";
const branch = "quality-history";
const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
if (!token || repository !== owner + "/" + repo) throw new Error("GITHUB_TOKEN ou repositório de Actions inválido.");
const report = JSON.parse(await readFile(path.join(outputDir, "development-quality-report.json"), "utf8"));
const apiRoot = "https://api.github.com/repos/" + owner + "/" + repo;
class GitHubError extends Error { constructor(status, message) { super(message); this.status = status; } }
async function api(urlPath, method = "GET", body) {
  const response = await fetch(apiRoot + urlPath, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { /* Use a safe null fallback for non-JSON GitHub responses. */ }
  if (!response.ok) throw new GitHubError(response.status, "GitHub API recusou o registro do histórico (HTTP " + response.status + "): " + String(data?.message || "sem detalhes").slice(0, 200));
  return data;
}
for (let attempt = 0; attempt < 5; attempt += 1) {
  let ref = null;
  try { ref = await api("/git/ref/heads/" + branch); }
  catch (error) { if (!(error instanceof GitHubError) || error.status !== 404) throw error; }
  const parentSha = ref?.object?.sha || process.env.GITHUB_SHA;
  if (!parentSha) throw new Error("Não foi possível localizar o commit-base do relatório.");
  let history = { reports: [] };
  if (ref) {
    try {
      const content = await api("/contents/reports/history.json?ref=" + branch);
      history = JSON.parse(Buffer.from(String(content.content || ""), "base64").toString("utf8"));
    } catch (error) {
      if (!(error instanceof GitHubError) || error.status !== 404) throw error;
    }
  }
  const reports = Array.isArray(history?.reports) ? history.reports : [];
  if (!reports.some(item => item.id === report.id)) reports.push(report);
  history = { schemaVersion: 1, updatedAt: new Date().toISOString(), reports: reports.slice(-100) };
  const blob = await api("/git/blobs", "POST", {
    content: Buffer.from(JSON.stringify(history, null, 2) + "\n").toString("base64"),
    encoding: "base64",
  });
  const parentCommit = ref ? await api("/git/commits/" + parentSha) : null;
  const tree = await api("/git/trees", "POST", {
    ...(parentCommit?.tree?.sha ? { base_tree: parentCommit.tree.sha } : {}),
    tree: [{ path: "reports/history.json", mode: "100644", type: "blob", sha: blob.sha }],
  });
  const commit = await api("/git/commits", "POST", {
    message: "ci: registrar qualidade " + report.id,
    tree: tree.sha,
    parents: [parentSha],
  });
  try {
    if (ref) await api("/git/refs/heads/" + branch, "PATCH", { sha: commit.sha, force: false });
    else await api("/git/refs", "POST", { ref: "refs/heads/" + branch, sha: commit.sha });
    console.log("Histórico de qualidade salvo na branch " + branch + " (" + report.id + ").");
    process.exitCode = [
      report.lint?.status,
      report.checks?.tests,
      report.checks?.functionsTests,
      report.checks?.functionsCheck,
      report.checks?.build,
      report.checks?.securityAudit,
      ...(process.env.SONAR_CONFIGURED === "true" ? [report.sonar?.status] : []),
    ].some(status => !["success", "passed"].includes(status)) ? 1 : 0;
    break;
  } catch (error) {
    if (!(error instanceof GitHubError) || ![404, 409, 422].includes(error.status) || attempt === 4) throw error;
    console.log("A branch de histórico foi atualizada em paralelo; tentando novamente.");
  }
}
