export const DEFAULT_STOCK_ENTRY_REASONS = [
  "Entrada de produto novo na empresa",
  "Início de cadastro no sistema - Órbita",
  "Reposição de estoque",
  "Entrada por compra",
];

export function validateStockEntryReasons(value) {
  if (!Array.isArray(value) || !value.length || value.length > 30)
    throw Error("Mantenha de 1 a 30 motivos de entrada.");
  const seen = new Set();
  return value.map(reason => {
    if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 200)
      throw Error("Cada motivo deve ter de 1 a 200 caracteres.");
    const clean = reason.trim();
    const key = clean.toLocaleLowerCase("pt-BR");
    if (seen.has(key)) throw Error("Existem motivos de entrada repetidos.");
    seen.add(key);
    return clean;
  });
}

export function stockEntryReasons(settings) {
  try { return validateStockEntryReasons(settings?.stockEntryReasons); }
  catch { return [...DEFAULT_STOCK_ENTRY_REASONS]; }
}
