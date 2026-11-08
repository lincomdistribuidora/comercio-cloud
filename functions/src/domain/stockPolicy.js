/**
 * Define se uma venda pode consumir mais unidades do que o saldo disponível.
 * A autorização para saldo negativo é uma política explícita do estabelecimento.
 */
export function canSellWithStock(stock, quantity, allowNegativeStock = false) {
  if (!Number.isSafeInteger(stock) || !Number.isSafeInteger(quantity) || quantity <= 0)
    return false;
  return stock >= quantity || allowNegativeStock === true;
}
