/** Cardápios são cadastros editoriais próprios, sem movimentação de estoque/caixa. */
const clean = (value, max) =>
  String(value || "")
    .trim()
    .slice(0, max);
const imageId = (value) => {
  if (!value) return "";
  if (typeof value !== "string" || !/^[a-f0-9-]{36}$/i.test(value))
    throw Error("Imagem do cardápio inválida.");
  return value;
};
function timestamp(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()))
    throw Error("Data do cardápio inválida.");
  return date.toISOString();
}
export function validateMenu(input, products = []) {
  if (!input || !clean(input.name, 120))
    throw Error("Informe o nome do cardápio.");
  if (!Array.isArray(input.items)) throw Error("Itens do cardápio inválidos.");
  const startAt = timestamp(input.startAt),
    endAt = timestamp(input.endAt);
  if (startAt && endAt && startAt >= endAt)
    throw Error("O término precisa ser posterior ao início.");
  if (input.accentColor && !/^#[a-f0-9]{6}$/i.test(input.accentColor))
    throw Error("Cor do cardápio inválida.");
  const ids = new Set();
  const items = input.items.map((item) => {
    if (
      typeof item.id !== "string" ||
      !item.id ||
      item.id.length > 100 ||
      ids.has(item.id)
    )
      throw Error("Item sem identificação ou repetido.");
    ids.add(item.id);
    if (!clean(item.name, 120)) throw Error("Preencha o nome de cada item.");
    if (
      item.price !== null &&
      (!Number.isSafeInteger(item.price) || item.price < 0 || item.price > 1e11)
    )
      throw Error("Preço do cardápio inválido.");
    if (
      item.stock !== null &&
      (!Number.isSafeInteger(item.stock) || item.stock < 0)
    )
      throw Error("Quantidade do cardápio inválida.");
    const productId = clean(item.productId, 200);
    if (productId && !products.some((p) => p.id === productId))
      throw Error("Produto vinculado não pertence a esta empresa.");
    return {
      id: clean(item.id, 100),
      name: clean(item.name, 120),
      description: clean(item.description, 800),
      category: clean(item.category, 80),
      price: item.price,
      stock: item.stock,
      productId,
      imageId: imageId(item.imageId),
      active: item.active === true,
    };
  });
  return {
    id: clean(input.id, 100),
    name: clean(input.name, 120),
    description: clean(input.description, 1200),
    active: input.active === true,
    startAt,
    endAt,
    layout: input.layout === "list" ? "list" : "grid",
    stockDisplay: ["availability", "quantity"].includes(input.stockDisplay)
      ? input.stockDisplay
      : "hidden",
    accentColor: input.accentColor || "",
    coverImageId: imageId(input.coverImageId),
    items,
  };
}
export function menuStatus(menu, now = Date.now()) {
  if (!menu.active) return "inactive";
  if (menu.startAt && Date.parse(menu.startAt) > now) return "scheduled";
  if (menu.endAt && Date.parse(menu.endAt) <= now) return "expired";
  return "live";
}
/** Lista permitida: somente itens incluídos e ativos; produtos privados nunca são exportados. */
export function publicMenus(data, now = Date.now()) {
  return (data?.menus || [])
    .filter((m) => menuStatus(m, now) === "live")
    .map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
      layout: m.layout,
      accentColor: m.accentColor,
      coverImageId: m.coverImageId,
      items: m.items
        .filter(
          (i) =>
            i.active &&
            (!i.productId ||
              data.products.some((p) => p.id === i.productId && !p.archived)),
        )
        .map((i) => {
          const item = {
            id: i.id,
            name: i.name,
            description: i.description,
            category: i.category,
            price: i.price,
            imageId: i.imageId,
          };
          if (m.stockDisplay !== "hidden") {
            const stock = i.productId
              ? data.products.find((p) => p.id === i.productId)?.stock
              : i.stock;
            item.availability =
              stock == null
                ? "consult"
                : stock > 0
                  ? "available"
                  : "unavailable";
            if (m.stockDisplay === "quantity" && stock != null)
              item.stock = stock;
          }
          return item;
        }),
    }))
    .filter((m) => m.items.length > 0);
}
export function menuImageLinked(data, id) {
  return (data?.menus || []).some(
    (m) => m.coverImageId === id || m.items.some((i) => i.imageId === id),
  );
}
export function publicMenuImage(data, id, now = Date.now()) {
  return publicMenus(data, now).some(
    (m) => m.coverImageId === id || m.items.some((i) => i.imageId === id),
  );
}
