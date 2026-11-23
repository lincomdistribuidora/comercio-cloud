import { useState } from "react";
import { STORE_FONTS, STORE_PALETTES } from "../domain/storefront.js";
import { companyAppearance } from "../domain/companyAppearance.js";
import { Field } from "./ui";
const ACCESSIBILITY_PALETTES = {
  standard: {
    light: { background: "#f3f6f5", accent: "#065f46" },
    dark: { background: "#17232b", accent: "#6ee7b7" },
  },
  protanopia: {
    light: { background: "#f1f6fb", accent: "#005a9c" },
    dark: { background: "#142638", accent: "#8fcaff" },
  },
  deuteranopia: {
    light: { background: "#f1f6fb", accent: "#00528f" },
    dark: { background: "#142638", accent: "#9bcfff" },
  },
  tritanopia: {
    light: { background: "#f8f3fa", accent: "#713b86" },
    dark: { background: "#2b1d35", accent: "#e2b4f2" },
  },
  achromatopsia: {
    light: { background: "#f1f1f1", accent: "#222222" },
    dark: { background: "#171717", accent: "#f2f2f2" },
  },
  "high-contrast": {
    light: { background: "#ffffff", accent: "#003b73" },
    dark: { background: "#101820", accent: "#9bd1ff" },
  },
};
export function AppearanceFields({ settings }) {
  const [background, setBackground] = useState(
      settings.backgroundColor || "#f3f6f5",
    ),
    [accent, setAccent] = useState(settings.accentColor || "#065f46"),
    [font, setFont] = useState(settings.fontFamily || "system"),
    [accessibilityProfile, setAccessibilityProfile] = useState(settings.accessibilityProfile || "standard");
  function applyAccessibilityProfile(profile) {
    const palette = ACCESSIBILITY_PALETTES[profile];
    if (!palette) return;
    const mode = document.documentElement.classList.contains("dark") ? "dark" : "light";
    setAccessibilityProfile(profile);
    setBackground(palette[mode].background);
    setAccent(palette[mode].accent);
  }
  return (
    <fieldset className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:col-span-2">
      <legend className="px-2 font-semibold">Identidade visual</legend>
      <div className="flex flex-wrap gap-2">
        {STORE_PALETTES.map((p) => (
          <button
            type="button"
            key={p.name}
            onClick={() => {
              setBackground(p.background);
              setAccent(p.accent);
            }}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <span
              aria-hidden="true"
              style={{ backgroundColor: p.background }}
              className="mr-2 inline-block h-3 w-3 rounded-full border"
            />
            {p.name}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label="Cor de fundo"
          name="backgroundColor"
          type="color"
          value={background}
          onChange={(e) => setBackground(e.target.value)}
        />
        <Field
          label="Cor de destaque"
          name="accentColor"
          type="color"
          value={accent}
          onChange={(e) => setAccent(e.target.value)}
        />
        <Field label="Acessibilidade de cores">
          <select name="accessibilityProfile" value={accessibilityProfile} onChange={(e) => applyAccessibilityProfile(e.target.value)}>
            <option value="standard">Padrão</option>
            <option value="protanopia">Protanopia (vermelho)</option>
            <option value="deuteranopia">Deuteranopia (verde)</option>
            <option value="tritanopia">Tritanopia (azul/amarelo)</option>
            <option value="achromatopsia">Acromatopsia (tons de cinza)</option>
            <option value="high-contrast">Alto contraste</option>
          </select>
        </Field>
        <Field label="Estilo da fonte">
          <select
            name="fontFamily"
            value={font}
            onChange={(e) => setFont(e.target.value)}
          >
            {Object.keys(STORE_FONTS).map((key, i) => (
              <option key={key} value={key}>
                {["Padrão do sistema", "Clássica", "Amigável", "Essencial"][i]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div
        className="rounded-xl border p-4"
        style={companyAppearance(background, accent, font)}
      >
        <p className="font-semibold">Prévia da sua loja</p>
        <p className="text-sm">
          O texto e o destaque se ajustam para manter a leitura.
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="clearBackground" className="w-auto" />
        Usar fundo padrão do modo claro/escuro
      </label>
      <p className="text-xs">
        Ao escolher um perfil de acessibilidade, a Órbita aplica uma paleta
        inicial própria para o modo claro ou escuro ativo. Você ainda pode
        personalizar o fundo e o destaque manualmente. O perfil e as cores
        escolhidas são salvos junto com o tema e aplicados ao painel e ao site
        público após salvar.
      </p>
    </fieldset>
  );
}
