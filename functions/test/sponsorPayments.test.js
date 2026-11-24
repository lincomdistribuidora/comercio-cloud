import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { isAllowedSponsorAmount, verifySignature } from "../src/sponsorPayments.js";

test("accepts only the sponsorship price list and the internal one-real test", () => {
  for (const amount of [100, 10000, 100000, 200000, 300000]) assert.equal(isAllowedSponsorAmount(amount), true);
  for (const amount of [0, 1, 99, 101, 9999, 10001, 50000, -100, 1.5, "100"]) assert.equal(isAllowedSponsorAmount(amount), false);
});

test("validates Mercado Pago webhook signature using request id and payment id", () => {
  const secret = "webhook-test-secret";
  const requestId = "request-123";
  const dataId = "123456789";
  const ts = "1700000000";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret }), true);\n  assert.equal(verifySignature({ signature: `ts=${ts};v1=${v1}`, requestId, dataId, secret }), true);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId: "other", dataId, secret }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId: "987654321", secret }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret: "wrong" }), false);
  assert.equal(verifySignature({ signature: "", requestId, dataId, secret }), false);
});
