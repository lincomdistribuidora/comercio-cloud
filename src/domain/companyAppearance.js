/** Converte somente cor hexadecimal validada; texto/superfície acompanham o contraste do fundo. */
export function companyAppearance(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color || "")) return undefined;
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const dark =
    rgb.reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0) < 145;
  const surface = rgb.map((v) => Math.round(v * 0.84 + 255 * 0.16));
  return {
    backgroundColor: color,
    color: dark ? "#f1f5f9" : "#142b2a",
    "--mist": rgb.join(" "),
    "--surface": surface.join(" "),
    "--ink": dark ? "241 245 249" : "20 43 42",
    "--brand": dark ? "110 231 183" : "6 95 70",
  };
}
