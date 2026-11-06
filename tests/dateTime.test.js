import test from "node:test";
import assert from "node:assert/strict";
import { formatDateTime } from "../src/domain/dateTime.js";

test("formatDateTime uses dd/MM/yyyy HH:mm:ss", () => {
  const date = new Date(2026, 10, 6, 13, 4, 5);
  assert.equal(formatDateTime(date), "06/11/2026 13:04:05");
});

test("formatDateTime handles invalid dates", () => {
  assert.equal(formatDateTime("invalid-date"), "—");
});
