import test from "node:test";
import assert from "node:assert/strict";
import { buildDeveloperRulesets, preserveLastPushApproval } from "../src/githubBranchRules.js";

test("main sempre exige PR aprovado por code owner", () => {
  const [main] = buildDeveloperRulesets([], 1, {});
  assert.equal(main.name, "orbita-main-pr-review");
  assert.deepEqual(main.conditions.ref_name.include, ["refs/heads/main"]);
  assert.deepEqual(main.rules[0].parameters.required_approving_review_count, 1);
  assert.equal(main.rules[0].parameters.require_code_owner_review, true);
  assert.equal(main.rules[0].parameters.require_last_push_approval, true);
});

test("branch-only só libera a branch individual e bloqueia criação e escrita nas outras", () => {
  const profiles = [
    { status: "active", githubUsername: "devone", branchName: "dev-orbita-devone", accessSettings: { branchOnly: true } },
    { status: "active", githubUsername: "widewriter", accessSettings: { branchOnly: false, repositoryWrite: true } },
  ];
  const rulesets = buildDeveloperRulesets(profiles, 10, { devone: 20, widewriter: 30 });
  const isolation = rulesets.find(item => item.name === "orbita-dev-branch-isolation");
  const personal = rulesets.find(item => item.name === "orbita-dev-branch-devone");
  assert.deepEqual(isolation.conditions.ref_name.exclude, ["refs/heads/main", "refs/heads/dev-orbita-devone"]);
  assert.deepEqual(isolation.rules.map(rule => rule.type), ["creation", "update", "deletion"]);
  assert.deepEqual(isolation.bypass_actors.map(item => item.actor_id), [10, 30]);
  assert.deepEqual(personal.conditions.ref_name.include, ["refs/heads/dev-orbita-devone"]);
  assert.deepEqual(personal.bypass_actors.map(item => item.actor_id), [10, 20]);
});

test("escrita ampla não cria regra de branch pessoal para o desenvolvedor", () => {
  const profiles = [{ status: "active", githubUsername: "widewriter", accessSettings: { branchOnly: false, repositoryWrite: true } }];
  const rulesets = buildDeveloperRulesets(profiles, 10, { widewriter: 30 });
  assert.equal(rulesets.length, 1);
  assert.equal(rulesets[0].name, "orbita-main-pr-review");
});


test("resync honors explicit last-push preference without weakening other protections", () => {
  const [main] = buildDeveloperRulesets([], 1, {});
  const updated = preserveLastPushApproval(main, {rules:[{type:"pull_request", parameters:{require_last_push_approval:false}}]});
  assert.equal(updated.rules[0].parameters.require_last_push_approval,false);
  assert.equal(updated.rules[0].parameters.require_code_owner_review,true);
  assert.equal(updated.rules[0].parameters.required_approving_review_count,1);
  assert.equal(preserveLastPushApproval(main, null).rules[0].parameters.require_last_push_approval,true);
});
