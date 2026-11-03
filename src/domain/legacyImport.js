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
        ...(raw.legacyEmbeddedId && String(raw.legacyEmbeddedId) !== sourceId
          ? { aliases: [String(raw.legacyEmbeddedId)] }
          : {}),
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
        const email =
            contacts.find((c) => /mail/i.test(c.tipo))?.valor ||
            String(raw.email || ""),
          phone =
            contacts.find((c) => /telefone|whatsapp/i.test(c.tipo))?.valor ||
            String(raw.telefone || raw.phone || "");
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
/** Migração única da empresa: estoque/saldo são retratos atuais; vendas são histórico sem reaplicar efeitos. */
export function prepareCompanyImport(input, data) {
  const products = prepareLegacyImport(input, "products", data.products),
    customers = prepareLegacyImport(input, "customers", data.customers),
    sales = {
      type: "sales",
      rows: [],
      errors: [],
      warnings: [],
      skipped: 0,
      total: 0,
    };
  if (!Array.isArray(input.vendas))
    sales.errors.push({
      row: 0,
      message: "Arquivo sem coleção vendas. Gere uma nova exportação completa.",
    });
  else if (input.vendas.length > 20000)
    sales.errors.push({
      row: 0,
      message: "Coleção vendas acima de 20.000 registros.",
    });
  else {
    sales.total = input.vendas.length;
    const seen = new Set();
    const productIds = new Set([
        ...input.produtos.map((p) => String(p.id)),
        ...data.products
          .filter((p) => p.legacySource?.projectId === input.sourceProjectId)
          .map((p) => p.legacySource.id),
      ]),
      customerIds = new Set([
        ...input.clientes.map((c) => String(c.id)),
        ...data.customers
          .filter((c) => c.legacySource?.projectId === input.sourceProjectId)
          .map((c) => c.legacySource.id),
      ]);
    input.vendas.forEach((raw, index) => {
      try {
        const sourceId = String(raw.id || "");
        if (!sourceId || seen.has(sourceId))
          throw Error("ID de venda ausente ou repetido.");
        seen.add(sourceId);
        const key = input.sourceProjectId + ":sales:" + sourceId;
        if (data.sales.some((s) => s.legacySource?.key === key)) {
          sales.skipped++;
          return;
        }
        const sourceCustomerId = String(raw.clienteId || raw.cliente?.id || "");
        const customerName = String(
          raw.cliente?.nome || "Cliente não identificado",
        );
        if (
          sourceCustomerId &&
          !customerIds.has(sourceCustomerId) &&
          !findLegacyEntity(
            [...data.customers, ...customers.rows],
            input.sourceProjectId,
            sourceCustomerId,
          )
        )
          sales.warnings.push(
            sourceId +
              ": cliente ausente do cadastro, nome histórico preservado sem vínculo.",
          );
        if (raw.produtos != null && !Array.isArray(raw.produtos))
          throw Error("Lista de produtos histórica inválida.");
        if (raw.pagamentos != null && !Array.isArray(raw.pagamentos))
          throw Error("Lista de pagamentos histórica inválida.");
        const items = (raw.produtos || []).map((p) => {
          const quantity = stockNumber(p.quantidade, "Quantidade vendida");
          if (!quantity) throw Error("Quantidade vendida deve ser positiva.");
          const unitPrice = amount(
              p.valorUnitario ?? p.preco,
              "Preço histórico",
            ),
            legacyProductId = String(p.produtoId || ""),
            product = String(p.nome || "Produto histórico");
          if (
            !productIds.has(legacyProductId) &&
            !findLegacyEntity(
              [...data.products, ...products.rows],
              input.sourceProjectId,
              legacyProductId,
            )
          )
            sales.warnings.push(
              sourceId +
                ": produto " +
                product +
                " sem cadastro atual; snapshot histórico preservado.",
            );
          return {
            legacyProductId,
            product,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
          };
        });
        const computed = items.reduce((n, i) => n + i.total, 0);
        if (!Number.isSafeInteger(computed))
          throw Error("Soma histórica excede limite numérico.");
        const total = amount(
          raw.valor ?? raw.valorTotal ?? computed / 100,
          "Total histórico",
        );
        if (total !== computed)
          sales.warnings.push(
            sourceId +
              ": total registrado difere da soma dos itens; preservado total da origem.",
          );
        const methods = {
          Dinheiro: "cash",
          Pix: "pix",
          Débito: "debit_card",
          Crédito: "credit_card",
        };
        const payments = (raw.pagamentos || []).map((p) => {
          const method = methods[p.forma];
          if (!method)
            throw Error("Forma de pagamento histórica desconhecida.");
          return { method, amount: amount(p.valor, "Pagamento histórico") };
        });
        const paid = payments.reduce((n, p) => n + p.amount, 0);
        if (!Number.isSafeInteger(paid)) throw Error("Soma dos pagamentos excede limite numérico.");
        // O formulário antigo admite lançamentos somente com pagamentos.
        if (!items.length) {
          if (!paid) throw Error("Registro sem mercadorias e sem pagamento positivo.");
          sales.warnings.push(sourceId + ": lançamento sem mercadorias; pagamentos e total da origem preservados apenas como histórico, sem reaplicar saldo ou caixa.");
        }
        if (
          raw.pagamentoRecebido != null &&
          amount(raw.pagamentoRecebido, "Recebido histórico") !== paid
        )
          sales.warnings.push(
            sourceId +
              ": pagamentoRecebido difere da lista de pagamentos; lista preservada.",
          );
        const rawDate = raw.criadoEm,
          date =
            typeof rawDate === "string"
              ? new Date(rawDate)
              : new Date(Number(rawDate?.seconds ?? rawDate?._seconds) * 1000);
        if (!Number.isFinite(date.getTime()))
          throw Error("Data da venda inválida.");
        sales.rows.push({
          items,
          payments,
          total,
          date: date.toISOString(),
          customerName,
          legacyCustomerId: sourceCustomerId,
          legacyStatus: String(raw.status || ""),
          legacyType: String(raw.tipo || ""),
          legacyPaymentOnly: !items.length,
          legacyOutstanding: Math.max(0, total - paid),
          historical: true,
          status: "completed",
          outstanding: 0,
          product: items.length ? items.map((i) => i.product).join(", ") : "Lançamento histórico sem mercadorias",
          quantity: items.reduce((n, i) => n + i.quantity, 0),
          legacySource: { key, projectId: input.sourceProjectId, id: sourceId },
        });
      } catch (e) {
        sales.errors.push({ row: index + 1, message: e.message });
      }
    });
  }
  const groups = [products, customers, sales];
  return {
    groups,
    errors: groups.flatMap((g) =>
      g.errors.map((e) => ({ ...e, type: g.type })),
    ),
    warnings: groups.flatMap((g) => g.warnings),
    total: groups.reduce((n, g) => n + g.total, 0),
    ready: groups.reduce((n, g) => n + g.rows.length, 0),
    skipped: groups.reduce((n, g) => n + g.skipped, 0),
    projectId: input.sourceProjectId,
  };
}

/** Nunca resolve alias ambíguo: mantém snapshot sem vínculo para conferência. */
export function findLegacyEntity(rows, projectId, id) {
  const same = rows.filter((r) => r.legacySource?.projectId === projectId);
  const exact = same.find((r) => r.legacySource.id === id);
  if (exact) return exact;
  const aliases = same.filter((r) => r.legacySource.aliases?.includes(id));
  return aliases.length === 1 ? aliases[0] : undefined;
}
