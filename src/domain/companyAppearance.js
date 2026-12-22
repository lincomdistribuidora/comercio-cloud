import { STORE_FONTS } from "./storefront.js";
const rgb = (color) =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const luminance = (c) =>
  c
    .map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    })
    .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrastRatio = (a, b) => {
  const x = luminance(rgb(a)),
    y = luminance(rgb(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Seleciona texto/acento pelo menor contraste entre fundo e superfície. */
export function companyAppearance(color, accent, font = "system") {
  const typography = { fontFamily: STORE_FONTS[font] || STORE_FONTS.system };
  if (!/^#[0-9a-f]{6}$/i.test(color || "")) return typography;
  const base = rgb(color);
  const ink =
    contrastRatio(color, "#ffffff") >= contrastRatio(color, "#000000")
      ? "#ffffff"
      : "#000000";
  const surface = base.map((v) =>
    Math.round(ink === "#ffffff" ? v * 0.84 : v * 0.84 + 255 * 0.16),
  );
  const toHex = (c) =>
    "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  const surfaceHex = toHex(surface);
  const score = (c) =>
    Math.min(contrastRatio(color, c), contrastRatio(surfaceHex, c));

  let brand = /^#[0-9a-f]{6}$/i.test(accent || "")
    ? accent
    : ink === "#ffffff"
      ? "#6ee7b7"
      : "#065f46";
  if (score(brand) < 4.5) {
    const accentRgb = rgb(brand);
    const inkRgb = rgb(ink);
    for (let step = 1; step <= 100; step += 1) {
      const amount = step / 100;
      const adjusted = toHex(
        accentRgb.map((channel, index) =>
          Math.round(channel + (inkRgb[index] - channel) * amount),
        ),
      );
      if (score(adjusted) >= 4.5) {
        brand = adjusted;
        break;
      }
    }
  }
  return {
    ...typography,
    backgroundColor: color,
    color: ink,
    "--mist": base.join(" "),
    "--surface": surface.join(" "),
    "--ink": rgb(ink).join(" "),
    "--brand": rgb(brand).join(" "),
    colorScheme: ink === "#ffffff" ? "dark" : "light",
  };
}
