const hex = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const pair = (lightBackground, lightAccent, darkBackground, darkAccent) => ({
  light:{ background:lightBackground, accent:lightAccent },
  dark:{ background:darkBackground, accent:darkAccent }
});
export const COMPANY_THEME_OPTIONS = [
  { id:"dark", name:"Escuro", defaultMode:"dark", colors:pair("#f3f6f5", "#147d64", "#0f171e", "#34d399") },
  { id:"light", name:"Claro", defaultMode:"light", colors:pair("#f1f5ff", "#2563eb", "#17233d", "#8fb5ff") },
  { id:"purple", name:"Roxo", defaultMode:"dark", colors:pair("#f5efff", "#7133bd", "#211452", "#a855f7") },
  { id:"green", name:"Verde", defaultMode:"dark", colors:pair("#e9f8f1", "#087653", "#123d39", "#62e0b5") },
  { id:"pink", name:"Rosé", defaultMode:"light", colors:pair("#fff0eb", "#b52b6b", "#392033", "#f49ac1") },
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
  return value && ["light","dark"].every(mode => hex(value[mode]?.background) && hex(value[mode]?.accent) &&
    colorMode(value[mode].background) === mode);
}
export function validateCompanyThemes(value, selected, mode) {
  const ids = [...COMPANY_THEME_OPTIONS.map(option => option.id), "custom"];
  if (!value || typeof value !== "object" || !ids.includes(selected) || !["light","dark"].includes(mode) ||
      !COMPANY_THEME_OPTIONS.every(option => validPair(value[option.id])) ||
      (value.custom && !validPair(value.custom)) || !validPair(value[selected]) ||
      Object.keys(value).some(id => !ids.includes(id))) throw Error("Temas ou cores inválidos para o modo selecionado.");
  return Object.fromEntries(Object.entries(value).map(([id, colors]) => [id, {
    light:{ background:colors.light.background, accent:colors.light.accent },
    dark:{ background:colors.dark.background, accent:colors.dark.accent }
  }]));
}
/** Mantém as cores antigas e sugere a variante que ainda não foi configurada. */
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
