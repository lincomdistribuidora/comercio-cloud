import test from "node:test";
import assert from "node:assert/strict";
import { isSponsorPromotionActive, matchesSponsorPaymentOwner, sponsorPromotionEnd } from "../src/domain/sponsorPromotion.js";

const day = 24 * 60 * 60 * 1000;
const confirmedAt = new Date("2026-01-01T12:00:00.000Z");

test("monthly sponsor promotion remains available through its 3-day grace period", () => {
  const payment = { status: "approved", sponsorshipType: "monthly", confirmedAt,
    validUntil: new Date(confirmedAt.getTime() + 30 * day),
    gracePeriodEndsAt: new Date(confirmedAt.getTime() + 33 * day) };
  assert.equal(sponsorPromotionEnd(payment), confirmedAt.getTime() + 33 * day);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 32 * day), true);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 34 * day), false);
});

test("one-time sponsor promotion lasts 30 days", () => {
  const payment = { status: "approved", sponsorshipType: "one_time", confirmedAt };
  assert.equal(sponsorPromotionEnd(payment), confirmedAt.getTime() + 30 * day);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 29 * day), true);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 31 * day), false);
});


test("legacy approved sponsor payment falls back to creation date when confirmation timestamp is missing", () => {
  const payment = { status: "approved", sponsorshipType: "one_time", createdAt: confirmedAt };
  assert.equal(sponsorPromotionEnd(payment), confirmedAt.getTime() + 30 * day);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 29 * day), true);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 31 * day), false);
});

test("legacy monthly approved payment ignores old Pix QR expiration and uses 33-day period", () => {
  const payment = { status: "approved", sponsorshipType: "monthly", createdAt: confirmedAt,
    expiresAt: new Date(confirmedAt.getTime() + day) };
  assert.equal(sponsorPromotionEnd(payment), confirmedAt.getTime() + 33 * day);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 32 * day), true);
  assert.equal(isSponsorPromotionActive(payment, confirmedAt.getTime() + 34 * day), false);
});

test("pending, expired and unconfirmed payments never unlock promotion", () => {
  assert.equal(isSponsorPromotionActive({ status: "pending", sponsorshipType: "monthly", confirmedAt }), false);
  assert.equal(isSponsorPromotionActive({ status: "expired", sponsorshipType: "monthly", confirmedAt }), false);
  assert.equal(isSponsorPromotionActive({ status: "approved", billingStatus: "expired", sponsorshipType: "monthly", confirmedAt }), false);
  assert.equal(isSponsorPromotionActive({ status: "approved", sponsorshipType: "monthly" }), false);
});

test("legacy payment can be matched by verified email only when it has no owner UID", () => {
  assert.equal(matchesSponsorPaymentOwner({ payerEmail: "LINCOM@EXAMPLE.COM" }, "uid-1", "lincom@example.com"), true);
  assert.equal(matchesSponsorPaymentOwner({ ownerUid: "uid-1", payerEmail: "other@example.com" }, "uid-1", "lincom@example.com"), true);
  assert.equal(matchesSponsorPaymentOwner({ ownerUid: "uid-2", payerEmail: "lincom@example.com" }, "uid-1", "lincom@example.com"), false);
  assert.equal(matchesSponsorPaymentOwner({ payerEmail: "other@example.com" }, "uid-1", "lincom@example.com"), false);
  assert.equal(matchesSponsorPaymentOwner({ payerEmail: "lincom@example.com" }, "uid-1", ""), false);
});
