import test from "node:test";
import assert from "node:assert/strict";
import { activeDelegation, eligibleDelegatedDeveloper } from "../src/domain/platformDelegation.js";
import { isPlatformOperator } from "../src/domain/platformOperator.js";

const developer = { status: "active", githubConnected: true, githubUsername: "Intern", githubConnectionMode: "oauth", githubAccessStatus: "granted", branchName: "dev-orbita-intern", accessSettings: { branchOnly: true, repositoryWrite: false } };
const delegation = { status: "approved", githubUsername: "intern", branchName: "dev-orbita-intern" };
test("a delegação exige DEV confirmado, escopo pessoal e aprovação", () => {
  assert.equal(activeDelegation(delegation, developer), true);
  for (const status of ["pending", "revoked", "rejected"]) assert.equal(activeDelegation({...delegation,status}, developer), false);
  assert.equal(activeDelegation(delegation, {...developer,status:"inactive"}), false);
  assert.equal(activeDelegation(delegation, {...developer,githubAccessStatus:"invited"}), false);
  assert.equal(activeDelegation(delegation, {...developer,githubConnected:false}), false);
  assert.equal(activeDelegation(delegation, {...developer,accessSettings:{branchOnly:false,repositoryWrite:true}}), false);
  assert.equal(activeDelegation(delegation, {...developer,branchName:"dev"}), false);
  assert.equal(activeDelegation({...delegation,githubUsername:"someone"}, developer), false);
  assert.equal(isPlatformOperator({email_verified:true,email:"intern@example.com",platformDelegate:true}), false);
});
test("GitHub simulado nunca autoriza delegação em produção", () => {
  const simulated = {...developer, githubConnectionMode:"emulator", githubAccessStatus:"simulated"};
  assert.equal(eligibleDelegatedDeveloper(simulated), false);
  assert.equal(activeDelegation(delegation, simulated, true), true);
});
