import test from "node:test";
import assert from "node:assert/strict";
import { quoteInput, quoteKeypadInput, quoteLine, quotePriceText, quoteTotal, quoteUnitCents } from "../src/domain/saleQuote.js";

test("simulação da comanda soma 2 × 6,00 e 5 × 3,50 exatamente em centavos", () => {
  const lines = [quoteLine("2", "6"), quoteLine("5", "3,5", "Produto")];
  assert.equal(lines[0].totalCents,1200);
  assert.equal(lines[1].totalCents,1750);
  assert.equal(quoteTotal(lines),2950);
  assert.equal(quoteTotal(lines.slice(1)),1750);
});
test("simulação aceita preço de produto e alteração avulsa, sem arredondar ponto flutuante", () => {
  assert.equal(quotePriceText(350),"3,50");
  assert.equal(quoteLine("3",quotePriceText(199),"Bebida").totalCents,597);
  assert.equal(quoteLine("3","2,10","Bebida").totalCents,630);
  assert.equal(quoteLine("3","0,01").totalCents,3);
});
test("validação e teclado recusam valor ou quantidade inválidos", () => {
  assert.equal(quoteUnitCents(""),null);
  assert.equal(quoteUnitCents("3,555"),null);
  assert.equal(quoteLine("0","6"),null);
  assert.equal(quoteLine("-2","6"),null);
  assert.equal(quoteLine("1,5","6"),null);
  assert.equal(quoteLine("1000000","999999999,99"),null);
  assert.equal(quoteTotal([{totalCents:Number.MAX_SAFE_INTEGER},{totalCents:1}]),null);
  assert.equal(quoteKeypadInput("1","5","quantity",true),"5");
  assert.equal(quoteKeypadInput("3",",","price"),"3,");
  assert.equal(quoteKeypadInput("3,5","0","price"),"3,50");
  assert.equal(quoteKeypadInput("3,50","1","price"),"3,50");
  assert.equal(quoteKeypadInput("3,50","backspace","price"),"3,5");
  assert.equal(quoteKeypadInput("3","clear","price"),"");
  assert.equal(quoteInput("3.50","price"),"3,50");
});
