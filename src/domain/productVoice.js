const normalized = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const numberValue = (value) => Number(String(value).replace(",", "."));
const packageName = (value = "") => {
  const word = normalized(value);
  if (/^(caixa|caixas)$/.test(word)) return "Caixa";
  if (/^(fardo|fardos)$/.test(word)) return "Fardo";
  if (/^(pacote|pacotes)$/.test(word)) return "Pacote";
  if (/^(garrafa|garrafas)$/.test(word)) return "Garrafa";
  if (/^(lata|latas)$/.test(word)) return "Lata";
  return value;
};

/**
 * Interpreta ditado contínuo para preencher um rascunho revisável.
 * O estoque mínimo é armazenado na unidade-base; embalagens são convertidas
 * pelo fator de unidades informado na fala.
 */
export function parseProductVoice(transcript = "") {
  const text = String(transcript).trim();
  const clean = normalized(text);
  const fields = {};
  const notes = [];
  const sizeMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*(ml|l|kg|g)\b/i);
  const sizeIndex = sizeMatch?.index ?? -1;
  const sizeLabel = sizeMatch
    ? `${sizeMatch[1].replace(",", ".")} ${sizeMatch[2].toLowerCase()}`
    : "";

  const commandStart = text.match(/^\s*(?:cadastrar|cadastre|criar|adicionar|novo\s+produto|produto)\s*/i);
  let nameSource = text.slice(commandStart?.[0].length || 0);
  const detailsIndex = nameSource.search(/\b(?:categoria|pre[cç]o|preco|valor|custo|compra|estoque\s*m[ií]nimo|na\s+nota|com\s+\d+\s+unidades?)\b/i);
  if (detailsIndex >= 0) nameSource = nameSource.slice(0, detailsIndex);
  if (sizeIndex >= 0) {
    const relativeSizeIndex = sizeIndex - (commandStart?.[0].length || 0);
    if (relativeSizeIndex >= 0) nameSource = nameSource.slice(0, relativeSizeIndex);
  }
  const packWord = nameSource.match(/\b(lata|garrafa|pet|vidro|caixa)\s*$/i)?.[1] || "";
  const inferredName = nameSource
    .replace(/\b(lata|garrafa|pet|vidro|caixa)\s*$/i, "")
    .replace(/[,.\s]+$/, "")
    .trim();
  if (inferredName) {
    fields.name = inferredName.replace(/\b\w/g, (letter) => letter.toUpperCase());
    fields.productFamily = fields.name;
  }
  if (sizeLabel) {
    const unitLabel = packWord ? `${packageName(packWord)} ${sizeLabel}` : sizeLabel;
    fields.variant = unitLabel;
  }

  const explicitCategory = text.match(/\bcategoria\s*(?:de|:)?\s*([^,.;]+?)(?=\s+(?:tamanho|volume|pre[cç]o|preco|valor|custo|compra|estoque)\b|[,.;]|$)/i)?.[1]?.trim();
  if (explicitCategory) fields.category = explicitCategory;
  else if (/\b(coca\s*cola|refrigerante|cerveja|bebida|agua|suco|energetico|leite)\b/.test(clean)) fields.category = "Bebidas";
  else if (/\b(arroz|feijao|macarrao|farinha|acucar|comida|alimento)\b/.test(clean)) fields.category = "Comidas";

  const packageCount =
    text.match(/\b(?:com|de|contendo)\s*(\d+)\s*(?:unidades?|itens?)\s*(?:na|em|por)\s+(caixas?|fardos?|pacotes?)\b/i) ||
    text.match(/\b(caixas?|fardos?|pacotes?)\s*(?:com|de)\s*(\d+)\s*(?:unidades?|itens?)?\b/i) ||
    text.match(/\b(\d+)\s*(?:unidades?|itens?)\s*(?:na|em|por)\s+(caixas?|fardos?|pacotes?)\b/i);
  if (packageCount) {
    const count = Number(packageCount[1]);
    const type = packageCount[2];
    const reverseOrder = /^(caixas?|fardos?|pacotes?)$/i.test(packageCount[1]);
    fields.packSize = reverseOrder ? Number(packageCount[2]) : count;
    fields.packName = packageName(reverseOrder ? packageCount[1] : (type || "Fardo"));
    fields.unit = "un";
  }

  const amountPattern = /(?:r\$\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*reais?)\b/gi;
  const amounts = [...text.matchAll(amountPattern)].map((match) => match[1] || match[2]);
  const explicitSale = text.match(/\b(?:pre[cç]o|valor)\s*(?:de\s*)?(?:venda)?\s*(?:de|por|:)?\s*r?\$?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1];
  const explicitCost = text.match(/\b(?:custo|compra)\s*(?:de|por|:)?\s*r?\$?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1]
    || text.match(/\bvalor\s+de\s+custo\s*(?:de|:)?\s*r?\$?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1];
  if (explicitSale || amounts.length) fields.price = numberValue(explicitSale || amounts[0]);
  if (explicitCost) fields.cost = numberValue(explicitCost);
  else if (amounts.length > 1) {
    fields.cost = numberValue(amounts[1]);
    notes.push("Interpretei o segundo valor falado como custo de compra. Confira antes de salvar.");
  }

  const minimum = text.match(/\best(?:oque)?\s*m[ií]nimo\s*(?:é\s*)?(?:de\s*)?(\d+)\s*(unidades?|un|caixas?|fardos?|pacotes?)?\b/i);
  if (minimum) {
    const count = Number(minimum[1]);
    const unitName = normalized(minimum[2] || "");
    const isPackage = /^(caixas?|fardos?|pacotes?)$/.test(unitName);
    const factor = Number(fields.packSize || 0);
    if (isPackage && !factor) {
      notes.push("Não ouvi quantas unidades vêm em cada embalagem; o estoque mínimo precisa ser confirmado.");
    } else {
      fields.minStock = isPackage ? count * factor : count;
      fields.unit = fields.unit || "un";
      if (isPackage) {
        const label = minimum[2].replace(/s$/i, "");
        notes.push(`Estoque mínimo convertido: ${count} ${label} × ${factor} unidades = ${fields.minStock} unidades.`);
      }
    }
  } else {
    const unitMinimum = text.match(/\bm[ií]nimo\s*(?:de\s*)?(\d+)\s*(unidades?|un|caixas?|fardos?|pacotes?)\b/i);
    if (unitMinimum) {
      const count = Number(unitMinimum[1]);
      const isPackage = /^(caixas?|fardos?|pacotes?)$/.test(normalized(unitMinimum[2]));
      const factor = Number(fields.packSize || 0);
      if (isPackage && !factor) {
        notes.push("Não ouvi quantas unidades vêm em cada embalagem; o estoque mínimo precisa ser confirmado.");
      } else {
        fields.minStock = count * (isPackage ? factor : 1);
        if (isPackage) notes.push(`Estoque mínimo convertido para ${fields.minStock} unidades-base.`);
      }
    }
  }
  if (!fields.unit && (fields.packSize || /\b(unidade|unidades|lata|latas)\b/i.test(text))) fields.unit = "un";

  const required = [
    ["name", "nome do produto"],
    ["price", "preço de venda"],
    ["cost", "custo de compra"],
    ["packName", "tipo de embalagem"],
    ["packSize", "quantidade por embalagem"],
    ["minStock", "estoque mínimo"],
  ];
  const missing = required.filter(([key]) => fields[key] === undefined).map(([, label]) => label);
  return { fields, missing, notes, transcript: text };
}

/** Compara nomes ignorando acentos e diferenças de caixa para sugerir um produto. */
export function matchProductVoice(transcript, products = []) {
  const phrase = normalized(transcript);
  let best = null;
  let bestScore = 0;
  for (const product of products) {
    const name = normalized(product.name);
    const variant = normalized(product.variant);
    const family = normalized(product.productFamily);
    const matches = name && phrase.includes(name);
    if (!matches && !(family && phrase.includes(family))) continue;
    const score =
      (matches ? name.length : family.length) +
      (variant && phrase.includes(variant) ? 100 : 0);
    if (score > bestScore) {
      best = product;
      bestScore = score;
    }
  }
  return best;
}
