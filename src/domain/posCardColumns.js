export const DEFAULT_POS_CARD_COLUMNS = 4;
export function posCardColumns(value) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 1 && count <= 8 ? count : DEFAULT_POS_CARD_COLUMNS;
}
