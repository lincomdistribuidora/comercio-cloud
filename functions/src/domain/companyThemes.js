const hex = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const pair = (lightBackground, lightAccent, darkBackground, darkAccent) => ({
  light:{ background:lightBackground, accent:lightAccent },
  dark:{ background:darkBackground, accent:darkAccent }
});
export const COMPANY_THEME_OPTIONS = [
  { id:"dark", name:"Escuro", defaultMode:"dark", description:"Moderno e elegante", preview:"linear-gradient(135deg,#171536,#252260)", colors:pair("#f3f6f5", "#065f46", "#11112d", "#8b35f5") },
  { id:"light", name:"Claro", defaultMode:"light", description:"Limpo e minimalista", preview:"linear-gradient(135deg,#e5edff,#fff)", colors:pair("#f1f5ff", "#2563eb", "#17233d", "#8fb5ff") },
  { id:"purple", name:"Roxo", defaultMode:"dark", description:"Tecnológico e moderno", preview:"linear-gradient(115deg,#321274,#be55f5)", colors:pair("#f5efff", "#7133bd", "#211452", "#a855f7") },
  { id:"green", name:"Verde", defaultMode:"dark", description:"Fresco e produtivo", preview:"linear-gradient(115deg,#146659,#62e0b5)", colors:pair("#e9f8f1", "#087653", "#123d39", "#10b981") },
  { id:"pink", name:"Rosé", defaultMode:"light", description:"Suave e sofisticado", preview:"linear-gradient(115deg,#ffe3d0,#f5b5d2)", colors:pair("#fff0eb", "#ec4899", "#392033", "#f49ac1") },
];
export const COMPANY_CARD_OPTIONS = [
  { id:"general", name:"Cards gerais" },
  { id:"catalog", name:"Área de produtos para venda" },
  { id:"productTile", name:"Fundo do card do produto na venda" },
  { id:"items", name:"Itens da venda" },
  { id:"payments", name:"Pagamentos" },
];
const legacyBackgrounds = { "#11112d":"dark", "#f1f5ff":"light", "#211452":"purple", "#123d39":"green", "#fff0eb":"pink" };
export function colorMode(color) {
  if (!hex(color)) return "dark";
  const channels = [1,3,5].map(i => parseInt(color.slice(i,i+2), 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = channels.reduce((sum, v, i) => sum + v * [0.2126,0.7152,0.0722][i], 0);
  return luminance > 0.179 ? "light" : "dark";
}
function validPair(value) {
  return value && ["light","dark"].every(mode => {
    const entry = value[mode];
    return hex(entry?.background) && hex(entry?.accent) && colorMode(entry.background) === mode &&
      (entry.cards === undefined || (entry.cards && typeof entry.cards === "object" && !Array.isArray(entry.cards) &&
        Object.entries(entry.cards).every(([key, color]) => COMPANY_CARD_OPTIONS.some(option => option.id === key) && hex(color))));
  });
}
export function validateCompanyThemes(value, selected, mode) {
  const ids = [...COMPANY_THEME_OPTIONS.map(option => option.id), "custom"];
  if (!value || typeof value !== "object" || !ids.includes(selected) || !["light","dark"].includes(mode) ||
      !COMPANY_THEME_OPTIONS.every(option => validPair(value[option.id])) ||
      (value.custom && !validPair(value.custom)) || !validPair(value[selected]) ||
      Object.keys(value).some(id => !ids.includes(id))) throw Error("Temas ou cores inválidos para o modo selecionado.");
  return Object.fromEntries(Object.entries(value).map(([id, colors]) => [id, Object.fromEntries(
    ["light","dark"].map(m => [m, { background:colors[m].background, accent:colors[m].accent,
      ...(colors[m].cards ? { cards:{ ...colors[m].cards } } : {}) }])
  )]));
}
/** Recupera cores existentes e oferece as variantes ainda não configuradas. */
export function companyThemes(settings = {}) {
  settings ||= {};
  const themes = Object.fromEntries(COMPANY_THEME_OPTIONS.map(option => [option.id, structuredClone(option.colors)]));
  let id = "dark", mode = "dark";
  if (settings.appearanceThemes) {
    try {
      const saved = validateCompanyThemes(settings.appearanceThemes, settings.appearanceThemeId, settings.appearanceDefaultMode);
      return { themes:saved, id:settings.appearanceThemeId, mode:settings.appearanceDefaultMode };
    } catch { /* Recupera configurações legadas incompletas. */ }
  }
  if (hex(settings.backgroundColor)) {
    const background = settings.backgroundColor.toLowerCase();
    mode = colorMode(background);
    id = legacyBackgrounds[background] || (background === "#f3f6f5" ? "dark" : "custom");
    if (id === "custom") themes.custom = structuredClone(themes.dark);
    themes[id][mode].background = background;
    if (hex(settings.accentColor)) themes[id][mode].accent = settings.accentColor;
  }
  return { themes, id, mode };
}
