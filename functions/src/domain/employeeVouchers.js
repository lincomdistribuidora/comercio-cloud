/** Regras puras do extrato de vales; valores monetários sempre em centavos. */
export function employeeVoucherBalance(entries) {
  return entries.reduce(
    (balance, entry) =>
      balance + (entry.kind === "voucher" ? entry.amount : -entry.amount),
    0,
  );
}
export function canCreateEmployeeVoucher(balance, amount, limit) {
  return Number.isSafeInteger(balance) && balance >= 0 &&
    Number.isSafeInteger(amount) && amount > 0 &&
    Number.isSafeInteger(limit) && limit >= 0 &&
    balance + amount <= limit;
}
export function canRegisterEmployeeVoucherPayment(balance, amount) {
  return Number.isSafeInteger(balance) && balance >= 0 &&
    Number.isSafeInteger(amount) && amount > 0 && amount <= balance;
}
