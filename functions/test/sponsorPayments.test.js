import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  isAllowedSponsorAmount,
  isValidSponsorshipType,
  isMercadoPagoAccessToken,
  tokenMatchesEnvironment,
  normalizeSponsorEnvironment,
  isMercadoPagoOrderId,
  createSponsorExternalReference,
  normalizeMercadoPagoErrorDetails,
  extractOrderPayment,
  normalizeOrderPaymentStatus,
  verifySignature,
  SPONSOR_PERIOD_DAYS,
  SPONSOR_GRACE_DAYS,
} from "../src/sponsorPayments.js";

test("uses 30 days of regular sponsorship and 3 additional days of delinquency tolerance", () => {
  assert.equal(SPONSOR_PERIOD_DAYS, 30);
  assert.equal(SPONSOR_GRACE_DAYS, 3);
  assert.equal(SPONSOR_PERIOD_DAYS + SPONSOR_GRACE_DAYS, 33);
});

test("accepts custom sponsorship amounts from R$ 1 to R$ 1 million", () => {
  for (const amount of [100, 101, 1234, 10000, 100000, 100000000]) assert.equal(isAllowedSponsorAmount(amount), true);
  for (const amount of [0, 1, 99, 100000001, -100, 1.5, "100", Number.MAX_SAFE_INTEGER]) assert.equal(isAllowedSponsorAmount(amount), false);
});

test("accepts monthly and one-time sponsorship modes only", () => {
  assert.equal(isValidSponsorshipType("monthly"), true);
  assert.equal(isValidSponsorshipType("one_time"), true);
  for (const value of ["", "daily", "recurring", null, undefined]) assert.equal(isValidSponsorshipType(value), false);
});

test("accepts Mercado Pago test and production access tokens, never Public Keys", () => {
  assert.equal(isMercadoPagoAccessToken("TEST-123456789"), true);
  assert.equal(isMercadoPagoAccessToken("APP_USR-123456789"), true);
  assert.equal(isMercadoPagoAccessToken(" TEST-123456789 "), true);
  for (const token of ["", "TEST-", "APP_USR-", "PUBLIC_KEY-123", "TEST_PUBLIC_KEY", null, 123]) {
    assert.equal(isMercadoPagoAccessToken(token), false);
  }
});

test("accepts alphanumeric Mercado Pago Orders identifiers", () => {
  assert.equal(isMercadoPagoOrderId("ORD01JQ4S4KY8HWQ6NA5PXB65B3D3"), true);
  assert.equal(isMercadoPagoOrderId("ORDTST01KS5AJ6HTK2HRQ3XJ3C2JCKP9"), true);
  for (const id of ["", "123456789", "ORD", "order with spaces", null, 123]) {
    assert.equal(isMercadoPagoOrderId(id), false);
  }
});

test("generates Mercado Pago external_reference using only accepted identifier characters", () => {
  const reference = createSponsorExternalReference("CjoajTi02TaXb081uqfi");
  assert.equal(reference, "orbita_sponsor_CjoajTi02TaXb081uqfi");
  assert.match(reference, /^[A-Za-z0-9_-]+$/);
  assert.equal(reference.includes(":"), false);
  assert.throws(() => createSponsorExternalReference("invalid id"), /Identificador interno/);
});


test("preserves detailed Mercado Pago Orders transaction failures", () => {
  const details = normalizeMercadoPagoErrorDetails({
    errors: [{
      code: "failed",
      message: "The following transactions failed",
      details: ["PAY123: processing_error"],
    }],
    data: {
      id: "ORD123456789",
      status: "failed",
      total_paid_amount: "0.00",
      transactions: {
        payments: [{
          id: "PAY123",
          status: "failed",
          status_detail: "processing_error",
          payment_method: { id: "pix" },
        }],
      },
    },
  }, 402, '{"errors":[]}');
  assert.equal(details.cause[0].code, "failed");
  assert.deepEqual(details.cause[0].details, ["PAY123: processing_error"]);
  assert.equal(details.transaction.statusDetail, "processing_error");
  assert.equal(details.order.totalPaidAmount, "0.00");
  assert.equal(details.status, 402);
});

test("extracts Pix payment data from the Orders transactions structure", () => {
  const order = {
    id: "ORD01JQ4S4KY8HWQ6NA5PXB65B3D3",
    status: "action_required",
    transactions: {
      payments: [{
        id: "1234567890",
        status: "pending",
        amount: "1.00",
        payment_method: {
          id: "pix",
          type: "bank_transfer",
          qr_code: "000201...",
          qr_code_base64: "aGVsbG8=",
        },
      }],
    },
  };
  assert.equal(extractOrderPayment(order).id, "1234567890");
  assert.equal(extractOrderPayment(order).payment_method.qr_code, "000201...");
  assert.equal(normalizeOrderPaymentStatus(order), "pending");
  assert.equal(normalizeOrderPaymentStatus({ status: "processed" }), "pending");
});

test("normalizes an accredited Mercado Pago Orders payment as approved", () => {
  const order = {
    status: "processed",
    transactions: {
      payments: [{
        id: "PAY01M87C14F57K2WABTV1HMDEHJQ",
        status: "processed",
        status_detail: "accredited",
        amount: "1.00",
      }],
    },
  };
  assert.equal(normalizeOrderPaymentStatus(order), "approved");
});

test("does not approve a processed order without the accredited payment detail", () => {
  const order = {
    status: "processed",
    transactions: {
      payments: [{
        status: "processed",
        status_detail: "pending_review_manual",
      }],
    },
  };
  assert.equal(normalizeOrderPaymentStatus(order), "processed");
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

test("validates Orders webhook signature using the exact order id and request id", () => {
  const secret = "webhook-test-secret";
  const requestId = "request-123";
  const dataId = "ORD01JQ4S4KY8HWQ6NA5PXB65B3D3";
  const ts = String(Math.floor(Date.now() / 1000));
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret }), true);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId: dataId.toLowerCase(), secret }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId: "other", dataId, secret }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret: "wrong" }), false);
  assert.equal(verifySignature({ signature: `ts=${ts},v1=${v1}zz`, requestId, dataId, secret }), false);
  assert.equal(verifySignature({ signature: `ts=bad,v1=${v1}`, requestId, dataId, secret }), false);
  assert.equal(verifySignature({ signature: "", requestId, dataId, secret }), false);
});

test("rejects expired or replayed Orders webhook signatures", () => {
  const secret = "webhook-test-secret";
  const requestId = "request-123";
  const dataId = "ORD01JQ4S4KY8HWQ6NA5PXB65B3D3";
  const ts = "1700000000";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  assert.equal(verifySignature({
    signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret,
  }), false);
});

test("rejects malformed webhook signature identifiers", () => {
  assert.equal(verifySignature({
    signature: "ts=1700000000,v1=abc",
    requestId: "request-123",
    dataId: "ORD01JQ4S4KY8HWQ6NA5PXB65B3D3",
    secret: "webhook-test-secret",
  }), false);
});
