import test from "node:test";
import assert from "node:assert/strict";
import { canViewSale, canEditSale, draftTime } from "../functions/src/domain/saleAccess.js";
const seller = { role:"seller", active:true, permissions:["sales.create"] };
test("vendedor consulta e edita suas vendas por padrão", () => {
  assert.equal(canViewSale(seller, {}, {actorUid:"a"}, "a"), true);
  assert.equal(canEditSale(seller, {}, {actorUid:"a"}, "a"), true);
  assert.equal(canViewSale(seller, {}, {actorUid:"b"}, "a"), false);
  assert.equal(canEditSale(seller, {}, {actorUid:"b"}, "a"), false);
});
test("acesso a vendas de terceiros exige liberação independente", () => {
  const settings = {sellerViewAllSales:true,sellerEditAllSales:false};
  assert.equal(canViewSale(seller,settings,{actorUid:"b"},"a"),true);
  assert.equal(canEditSale(seller,settings,{actorUid:"b"},"a"),false);
  assert.equal(canEditSale(seller,{...settings,sellerEditAllSales:true},{actorUid:"b"},"a"),true);
  assert.equal(canEditSale(seller,{sellerEditAllSales:true},{actorUid:"b"},"a"),false);
});
test("horários inválidos usam a hora do servidor", () => {
  const now = "2026-12-18T03:00:00.000Z";
  assert.equal(draftTime("invalid",now),now);
  assert.equal(draftTime("2099-01-01T00:00:00.000Z",now),now);
  assert.equal(draftTime("2026-12-18T02:59:00.000Z",now),"2026-12-18T02:59:00.000Z");
});
