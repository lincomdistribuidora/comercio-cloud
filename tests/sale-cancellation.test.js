import test from "node:test";
import assert from "node:assert/strict";
import { cancellationPayments } from "../functions/src/domain/saleCancellation.js";
import { canEditSale } from "../functions/src/domain/saleAccess.js";

test("cancelamento pendente não gera devolução e venda paga preserva os meios", () => {
  assert.deepEqual(cancellationPayments({ status:"pending", total:100, payments:[{ method:"pix", amount:100 }] }), []);
  assert.deepEqual(cancellationPayments({ status:"completed", total:100, payments:[{ method:"pix", amount:60 }] }), [{ method:"pix", amount:60 }]);
  assert.throws(() => cancellationPayments({ status:"completed", total:100, payments:[{ method:"cash", amount:101 }] }));
});
test("vendedor só cancela suas vendas salvo autorização da empresa", () => {
  const member = { role:"seller", active:true, permissions:["sales.create"] };
  const sale = { actorUid:"other" };
  assert.equal(canEditSale(member, {}, sale, "seller"), false);
  assert.equal(canEditSale(member, { sellerViewAllSales:true, sellerEditAllSales:true }, sale, "seller"), true);
  assert.equal(canEditSale(member, {}, sale, "other"), true);
});
