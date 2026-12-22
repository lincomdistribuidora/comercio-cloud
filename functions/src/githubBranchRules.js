const ref = name => "refs/heads/" + name;
const actor = id => ({ actor_id: id, actor_type: "User", bypass_mode: "always" });

export function buildDeveloperRulesets(profiles = [], ownerId, actorIds = {}) {
  const active = profiles.filter(profile => profile?.status === "active" && profile.githubUsername);
  const branchOnly = active.filter(profile => profile.accessSettings?.branchOnly !== false);
  const repositoryWriters = active.filter(profile => profile.accessSettings?.repositoryWrite === true);
  const branchRefs = [...new Set(branchOnly.map(profile => ref(profile.branchName || ("dev-orbita-" + profile.githubUsername.toLowerCase()))))];
  const mainReview = {
    name: "orbita-main-pr-review",
    target: "branch",
    enforcement: "active",
    bypass_actors: [],
    conditions: { ref_name: { include: [ref("main")], exclude: [] } },
    rules: [{
      type: "pull_request",
      parameters: {
        allowed_merge_methods: ["merge", "squash", "rebase"],
        dismiss_stale_reviews_on_push: true,
        require_code_owner_review: true,
        require_last_push_approval: true,
        required_approving_review_count: 1,
        required_review_thread_resolution: true,
      },
    }],
  };

  const rulesets = [mainReview];
  if (!branchOnly.length) return rulesets;

  const bypassActors = [actor(ownerId)];
  for (const profile of repositoryWriters) {
    const id = actorIds[String(profile.githubUsername).toLowerCase()];
    if (id && !bypassActors.some(item => item.actor_id === id)) bypassActors.push(actor(id));
  }

  rulesets.push({
    name: "orbita-dev-branch-isolation",
    target: "branch",
    enforcement: "active",
    bypass_actors: bypassActors,
    conditions: { ref_name: { include: ["~ALL"], exclude: [ref("main"), ...branchRefs] } },
    rules: [
      { type: "creation" },
      { type: "update", parameters: { update_allows_fetch_and_merge: false } },
      { type: "deletion" },
    ],
  });

  for (const profile of branchOnly) {
    const username = String(profile.githubUsername).toLowerCase();
    const userId = actorIds[username];
    const branchName = profile.branchName || ("dev-orbita-" + username);
    if (!userId) throw new Error("Missing GitHub actor ID for " + username);
    rulesets.push({
      name: "orbita-dev-branch-" + username,
      target: "branch",
      enforcement: "active",
      bypass_actors: [actor(ownerId), actor(userId)],
      conditions: { ref_name: { include: [ref(branchName)], exclude: [] } },
      rules: [{ type: "update", parameters: { update_allows_fetch_and_merge: false } }],
    });
  }

  return rulesets;
}


/** Respect the administrator's explicit last-push approval preference on resynchronization. */
export function preserveLastPushApproval(desired, existing) {
  if (desired.name !== "orbita-main-pr-review") return desired;
  const current = existing?.rules?.find(rule => rule.type === "pull_request")?.parameters?.require_last_push_approval;
  if (typeof current !== "boolean") return desired;
  return {...desired, rules: desired.rules.map(rule=>rule.type==="pull_request"?{...rule,parameters:{...rule.parameters,require_last_push_approval:current}}:rule)};
}
