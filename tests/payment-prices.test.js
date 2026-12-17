import test from "node:test";
import assert from "node:assert/strict";
import { customPaymentId, paymentChoices, productUnitPrice, validatePaymentPrices } from "../functions/src/domain/paymentPrices.js";
import { projectPendingArchives } from "../src/domain/offlineProjection.js";

test("preços por forma usam centavos e mantêm preço padrão sem configuração", () => {
  const id = customPaymentId("Vale alimentação");
  assert.equal(id, customPaymentId("Vale alimentacao"));
  const product = { id:"p", name:"Produto", price:1000, stock:10,
    paymentPrices:validatePaymentPrices([{ id:"pix", label:"Pix", price:900 }, { id, label:"Vale alimentação", price:1100 }]) };
  assert.equal(productUnitPrice(product,"pix"),900);
  assert.equal(productUnitPrice(product,"cash"),1000);
  assert.equal(productUnitPrice(product,id),1100);
  assert.equal(paymentChoices([product]).at(-1).id,id);
  assert.throws(() => validatePaymentPrices([{ id:"pix", label:"Pix", price:-1 }]));
  assert.throws(() => validatePaymentPrices([{ id:"pix", label:"Pix", price:1 }, { id:"pix", label:"Pix", price:2 }]));
  const result = projectPendingArchives({ products:[product], sales:[] }, [{
    status:"pending", action:"sale", payload:{ requestId:"s", priceMethod:"pix", items:[{ productId:"p", quantity:2 }] },
  }]);
  assert.equal(result.sales[0].total,1800);
  assert.equal(result.products[0].stock,8);
});
test("contagem offline substitui saldo projetado", () => {
  const result = projectPendingArchives({ products:[{ id:"p", stock:10 }] }, [{
    status:"pending", action:"inventoryCount", payload:{ productId:"p", counted:7 },
  }]);
  assert.equal(result.products[0].stock,7);
});
