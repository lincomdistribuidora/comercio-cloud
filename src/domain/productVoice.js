const normalized = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const numberValue = (value) => Number(String(value).replace(",", "."));
const spokenNumbers = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5,
  seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16,
  dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30,
  quarenta: 40, cinquenta: 50, cem: 100,
};
const parseSpokenNumber = (value) => {
  const input = normalized(value).trim();
  if (/^\d+$/.test(input)) return Number(input);
  if (spokenNumbers[input] !== undefined) return spokenNumbers[input];
  if (input.includes(" e ")) {
    const parts = input.split(/\s+e\s+/);
    const values = parts.map((part) => spokenNumbers[part]);
    if (values.every((part) => part !== undefined)) return values.reduce((sum, part) => sum + part, 0);
  }
  return null;
};
const packageName = (value = "") => {
  const word = normalized(value).replace(/s$/, "");
  const names = {
    caixa: "Caixa", fardo: "Fardo", pacote: "Pacote", garrafa: "Garrafa",
    lata: "Lata", pet: "PET", vidro: "Vidro", unidade: "Unidade",
  };
  return names[word] || value;
};

/** Interpreta comandos de produto e frases de complemento sem tratar instruções como nome. */
export function parseProductVoice(transcript = "", context = {}) {
  const text = String(transcript).trim();
  const clean = normalized(text);
  const fields = {};
  const notes = [];
  const sizeMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*(ml|l|kg|g)\b/i);
  const sizeLabel = sizeMatch ? `${sizeMatch[1].replace(",", ".")} ${sizeMatch[2].toLowerCase()}` : "";
  const quantityText = text.replace(/(?:vinte|trinta|quarenta|cinquenta)\s+e\s+(?:um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove)|zero|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|cem/gi, (spoken) => String(parseSpokenNumber(spoken)));
    const commandStart = text.match(/^\s*(?:ajustar|ajuste|cadastrar|cadastre|criar|crie|adicionar|adiciona|alterar|altere|editar|edite|atualizar|atualize|preencher|preencha|novo\s+produto|produto)\s*(?:campo\s*)?/i);
  const packageTypeMatch =
    text.match(/\b(?:tipo|nome)\s+(?:(?:de|da)\s+)?embalagem\s*(?:e|é|:|chamada?)\s*(caixas?|fardos?|pacotes?|garrafas?|latas?|pets?|vidros?)\b/i) ||
    text.match(/\bembalagem\s+(?:e|é|:)?\s*(caixas?|fardos?|pacotes?|garrafas?|latas?|pets?|vidros?)\b/i) ||
    text.match(/\b(caixas?|fardos?|pacotes?|garrafas?|latas?|pets?|vidros?)\s+(?:e|é\s+)?(?:o\s+)?tipo\s+de\s+embalagem\b/i);
  if (packageTypeMatch) {
    const value = packageTypeMatch[1] || packageTypeMatch[2];
    fields.packName = packageName(value);
  }
  const directPackage = text.match(/^\s*(?:a|o)?\s*(caixas?|fardos?|pacotes?|garrafas?|latas?|pets?|vidros?)\s*[.!]?\s*$/i);
  if (directPackage && !fields.packName) fields.packName = packageName(directPackage[1]);

  const packageCount =
    quantityText.match(/\b(\d+)\s*(?:unidades?|itens?)\s*(?:por|em cada|na|em)\s+(?:tipo de )?embalagem\b/i) ||
    quantityText.match(/\b(?:unidades?|itens?)\s+por\s+embalagem\s*(?:e|é|:|de)?\s*(\d+)\b/i) ||
    quantityText.match(/\bembalagem\s+(?:com|de|contendo)\s*(\d+)\s*(?:unidades?|itens?)\b/i) ||
    quantityText.match(/\b(caixas?|fardos?|pacotes?|garrafas?)\s*(?:com|de|contendo)\s*(\d+)\s*(?:unidades?|itens?)?\b/i) ||
    quantityText.match(/\b(\d+)\s*(?:unidades?|itens?)\s*(?:na|em|por)\s+(caixas?|fardos?|pacotes?|garrafas?)\b/i);
  if (packageCount) {
    const captures = [packageCount[1], packageCount[2]].filter(Boolean);
    const typeCapture = captures.find((value) => /^(caixas?|fardos?|pacotes?|garrafas?)$/i.test(value));
    const numberCapture = captures.find((value) => /^\d+$/.test(value));
    fields.packSize = Number(numberCapture);
    if (typeCapture) fields.packName = packageName(typeCapture);
    fields.unit = "un";
  } else if (packageTypeMatch) {
    // O nome da embalagem já foi entendido; a quantidade continua ausente.
  }

  const commandText = text.slice(commandStart?.[0].length || 0);
  const detailsIndex = commandText.search(/\b(?:categoria|fam[ií]lia|marca|descri[cç][aã]o|pre[cç]o|valor|vendas?|custo|compras?|estoque\s*m[ií]nimo|na\s+nota|c[oó]digo\s+de\s+barras|c[oó]digo\s+(?:do\s+produto|interno)|sku|tipo\s+de\s+embalagem|nome\s+da\s+embalagem|embalagem\s+(?:com|de|contendo)|unidades?\s+por\s+embalagem|\d+\s+unidades?\s+por)\b/i);
  let nameSource = detailsIndex >= 0 ? commandText.slice(0, detailsIndex) : commandText;
  if (sizeMatch?.index !== undefined) {
    const relativeSizeIndex = sizeMatch.index - (commandStart?.[0].length || 0);
    if (relativeSizeIndex >= 0) nameSource = nameSource.slice(0, relativeSizeIndex);
  }
    nameSource = nameSource.replace(/^\s*(?:(?:campo\s+)?(?:o\s+)?nome\s+(?:do\s+)?produto|produto)\s*(?:é|:|para|como)?\s*/i, "");
  const packWord = nameSource.match(/\b(lata|garrafa|pet|vidro|caixa|fardo|pacote)\s*$/i)?.[1] || "";
  const inferredName = nameSource
    .replace(/\b(lata|garrafa|pet|vidro|caixa|fardo|pacote)\s*$/i, "")
    .replace(/[,.:\s]+$/, "")
    .trim();
  const looksLikePackagingFollowup = /\b(?:ainda\s+falta|falta\s+informar|tipo\s+de\s+embalagem|nome\s+da\s+embalagem|unidades?\s+por\s+embalagem)\b/i.test(text);
  const nameStartsWithFieldCue = /\b(?:aqui|estoque|m[ií]nimo|unidades?|quantidade|descri[cç][aã]o|categoria|fam[ií]lia|marca|pre[cç]o|valor|custo|compra|venda|c[oó]digo|sku|embalagem|falta|informar)\b/i.test(inferredName);
  const explicitNameCue = /^\s*(?:(?:o\s+)?nome\s+do\s+produto|produto)\s*(?:e|é|:|para|como)?\s*\S/i.test(text);
  const hasProductContext = !!commandStart || explicitNameCue || (!!sizeMatch && !looksLikePackagingFollowup && !nameStartsWithFieldCue);
  if (inferredName && hasProductContext && !nameStartsWithFieldCue) {
    fields.name = inferredName.replace(/\b\w/g, (letter) => letter.toLocaleUpperCase("pt-BR"));
  }
  if (sizeLabel) fields.variant = `${packWord ? packageName(packWord) + " " : ""}${sizeLabel}`;

  const explicitCategory = text.match(/\bcategorias?\s*(?:de|:)?\s*([^,.;]+?)(?=\s+(?:tamanho|volume|pre[cç]o|valor|vendas?|custos?|compras?|estoque|descri[cç][aã]o|na nota|c[oó]digo de barras|tipo de embalagem|fam[ií]lia|categorias?|nome do produto|sku|c[oó]digo)\b|[,.;]|$)/i)?.[1]?.trim();
  if (explicitCategory) fields.category = explicitCategory;
    const explicitDescription = text.match(/\bdescri[cç][aã]o\s+(?:do\s+produto\s*)?(?:e|é|:|para|como)?\s*([^,.;]+?)(?=\s+(?:nome\s+(?:do\s+produto\s+)?na\s+nota|fam[ií]lia|marca|categoria|c[oó]digo\s+de\s+barras?|c[oó]digo\s+(?:do\s+produto|interno)|sku|pre[cç]o|valor|vendas?|custos?|compras?|estoque\s*m[ií]nimo|tipo\s+de\s+embalagem|embalagem\s+(?:com|de|contendo)|unidades?\s+por\s+embalagem)\b|[,.;]|$)/i)?.[1]?.trim();
  if (explicitDescription) fields.description = explicitDescription;
  const explicitInvoiceName = text.match(/\b(?:nome\s+do\s+produto\s+na\s+nota|nome\s+na\s+nota)\s*(?:e|é|:)?\s*([^,.;]+)/i)?.[1]?.trim();
  if (explicitInvoiceName) fields.invoiceName = explicitInvoiceName;
  const explicitBarcode = text.match(/\b(?:c[oó]digo\s+de\s+barras|c[oó]digo\s+de\s+barra|barcode|ean)\s*(?:e|é|:)?\s*([0-9][0-9\s-]{5,20})/i)?.[1]?.replace(/[\s-]/g, "");
  if (explicitBarcode) fields.barcode = explicitBarcode;
  const explicitSku = text.match(/\b(?:c[oó]digo\s*(?:\/\s*sku|sku)|sku|c[oó]digo\s+(?:do\s+produto|interno))\s*(?:e|é|:|para|como|n[uú]mero)?\s*([a-z0-9][a-z0-9._/-]{0,49})/i)?.[1];
  if (explicitSku) fields.sku = explicitSku.toLocaleUpperCase("pt-BR");
  const explicitFamily = text.match(/\b(?:fam[ií]lia\s+(?:do\s+produto\s*)?|marca\s+do\s+produto\s*)(?:e|é|:)?\s*([^,.;]+?)(?=\s+(?:categoria|pre[cç]o|valor|vendas?|custos?|compras?|estoque|descri[cç][aã]o|na nota|c[oó]digo de barras|tipo de embalagem|fam[ií]lia|marca)\b|[,.;]|$)/i)?.[1]?.trim();
  if (explicitFamily) {
    if (/^(bebidas?|comidas?|cigarros?|balas|drinks?)$/i.test(normalized(explicitFamily))) {
      notes.push("“Bebidas”, “Balas” e “Cigarros” são categorias. Para família do produto, informe uma marca ou linha, como “Coca-Cola”.");
    } else {
      fields.productFamily = explicitFamily;
    }
  }
  const beverage = /\b(coca\s*cola|refrigerante|cerveja|bebida|bebidas|agua|suco|energetico|leite|drink|drinks)\b/.test(clean);
  const candy = /\b(bala|balas|doce|doces|chiclete|guloseima)\b/.test(clean);
  const tobacco = /\b(cigarro|cigarros|tabaco)\b/.test(clean);
  const food = /\b(arroz|feijao|macarrao|farinha|acucar|comida|alimento)\b/.test(clean);
  if (!fields.category) {
    if (beverage) fields.category = "Bebidas";
    else if (candy) fields.category = "Balas";
    else if (tobacco) fields.category = "Cigarros";
    else if (food) fields.category = "Comidas";
  }
  if (beverage) {
    fields.productIcon = "drink";
    fields.productColor = "#0ea5e9";
  } else if (candy) {
    fields.productIcon = "candy";
    fields.productColor = "#f59e0b";
  } else if (tobacco) {
    fields.productIcon = "cigarette";
    fields.productColor = "#64748b";
  }

  const explicitColor = text.match(/\b(?:ajustar|ajuste|alterar|altere|editar|edite|definir|mudar)?\s*(?:a\s+)?(?:paleta\s+de\s+cores|cor(?:\s+(?:de\s+identifica[cç][aã]o|do\s+cart[aã]o|do\s+produto))?)\s*(?:para|como|e|é|:)?\s*([^,.;]+?)(?=\s+(?:categoria|fam[ií]lia|marca|descri[cç][aã]o|pre[cç]o|valor|vendas?|custos?|compras?|estoque|nome|sku|c[oó]digo|tipo de embalagem|na nota)\b|[,.;]|$)/i)?.[1]?.trim();
  if (explicitColor) fields.productColor = explicitColor;
  const amountPattern = /(?:r\$\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*reais?)\b/gi;
  const amounts = [...text.matchAll(amountPattern)].map((match) => match[1] || match[2]);
  const explicitSale = text.match(/\b(?:pre[cç]o|valor)\s*(?:de\s*)?vendas?\s*(?:de|por|:)?\s*r?\$?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1];
  const explicitCost = text.match(/\b(?:custos?|compras?)\s*(?:de|por|:)?\s*r?\$?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1]
    || text.match(/\bvalor\s+de\s+custo\s*(?:de|:)?\s*r?\$?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1];
  if (explicitSale) fields.price = numberValue(explicitSale);
  else if (amounts.length > (explicitCost ? 1 : 0)) fields.price = numberValue(amounts[0]);
  if (explicitCost) fields.cost = numberValue(explicitCost);
  else if (amounts.length > 1) {
    fields.cost = numberValue(amounts[1]);
    notes.push("Interpretei o segundo valor falado como custo de compra. Confira antes de aceitar.");
  }

  const minimum = quantityText.match(/\best(?:oque)?\s*m[ií]nimo\s*(?:é\s*)?(?:de\s*)?(\d+)\s*(?:(?:x|vezes)\s*)?(unidades?|un|caixas?|fardos?|pacotes?|partes?)?\b/i)
    || quantityText.match(/\bm[ií]nimo\s*(?:de\s*)?(\d+)\s*(?:(?:x|vezes)\s*)?(unidades?|un|caixas?|fardos?|pacotes?|partes?)\b/i);
  if (minimum) {
    const count = Number(minimum[1]);
    const unitName = normalized(minimum[2] || "");
    const isPackage = /^(caixas?|fardos?|pacotes?|partes?)$/.test(unitName);
    const factor = Number(fields.packSize || context.packSize || 0);
    if (isPackage && !factor) notes.push("Ainda falta informar quantas unidades vêm em cada embalagem para calcular o estoque mínimo.");
    else {
      if (!fields.packSize && context.packSizePending) notes.push(`Usei a sugestão pendente de ${factor} unidades por embalagem para calcular. Confira e aceite a quantidade por embalagem antes de salvar.`);
      fields.minStock = isPackage ? count * factor : count;
      fields.unit = fields.unit || "un";
      if (isPackage) notes.push(`Estoque mínimo convertido: ${count} ${unitName.replace(/s$/, "")} × ${factor} unidades = ${fields.minStock} unidades-base.`);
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
    const score = (matches ? name.length : family.length) + (variant && phrase.includes(variant) ? 100 : 0);
    if (score > bestScore) { best = product; bestScore = score; }
  }
  return best;
}
