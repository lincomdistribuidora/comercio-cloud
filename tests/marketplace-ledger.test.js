import test from "node:test";
import assert from "node:assert/strict";
import { allocateMarketplacePayment, allocateMarketplaceRefund } from "../src/domain/marketplaceLedger.js";

test("deduz tarifa antes de dividir o líquido em 50/20/30", () => {
  const result = allocateMarketplacePayment({ grossCents: 10000, gatewayFeeCents: 400 });
  assert.deepEqual({
    net: result.netCents,
    partner: result.partnerCents,
    bonus: result.bonusReserveCents,
    operation: result.operationCents,
  }, { net: 9600, partner: 4800, bonus: 1920, operation: 2880 });
  assert.equal(result.partnerCents + result.bonusReserveCents + result.operationCents, result.netCents);
});

test("preserva soma exata em valores que exigem arredondamento", () => {
  const result = allocateMarketplacePayment({ grossCents: 101, gatewayFeeCents: 0 });
  assert.equal(result.partnerCents + result.bonusReserveCents + result.operationCents, 101);
});

test("rejeita valores inválidos e tarifa maior que o pagamento", () => {
  assert.throws(() => allocateMarketplacePayment({ grossCents: 0, gatewayFeeCents: 0 }));
  assert.throws(() => allocateMarketplacePayment({ grossCents: 100, gatewayFeeCents: 101 }));
  assert.throws(() => allocateMarketplacePayment({ grossCents: 100.5, gatewayFeeCents: 0 }));
});

test("calcula reversão sem ultrapassar a alocação original", () => {
  const payment = allocateMarketplacePayment({ grossCents: 10000, gatewayFeeCents: 400 });
  const refund = allocateMarketplaceRefund(payment, 5000);
  assert.equal(refund.status, "reversal-pending-provider-confirmation");
  assert.equal(refund.refundGrossCents, 5000);
  assert.equal(refund.partnerReversalCents + refund.bonusReserveReversalCents + refund.operationReversalCents, refund.refundNetCents);
  assert.ok(refund.partnerReversalCents <= payment.partnerCents);
});

test("não aceita estorno acima do pagamento original", () => {
  const payment = allocateMarketplacePayment({ grossCents: 10000, gatewayFeeCents: 400 });
  assert.throws(() => allocateMarketplaceRefund(payment, 10001));
});
