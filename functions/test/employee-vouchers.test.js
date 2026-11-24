import test from "node:test";
import assert from "node:assert/strict";
import {
  employeeVoucherBalance,
  canCreateEmployeeVoucher,
  canRegisterEmployeeVoucherPayment,
} from "../src/domain/employeeVouchers.js";

test("calcula saldo somando vales e abatendo pagamentos", () => {
  assert.equal(employeeVoucherBalance([
    { kind: "voucher", amount: 12500 },
    { kind: "voucher", amount: 2500 },
    { kind: "payment", amount: 5000 },
  ]), 10000);
});

test("não permite vale acima do limite individual", () => {
  assert.equal(canCreateEmployeeVoucher(8000, 2000, 10000), true);
  assert.equal(canCreateEmployeeVoucher(8000, 2001, 10000), false);
  assert.equal(canCreateEmployeeVoucher(0, 1, 0), false);
  assert.equal(canCreateEmployeeVoucher(-1, 1, 10000), false);
});

test("pagamento não pode ultrapassar o saldo devedor", () => {
  assert.equal(canRegisterEmployeeVoucherPayment(9000, 9000), true);
  assert.equal(canRegisterEmployeeVoucherPayment(9000, 9001), false);
  assert.equal(canRegisterEmployeeVoucherPayment(0, 1), false);
});
