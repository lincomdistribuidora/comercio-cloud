import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  isAllowedSponsorAmount,
  isMercadoPagoAccessToken,
  tokenMatchesEnvironment,
  normalizeSponsorEnvironment,
  verifySignature,
} from "../src/sponsorPayments.js";

test("accepts only the sponsorship price list and the internal one-real test", () => {
  for (const amount of [100, 10000, 100000, 200000, 300000]) assert.equal(isAllowedSponsorAmount(amount), true);
  for (const amount of [0, 1, 99, 101, 9999, 10001, 50000, -100, 1.5, "100"]) assert.equal(isAllowedSponsorAmount(amount), false);
});

test("accepts Mercado Pago test and production access tokens, never Public Keys", () => {
  assert.equal(isMercadoPagoAccessToken("TEST-123456789"), true);
  assert.equal(isMercadoPagoAccessToken("APP_USR-123456789"), true);
  assert.equal(isMercadoPagoAccessToken(" TEST-123456789 "), true);
  for (const token of ["", "TEST-", "APP_USR-", "PUBLIC_KEY-123", "TEST_PUBLIC_KEY", null, 123]) {
    assert.equal(isMercadoPagoAccessToken(token), false);
  }
});

test("validates Mercado Pago webhook signature using request id and payment id", () => {
  const secret = "webhook-test-secret";
  const requestId = "request-123";
  const dataId = "123456789";
  const ts = "1700000000";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret }), true);
  assert.equal(verifySignature({ signature: `ts=${ts};v1=${v1}`, requestId, dataId, secret }), true);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId: dataId.toUpperCase(), secret }), true);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId: "other", dataId, secret }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId: "987654321", secret }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret: "wrong" }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}zz`, requestId, dataId, secret }), false);
  assert.equal(verifySignature({ signature: `ts=bad,v1=${v1}`, requestId, dataId, secret }), false);
  assert.equal(verifySignature({ signature: "", requestId, dataId, secret }), false);
});

test("uses the separately configured secret, not the token prefix, to select environment", () => {
  assert.equal(tokenMatchesEnvironment("TEST-123456", "test"), true);
  assert.equal(tokenMatchesEnvironment("APP_USR-123456", "test"), true);
  assert.equal(tokenMatchesEnvironment("APP_USR-123456", "production"), true);
  assert.equal(tokenMatchesEnvironment("TEST-123456", "production"), true);
  assert.equal(tokenMatchesEnvironment("PUBLIC_KEY-123456", "test"), false);
  assert.equal(tokenMatchesEnvironment("APP_USR-123456", "unknown"), false);
});

test("defaults unknown sponsor payment environment to production", () => {
  assert.equal(normalizeSponsorEnvironment("production"), "production");
  assert.equal(normalizeSponsorEnvironment("test"), "test");
  for (const value of ["", null, "live", "PROD", undefined]) {
    assert.equal(normalizeSponsorEnvironment(value), "production");
  }
});
