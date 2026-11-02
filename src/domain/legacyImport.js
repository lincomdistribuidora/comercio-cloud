/** Converte reais legados (número ou texto pt-BR), rejeitando formatos ambíguos. */
function number(value, field) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const v = value.trim();
    if (/^-?\d+(\.\d{1,2})?$/.test(v)) return Number(v);
    if (/^-?(\d{1,3}(\.\d{3})*|\d+),\d{1,2}$/.test(v))
      return Number(v.replaceAll(".", "").replace(",", "."));
  }
  throw new Error(field + ": número inválido.");
}
function amount(value, field, signed = false) {
  const n = number(value, field);
  if (
    (!signed && n < 0) ||
    Math.abs(n) > 1e9 ||
    Math.abs(n * 100 - Math.round(n * 100)) > 0.00001
  )
    throw new Error(field + ": valor monetário inválido.");
  return Math.round(n * 100);
}
export function stockNumber(value, field = "Estoque") {
  const n = number(value, field);
  if (!Number.isSafeInteger(n) || n < 0 || n > 1e12)
    throw new Error(field + ": informe inteiro não negativo.");
  return n;
}
/** Produz prévia sem mutação; ID de origem e projeto impedem duplicação por reimportação. */
export function prepareLegacyImport(input, type, existing = []) {
  if (!["products", "customers"].includes(type))
    throw new Error("Tipo de importação inválido.");
  if (
    input?.format !== "orbita-legacy-v1" ||
    !input.sourceProjectId ||
    typeof input.sourceProjectId !== "string"
  )
    throw new Error("Use o JSON gerado pelo exportador do sistema antigo.");
  const source = input[type === "products" ? "produtos" : "clientes"];
  if (!Array.isArray(source) || source.length > 20000)
    throw new Error("Coleção ausente ou acima de 20.000 registros.");
  const rows = [],
    errors = [],
    warnings = [],
    seen = new Set();
  let skipped = 0;
  source.forEach((raw, index) => {
    try {
      const sourceId = String(raw?.id || "").trim();
      if (!sourceId || sourceId.length > 200)
        throw new Error("ID de origem ausente ou inválido.");
      if (seen.has(sourceId))
        throw new Error("ID repetido no arquivo: " + sourceId);
      seen.add(sourceId);
      const sourceKey = input.sourceProjectId + ":" + type + ":" + sourceId;
      if (existing.some((e) => e.legacySource?.key === sourceKey)) {
        skipped++;
        return;
      }
      const name = String(raw.nome || "").trim();
      if (!name || name.length > 120)
        throw new Error("Nome ausente ou acima de 120 caracteres.");
      const legacySource = {
        key: sourceKey,
        projectId: input.sourceProjectId,
        id: sourceId,
      };
      if (type === "products") {
        const price = amount(raw.valorVenda ?? raw.preco, "Preço"),
          stock = stockNumber(raw.quantidadeEstoque ?? 0),
          cost = amount(raw.valorCusto ?? raw.custo ?? 0, "Custo");
        if (raw.valorVenda == null && raw.preco != null)
          warnings.push(name + ": preço obtido de preco (valorVenda ausente).");
        if (raw.valorCusto == null && raw.custo == null)
          warnings.push(name + ": custo ausente, será zero.");
        rows.push({
          name,
          sku: String(raw.sku || ""),
          unit: "un",
          packName: "Embalagem",
          packSize: 1,
          price,
          cost,
          stock,
          minStock: stockNumber(raw.estoqueMinimo ?? 0, "Estoque mínimo"),
          legacySource,
        });
      } else {
        const contacts = Array.isArray(raw.contatos)
          ? raw.contatos.map((c) => ({
              tipo: String(c.tipo || ""),
              valor: String(c.valor || ""),
            }))
          : [];
        const email = contacts.find((c) => /mail/i.test(c.tipo))?.valor || "",
          phone =
            contacts.find((c) => /telefone|whatsapp/i.test(c.tipo))?.valor ||
            "";
        rows.push({
          name,
          email,
          phone,
          contacts,
          address:
            raw.endereco && typeof raw.endereco === "object"
              ? structuredClone(raw.endereco)
              : null,
          openingBalance: amount(raw.saldo ?? 0, "Saldo", true),
          legacySource,
        });
      }
    } catch (e) {
      errors.push({ row: index + 1, message: e.message });
    }
  });
  return {
    type,
    projectId: input.sourceProjectId,
    rows,
    errors,
    warnings,
    skipped,
    total: source.length,
  };
}
