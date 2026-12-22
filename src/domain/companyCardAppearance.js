import { COMPANY_CARD_OPTIONS } from "../../functions/src/domain/companyThemes.js";
import { companyAppearance } from "./companyAppearance.js";

/** Cores locais de cada tipo de card, com texto e destaque legíveis. */
export function companyCardAppearance(colors, font) {
  const style = {};
  const ids = [];
  for (const { id } of COMPANY_CARD_OPTIONS) {
    const background = colors?.cards?.[id];
    if (!background) continue;
    const appearance = companyAppearance(background, colors.accent, font);
    if (!appearance["--mist"]) continue;
    ids.push(id);
    for (const [name, value] of Object.entries({
      bg:appearance["--mist"], surface:appearance["--surface"],
      ink:appearance["--ink"], brand:appearance["--brand"]
    })) style[`--card-${id}-${name}`] = value;
  }
  return { style, ids:ids.join(" ") };
}
