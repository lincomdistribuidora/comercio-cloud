import { readQualityArtifact } from "./domain/qualityArtifact.js";

const ROOT = "https://api.github.com/repos/lincomdistribuidora/comercio-cloud";
const MAX_ARCHIVE = 2 * 1024 * 1024;

async function downloadReport(id, token) {
  const response = await fetch(ROOT + "/actions/artifacts/" + id + "/zip", {
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token },
  });
  if (!response.ok || Number(response.headers.get("content-length")) > MAX_ARCHIVE) {
    throw new Error("Não foi possível baixar o relatório de qualidade.");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Artifact vazio.");
  const chunks = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > MAX_ARCHIVE) { await reader.cancel(); throw new Error("Artifact excede o limite."); }
    chunks.push(Buffer.from(value));
  }
  return readQualityArtifact(Buffer.concat(chunks));
}

export async function recentQualityArtifacts(token) {
  const response = await fetch(ROOT + "/actions/artifacts?name=development-quality-report&per_page=20", {
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token },
  });
  if (!response.ok) throw new Error("GitHub Actions recusou a leitura dos relatórios (HTTP " + response.status + "). Confira Actions: read no token.");
  const data = await response.json();
  const artifacts = (data.artifacts || []).filter(item => !item.expired && item.workflow_run?.head_branch === "dev" &&
    Number.isSafeInteger(item.id) && item.id > 0).slice(0, 15);
  const reports = [];
  for (let i = 0; i < artifacts.length; i += 4) {
    const batch = artifacts.slice(i, i + 4);
    reports.push(...await Promise.all(batch.map(item => downloadReport(item.id, token))));
  }
  return reports;
}
