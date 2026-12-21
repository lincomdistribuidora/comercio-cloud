// Uma PR de outra branch só é publicada quando seu commit alcança a main.
export function isPublishedPullRequest(pr, containsCommit) {
  if (!pr?.merged_at) return Promise.resolve(false);
  if (pr.base?.ref === "main") return Promise.resolve(true);
  if (!/^[a-f0-9]{40}$/i.test(pr.merge_commit_sha || "")) return Promise.resolve(false);
  return Promise.resolve(containsCommit(pr.merge_commit_sha));
}

export function isAncestorComparison(status) {
  return status === "ahead" || status === "identical";
}

export async function publishedPullRequests(candidates, containsCommit) {
  const result = [];
  // Limita consultas simultâneas ao GitHub.
  for (let i = 0; i < candidates.length; i += 4) {
    const batch = candidates.slice(i, i + 4);
    const matches = await Promise.all(batch.map(pr => isPublishedPullRequest(pr, containsCommit)));
    result.push(...batch.filter((_, index) => matches[index]));
  }
  return result;
}
