import test from "node:test";
import assert from "node:assert/strict";
import { isAncestorComparison, isPublishedPullRequest, publishedPullRequests } from "../src/domain/publishedPullRequests.js";

test("reconhece apenas PRs mescladas e incluídas na main", async () => {
  const sha = "a".repeat(40);
  const direct = { number: 1, merged_at: "date", base: {ref:"main"} };
  const nested = { number: 2, merged_at: "date", base: {ref:"dev"}, merge_commit_sha:sha };
  const unpublished = { ...nested, number:3, merge_commit_sha:"b".repeat(40) };
  const open = { ...direct, number:4, merged_at:null };
  assert.deepEqual((await publishedPullRequests([direct,nested,unpublished,open], id => id === sha)).map(p => p.number), [1,2]);
  assert.equal(await isPublishedPullRequest({...nested, merge_commit_sha:"invalid"}, () => true), false);
});
test("somente comparações com ancestralidade positiva são publicadas", () => {
  for (const status of ["ahead","identical"]) assert.equal(isAncestorComparison(status), true);
  for (const status of ["behind","diverged",undefined]) assert.equal(isAncestorComparison(status), false);
});
