import test from "node:test";
import assert from "node:assert/strict";
import { existingSalePayments, sameSalePayments, prepareSalePaymentEdit } from "../functions/src/domain/salePaymentEdit.js";

const sale = { status:"completed", total:600, payments:[{ method:"cash", amount:600, recordedAt:"old" }] };
test("troca dinheiro por Pix preservando o histórico original", () => {
  const result = prepareSalePaymentEdit(sale, [{ method:"pix", amount:600 }], {}, 600, "now");
  assert.equal(result.changed, true);
  assert.deepEqual(result.previous, sale.payments);
  assert.deepEqual(result.payments, [{ method:"pix", amount:600, recordedAt:"now" }]);
  assert.equal(sale.payments[0].method, "cash");
});
test("mantém horário de pagamentos sem alteração", () => {
  const result = prepareSalePaymentEdit(sale, [{ method:"cash", amount:600 }], {}, 600, "now");
  assert.equal(result.changed, false);
  assert.equal(result.payments[0].recordedAt, "old");
  assert.equal(sameSalePayments(result.previous, result.payments), true);
});
test("valida valores, identificação e cartão", () => {
  assert.throws(() => prepareSalePaymentEdit(sale, [{method:"cash",amount:500}], {}, 600, "now"));
  assert.throws(() => prepareSalePaymentEdit(sale, [{method:"cash",amount:700}], {}, 600, "now"));
  assert.throws(() => prepareSalePaymentEdit(sale, [{method:"debit_card",amount:600}], {}, 600, "now"));
  assert.throws(() => prepareSalePaymentEdit(sale, [{method:"cash",amount:-1}], {}, 600, "now"));
  const result = prepareSalePaymentEdit({...sale,customerId:"c"}, [{method:"debit_card",amount:400}], {}, 600, "now");
  assert.equal(result.paid, 400);
});
test("aceita venda pendente antiga sem pagamento", () => {
  assert.deepEqual(existingSalePayments({status:"pending",total:600}), []);
});
