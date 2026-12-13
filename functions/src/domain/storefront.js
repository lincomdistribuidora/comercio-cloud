import { publicMenus } from "./menus.js";
/** Dados públicos são separados dos dados operacionais e projetados por lista permitida. */
export const STORE_FONTS = {
  system:
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  classic: 'Georgia, "Times New Roman", serif',
  friendly: '"Trebuchet MS", Arial, sans-serif',
  clean: "Arial, Helvetica, sans-serif",
};
export const STORE_PALETTES = [
  { name: "Floresta", background: "#102b25", accent: "#6ee7b7" },
  { name: "Oceano", background: "#eff6ff", accent: "#1d4ed8" },
  { name: "Ameixa", background: "#46264f", accent: "#f0abfc" },
  { name: "Areia", background: "#fff7ed", accent: "#9a3412" },
];
const text = (v, max) =>
  String(v || "")
    .trim()
    .slice(0, max);
export function publicUrl(value, hosts) {
  if (!value) return "";
  let u;
  try {
    u = new URL(value);
  } catch {
    throw Error("Informe um endereço completo com https://.");
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.hostname === "localhost" ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)
  )
    throw Error("Use um endereço público HTTPS válido.");
  if (
    hosts &&
    !hosts.some((h) => u.hostname === h || u.hostname === `www.${h}`)
  )
    throw Error("O endereço não corresponde à rede social selecionada.");
  return u.href;
}
export function internationalPhone(value) {
  if (!value) return "";
  const digits = String(value).replace(/[\s()+.-]/g, "");
  if (!/^[1-9]\d{9,14}$/.test(digits))
    throw Error(
      "Informe telefone com código do país e DDD, por exemplo +55 27 99999-9999.",
    );
  return digits;
}
export function validateStorefront(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("Configuração do site inválida.");
  if ((input.posts?.length || 0) > 20 || (input.news?.length || 0) > 30 || (input.socials?.length || 0) > 10)
    throw Error("Use até 20 publicações externas, 30 notícias e 10 redes/links.");
  const socials = (input.socials || []).map((s) => {
    const kind = ["instagram", "facebook", "whatsapp", "other"].includes(s.kind)
      ? s.kind
      : "other";
    const hosts = {
      instagram: ["instagram.com"],
      facebook: ["facebook.com", "fb.com"],
      whatsapp: ["wa.me", "api.whatsapp.com", "whatsapp.com"],
    };
    const url = publicUrl(s.url, hosts[kind]);
    if (!url) throw Error("Preencha o endereço da rede social.");
    return {
      kind,
      label: text(s.label, 60) || kind,
      url,
      enabled: s.enabled === true,
    };
  });
  const posts = (input.posts || []).map((p) => {
    const url = publicUrl(p.url);
    if (!url || !text(p.title, 120))
      throw Error("Publicação precisa de título e link HTTPS.");
    const social = socials.find((s) => s.url === publicUrl(p.socialUrl));
    if (!social)
      throw Error("Associe a publicação a uma rede ou link cadastrado.");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(p.date || "") ||
      !Number.isFinite(Date.parse(p.date))
    )
      throw Error("Informe a data da publicação.");
    return {
      title: text(p.title, 120),
      summary: text(p.summary, 600),
      url,
      image: publicUrl(p.image),
      date: p.date,
      socialUrl: social.url,
      enabled: p.enabled === true,
    };
  });
  const news = (input.news || []).map((item) => {
    if (item.enabled === true && (!text(item.title, 120) || !text(item.body, 3000)))
      throw Error("Cada notícia publicada precisa de título e conteúdo.");
    if ((item.date && (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !Number.isFinite(Date.parse(item.date)))) || (item.enabled === true && !item.date))
      throw Error("Informe uma data válida para cada notícia.");
    return { title: text(item.title, 120), body: text(item.body, 3000), date: item.date || "", image: publicUrl(item.image), enabled: item.enabled === true };
  });
  return {
    enabled: input.enabled === true,
    headline: text(input.headline, 140),
    description: text(input.description, 1600),
    address: text(input.address, 300),
    mapsUrl: publicUrl(input.mapsUrl, [
      "google.com",
      "google.com.br",
      "maps.google.com",
      "maps.google.com.br",
      "maps.app.goo.gl",
      "goo.gl",
    ]),
    phone: internationalPhone(input.phone),
    whatsapp: internationalPhone(input.whatsapp),
    message: text(input.message, 500),
    socials,
    posts,
    news,
  };
}
export function storefrontPaths(tenant) {
  const base = `/${tenant.accountSlug}/${tenant.storeSlug}/`;
  return { home: base + "home", login: base + "login" };
}
export function publicStoreProjection(
  tenant,
  settings,
  data = { products: [], menus: [] },
) {
  if (!tenant || tenant.archived || settings?.publicSite?.enabled !== true)
    return null;
  const site = validateStorefront(settings.publicSite);
  const paths = storefrontPaths(tenant);
  const isRealEstate = settings.sectors?.some((sector) => ["real_estate", "real_estate_agent"].includes(sector)) && settings.enabledModules?.includes("property_management");
  const isBarbershop = settings.sectors?.includes("barbershop") && settings.enabledModules?.includes("services");
  const services = isBarbershop ? (data.services || []).filter((item) => item.active !== false).slice(0, 100).map((item) => ({ id: text(item.id, 64), name: text(item.name, 80), category: text(item.category, 40), priceCents: Number(item.priceCents) || 0 })) : [];
  return {
    tenantId: tenant.id,
    name: settings.name || tenant.name,
    paths,
    appearance: {
      backgroundColor: settings.backgroundColor || "",
      accentColor: settings.accentColor || "",
      fontFamily: settings.fontFamily || "system",
      accessibilityProfile: ["standard", "protanopia", "deuteranopia", "tritanopia", "achromatopsia", "high-contrast"].includes(settings.accessibilityProfile) ? settings.accessibilityProfile : "standard",
    },
    logoId: settings.logoId || "",
    menus: isRealEstate ? [] : publicMenus(data),
    properties: isRealEstate ? (data.properties || []).filter((item) => item.published === true && item.archived !== true && item.status === "available").slice(0, 100).map((item) => ({ id: item.id, title: text(item.title, 120), status: item.status, propertyType: item.propertyType, purpose: item.purpose, salePrice: Number(item.salePrice) || 0, rentPrice: Number(item.rentPrice) || 0, condominium: Number(item.condominium) || 0, propertyTax: Number(item.propertyTax) || 0, area: Number(item.area) || 0, bedrooms: Number(item.bedrooms) || 0, bathrooms: Number(item.bathrooms) || 0, parkingSpaces: Number(item.parkingSpaces) || 0, neighborhood: text(item.neighborhood, 80), city: text(item.city, 80), state: text(item.state, 2), description: text(item.description, 3000), scene: item.scene?.id ? { id: text(item.scene.id, 128), name: text(item.scene.name, 180), type: "model/gltf-binary" } : null, tour: { spaces: (Array.isArray(item.tour?.spaces) ? item.tour.spaces : []).slice(0, 50).map((space) => ({ id: text(space.id, 80), type: text(space.type, 20), index: Number(space.index) || 0, mediaId: text(space.mediaId, 128), width: Number(space.width) || 4096, height: Number(space.height) || 2048 })), rooms: (Array.isArray(item.tour?.rooms) ? item.tour.rooms : []).slice(0, 50).map((room) => ({ id: text(room.id, 80), name: text(room.name, 80), type: text(room.type, 20), lengthCm: Number(room.lengthCm) || 0, widthCm: Number(room.widthCm) || 0, heightCm: Number(room.heightCm) || 0, floorMaterial: text(room.floorMaterial, 80), wallMaterial: text(room.wallMaterial, 80), ceilingMaterial: text(room.ceilingMaterial, 80), dimensionsConfirmed: room.dimensionsConfirmed === true, surfaces: Object.fromEntries(["north", "east", "south", "west", "floor", "ceiling"].filter((face) => room.surfaces?.[face]?.mediaId).map((face) => [face, { mediaId: text(room.surfaces[face].mediaId, 128), width: Number(room.surfaces[face].width) || 0, height: Number(room.surfaces[face].height) || 0 }])) })) } })) : [],
    services,
    industry: isRealEstate ? "real_estate" : isBarbershop ? "barbershop" : "commerce",
    currency: settings.currency || "BRL",
    site: {
      ...site,
      socials: site.socials.filter((s) => s.enabled),
      news: site.news.filter((item) => item.enabled).sort((a, b) => b.date.localeCompare(a.date)),
      posts: site.posts
        .filter(
          (p) =>
            p.enabled &&
            site.socials.some((s) => s.enabled && s.url === p.socialUrl),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    },
  };
}
/** Gera URLs internas preservando a rota da aplicação no hash. */
export function storefrontSectionUrl(path, section) {
  const rawRoute = String(path || "").split("#")[0];
  const route = rawRoute.startsWith("/") ? rawRoute.slice(1) : rawRoute;
  const segments = route.split("/");
  const target = String(section || "").replace(/^#/, "");
  if (
    segments.length !== 3 ||
    segments[2] !== "home" ||
    segments.some((segment) => !/^[a-z0-9-]+$/.test(segment)) ||
    !/^[a-z0-9-]+$/.test(target)
  ) {
    throw Error("Rota ou seção da vitrine inválida.");
  }
  return "/#/" + route + "?section=" + encodeURIComponent(target);
}

export function storefrontRoute(location) {
  const pathname = location.pathname?.replace(/^\/|\/$/g, "");
  const hash = location.hash?.replace(/^#\/?/, "").split("?")[0];
  const pattern = /^[a-z0-9-]+\/[a-z0-9-]+\/home$/;

  // A vitrine permanece ativa quando o hash aponta para uma seção interna.
  if (pattern.test(pathname || "")) return "/" + pathname;

  // Compatibilidade com links antigos que carregam a rota da loja no hash.
  return pattern.test(hash || "") ? "/" + hash : null;
}

const PROPERTY_STATUS_LABELS = {
  available: "Disponível",
  reserved: "Reservado",
  negotiating: "Em negociação",
  sold: "Vendido",
  rented: "Alugado",
};
const PROPERTY_TYPE_LABELS = {
  apartment: "Apartamento",
  house: "Casa",
  land: "Terreno",
  lot: "Lote",
  commercial: "Imóvel comercial",
  rural: "Imóvel rural",
  other: "Imóvel",
};
const PROPERTY_PURPOSE_LABELS = {
  sale: "Venda",
  rent: "Locação",
  both: "Venda e locação",
};
const publicMoney = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number(value) || 0) / 100);

/** Monta a mensagem de interesse usando somente informações públicas do anúncio. */
export function propertyInterestMessage(property = {}) {
  const lines = [
    "Olá! Tenho interesse neste imóvel anunciado no site.",
    "",
    `Imóvel: ${text(property.title, 120) || "Imóvel anunciado"}`,
    `Tipo: ${PROPERTY_TYPE_LABELS[property.propertyType] || "Imóvel"}`,
    `Finalidade: ${PROPERTY_PURPOSE_LABELS[property.purpose] || "Não informada"}`,
    `Situação comercial: ${PROPERTY_STATUS_LABELS[property.status] || "Não informada"}`,
  ];
  const location = [property.neighborhood, property.city, property.state].filter(Boolean).join(" · ");
  if (location) lines.push(`Localização: ${location}`);
  const prices = [];
  if ((property.purpose === "sale" || property.purpose === "both") && Number(property.salePrice) > 0)
    prices.push(`Venda: ${publicMoney(property.salePrice)}`);
  if ((property.purpose === "rent" || property.purpose === "both") && Number(property.rentPrice) > 0)
    prices.push(`Aluguel: ${publicMoney(property.rentPrice)}/mês`);
  if (prices.length) lines.push(...prices);
  if (Number(property.condominium) > 0) lines.push(`Condomínio: ${publicMoney(property.condominium)}/mês`);
  if (Number(property.propertyTax) > 0) lines.push(`IPTU: ${publicMoney(property.propertyTax)}`);
  const features = [];
  if (Number(property.area) > 0) features.push(`${property.area} m²`);
  if (Number(property.bedrooms) > 0) features.push(`${property.bedrooms} quarto(s)`);
  if (Number(property.bathrooms) > 0) features.push(`${property.bathrooms} banheiro(s)`);
  if (Number(property.parkingSpaces) > 0) features.push(`${property.parkingSpaces} vaga(s)`);
  if (features.length) lines.push(`Características: ${features.join(", ")}`);
  lines.push("", "Gostaria de receber mais informações e agendar uma visita.");
  return lines.join("\n");
}

export function storefrontLinks(site) {
  return {
    phone: site.phone ? "tel:+" + site.phone : "",
    whatsapp: site.whatsapp
      ? "https://wa.me/" +
        site.whatsapp +
        "?text=" +
        encodeURIComponent(
          site.message || "Olá! Gostaria de saber mais sobre a loja.",
        )
      : "",
    maps:
      site.mapsUrl ||
      (site.address
        ? "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(site.address)
        : ""),
    geo: site.address ? "geo:0,0?q=" + encodeURIComponent(site.address) : "",
  };
}
