import test from "node:test";
import assert from "node:assert/strict";
import {
  allocatePartnerRevenue,
  rankPartnersByNetRevenue,
  distributeAnnualBonusPool,
} from "../src/domain/partnerLedger.js";

test("parceiro recebe 50% do líquido depois da tarifa", () => {
  const result = allocatePartnerRevenue({ grossCents: 10000, gatewayFeeCents: 400 });
  assert.deepEqual({
    net: result.netCents,
    partner: result.partnerCents,
    reserve: result.bonusReserveCents,
    operation: result.operationCents,
  }, { net: 9600, partner: 4800, reserve: 1920, operation: 2880 });
});

test("ranking usa receita líquida de clientes pagantes e peso 2 na primeira metade", () => {
  const ranking = rankPartnersByNetRevenue([
    { id: "c", netRevenueCents: 1000 },
    { id: "a", netRevenueCents: 3000 },
    { id: "d", netRevenueCents: 500 },
    { id: "b", netRevenueCents: 2000 },
    { id: "e", netRevenueCents: 100 },
  ]);
  assert.deepEqual(ranking.map(({ id, rank, weight }) => [id, rank, weight]), [
    ["a", 1, 2], ["b", 2, 2], ["c", 3, 2], ["d", 4, 1], ["e", 5, 1],
  ]);
});

test("reserva anual é distribuída por peso e preserva todos os centavos", () => {
  const result = distributeAnnualBonusPool([
    { id: "a", netRevenueCents: 3000 },
    { id: "b", netRevenueCents: 2000 },
    { id: "c", netRevenueCents: 1000 },
  ], 10001);
  assert.equal(result.reduce((sum, partner) => sum + partner.bonusCents, 0), 10001);
  assert.deepEqual(result.map(({ id, bonusCents }) => [id, bonusCents]), [
    ["a", 4001], ["b", 4000], ["c", 2000],
  ]);
});

test("valida receita, identificador e reserva anual", () => {
  assert.throws(() => rankPartnersByNetRevenue([{ id: "a", netRevenueCents: -1 }]));
  assert.throws(() => rankPartnersByNetRevenue([{ id: "", netRevenueCents: 1 }]));
  assert.throws(() => distributeAnnualBonusPool([], -1));
});
