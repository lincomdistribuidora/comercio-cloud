import test from "node:test";
import assert from "node:assert/strict";
import { calculateUsageCharge } from "../src/domain/usagePricing.js";

const rates = {
  functionCalls: 100,
  firestoreReads: 50,
  firestoreWrites: 200,
  metaCalls: 300,
  responseBytes: 10,
};

test("calcula custo por métrica com divisores próprios e discrimina boleto", () => {
  const result = calculateUsageCharge({
    totals: { functionCalls: 2000, firestoreReads: 1000, firestoreWrites: 500, metaCalls: 1000, responseBytes: 1_000_000_000 },
    rates,
    invoiceFeeCents: 125,
    paymentMethod: "boleto",
  });
  assert.equal(result.usageCents, 100 + 50 + 100 + 300 + 10);
  assert.equal(result.invoiceFeeCents, 125);
  assert.equal(result.totalCents, 685);
  assert.equal(result.complete, true);
  assert.equal(result.billable, true);
});

test("não inclui tarifa de boleto em Pix ou cartão", () => {
  const args = { totals: {}, rates, invoiceFeeCents: 125 };
  assert.equal(calculateUsageCharge({...args, paymentMethod:"pix"}).invoiceFeeCents, 0);
  assert.equal(calculateUsageCharge({...args, paymentMethod:"card"}).invoiceFeeCents, 0);
});

test("não fecha cobrança quando há métricas sem preço configurado", () => {
  const result = calculateUsageCharge({ totals: { functionCalls: 100 }, rates: { functionCalls: 100 } });
  assert.equal(result.complete, false);
  assert.deepEqual(result.unpricedFields, ["firestoreReads", "firestoreWrites", "metaCalls", "responseBytes"]);
  assert.equal(result.billable, false);
});

test("não cobra emissão de boleto quando não existe consumo adicional", () => {
  const result = calculateUsageCharge({ totals: {}, rates, invoiceFeeCents: 125, paymentMethod:"boleto" });
  assert.equal(result.invoiceFeeCents, 0);
  assert.equal(result.totalCents, 0);
});

test("rejeita tarifa de boleto ou meio de pagamento inválidos", () => {
  assert.throws(() => calculateUsageCharge({ invoiceFeeCents: -1 }));
  assert.throws(() => calculateUsageCharge({ paymentMethod: "cash" }));
});
