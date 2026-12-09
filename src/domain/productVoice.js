const normalized = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Converte uma fala estruturada em valores iniciais editáveis; nunca salva o produto sozinho. */
export function parseProductVoice(transcript = "") {
  const text = String(transcript).trim();
  const fields = {};
  const token = "(?=\\s+(?:categoria|tamanho|volume|preço|preco|custo|sku)\\b|$)";
  const read = (label) => {
    const pattern = new RegExp("(?:^|\\b)" + label + "\\s*(?:de|:)?\\s*(.+?)" + token, "i");
    return text.match(pattern)?.[1]?.trim();
  };
  const name = read("produto|nome");
  const category = read("categoria");
  const variant = read("tamanho|volume");
  const sku = read("sku");
  const price = text.match(/(?:preço|preco)\s*(?:de|:)?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1];
  const cost = text.match(/custo\s*(?:de|:)?\s*(\d+(?:[.,]\d{1,2})?)/i)?.[1];
  const keywords = /\s+(?:categoria|tamanho|volume|preço|preco|custo|sku)\b/i;
  const inferredName = text.replace(/^(?:produto|nome)\s*/i, "").split(keywords)[0].trim();
  if (name || inferredName) fields.name = name || inferredName;
  if (category) fields.category = category;
  if (variant) fields.variant = variant;
  if (sku) fields.sku = sku;
  if (price) fields.price = String(Number(price.replace(",", ".")));
  if (cost) fields.cost = String(Number(cost.replace(",", ".")));
  return fields;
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
    if (score > bestScore) {
      best = product;
      bestScore = score;
    }
  }
  return best;
}
