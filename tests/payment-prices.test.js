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

import { discountPrice, unitFromPackage, validatePaymentMethods } from "../functions/src/domain/paymentPrices.js";

test("desconto de Pix e dinheiro acompanha o preço base e usa centavos", () => {
  const rows = validatePaymentPrices([
    { id:"cash", label:"Dinheiro", price:550, discount:{ type:"amount", value:50 } },
    { id:"pix", label:"Pix", price:550, discount:{ type:"percent", value:833 } },
  ],600);
  assert.equal(productUnitPrice({ price:600, paymentPrices:rows },"cash"),550);
  assert.equal(productUnitPrice({ price:600, paymentPrices:rows },"pix"),550);
  assert.equal(productUnitPrice({ price:700, paymentPrices:rows },"cash"),650);
  assert.equal(productUnitPrice({ price:600, paymentPrices:rows },"credit_card"),600);
  assert.equal(unitFromPackage(7200,12),600);
  assert.throws(() => discountPrice(600,{ type:"amount", value:601 }));
  assert.throws(() => discountPrice(600,{ type:"percent", value:10001 }));
});
test("formas ativas da empresa controlam a lista de venda", () => {
  const methods = validatePaymentMethods([
    { id:"pix", label:"Pix", active:true }, { id:"cash", label:"Dinheiro", active:false },
    { id:"custom-vale", label:"Vale", active:true },
  ]);
  assert.deepEqual(paymentChoices([], { paymentMethods:methods }).map(row => row.id),["pix","custom-vale"]);
  assert.throws(() => validatePaymentMethods([{ id:"pix", label:"Pix", active:false }]));
});


test("primeiro produto recebe as quatro formas padrão mesmo sem configuração", () => {
  const ids = ["cash", "pix", "debit_card", "credit_card"];
  assert.deepEqual(paymentChoices([], {}).map(row => row.id), ids);
  assert.deepEqual(paymentChoices([], { paymentMethods:[] }).map(row => row.id), ids);
  const product = { price:600, paymentPrices:validatePaymentPrices([
    { id:"cash", label:"Dinheiro", price:550, discount:{ type:"amount", value:50 } },
    { id:"pix", label:"Pix", price:550, discount:{ type:"amount", value:50 } },
  ], 600) };
  assert.deepEqual(ids.map(id => productUnitPrice(product,id)), [550,550,600,600]);
});


import { salePriceSummary, salePageSize, productDiscountEnabled } from "../functions/src/domain/paymentPrices.js";

test("desconto desabilitado mantém os ajustes e aplica apenas o preço original", () => {
  const product = { price:600, discountEnabled:false, paymentPrices:[
    { id:"pix", label:"Pix", price:550, discount:{ type:"amount", value:50 } },
  ] };
  assert.deepEqual(salePriceSummary(product,"pix"), { original:600, applied:600, discounted:false });
  assert.equal(product.paymentPrices[0].price,550);
  assert.deepEqual(salePriceSummary({ ...product, discountEnabled:true },"pix"), { original:600, applied:550, discounted:true });
  assert.deepEqual(salePriceSummary({ ...product, discountEnabled:true },"cash"), { original:600, applied:600, discounted:false });
  assert.equal(productDiscountEnabled({ paymentPrices:product.paymentPrices }),true);
});
test("paginação usa 20 por padrão e valida a configuração", () => {
  assert.equal(salePageSize(undefined),20);
  assert.equal(salePageSize(40),40);
  assert.equal(salePageSize(101),20);
  assert.equal(salePageSize(0),20);
});

import { adjustmentValue, adjustmentPrice, convertAdjustment } from "../functions/src/domain/paymentPrices.js";
test("ajustes percentuais e preço final aceitam vírgula e mantêm o valor ao trocar o tipo", () => {
  assert.equal(adjustmentValue("10,50"), 1050);
  assert.equal(adjustmentValue("5.50"), 550);
  assert.equal(adjustmentValue(""), null);
  assert.throws(() => adjustmentValue("5,5x"));
  assert.equal(adjustmentPrice(600, "percent", adjustmentValue("10")), 540);
  assert.equal(adjustmentPrice(600, "price", adjustmentValue("5,50")), 550);
  assert.equal(convertAdjustment(600, "amount", "0,60", "percent"), "10,00");
  assert.equal(convertAdjustment(600, "percent", "10", "price"), "5,40");
  assert.equal(convertAdjustment(600, "price", "5,50", "amount"), "0,50");
  assert.throws(() => adjustmentPrice(600, "percent", 10001));
  assert.throws(() => adjustmentPrice(600, "price", 601));
});
