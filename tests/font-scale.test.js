import test from "node:test";
import assert from "node:assert/strict";
import { initialFontScale, normalizeFontScale, shouldReflowFontScale } from "../src/domain/fontScale.js";

test("device font scale defaults to 100, handles invalid input and clamps between 25 and 200", () => {
  for (const value of [null, undefined, "", "invalid", Infinity]) assert.equal(normalizeFontScale(value), 100);
  assert.equal(normalizeFontScale(1), 25);
  assert.equal(normalizeFontScale(1000), 200);
  assert.equal(normalizeFontScale("125"), 125);
  assert.equal(normalizeFontScale(200), 200);
  assert.equal(normalizeFontScale(201), 200);
  assert.equal(normalizeFontScale(500), 200);
  assert.equal(normalizeFontScale(127), 125);
  assert.equal(normalizeFontScale(128), 130);
  assert.equal(shouldReflowFontScale(170), false);
  assert.equal(shouldReflowFontScale(175), true);
});
test("shared typography respects saved preference, migrates partner legacy and recovers from unavailable storage", () => {
  const storage = entries => ({getItem: key => entries[key] ?? null});
  assert.equal(initialFontScale(storage({"orbita-font-scale":"250", "orbita-partner-font-scale":"125"})), 200);
  assert.equal(initialFontScale(storage({"orbita-partner-font-scale":"150"})), 150);
  assert.equal(initialFontScale(storage({"orbita-partner-font-scale":"500"})), 200);
  assert.equal(initialFontScale(storage({"orbita-font-scale":"125"})), 125);
  assert.equal(initialFontScale(storage({})), 100);
  assert.equal(initialFontScale({getItem:()=>{throw new Error("blocked")}}), 100);
});
