import { useTranslation } from "react-i18next";
import { Languages } from "lucide-react";

/** Preferência persistente acessível em todas as áreas que exibem este controle. */
export function LanguageSelector({ compact = false, iconOnly = false }) {
  const { i18n } = useTranslation();
  return (
    <label title="Idioma / Language / 言語" className={`relative inline-flex max-w-full min-w-0 items-center gap-2 rounded-xl border border-current/15 bg-surface px-2.5 py-2 text-xs font-semibold text-ink focus-within:ring-2 focus-within:ring-brand ${iconOnly ? "size-10 justify-center px-0" : compact ? "" : "sm:px-3"}`}>
      <Languages size={16} className="shrink-0" aria-hidden="true" />
      <span className="sr-only">Idioma / Language / 言語</span>
      <select
        aria-label="Idioma / Language / 言語"
        name="orbita-language"
        value={i18n.resolvedLanguage || i18n.language}
        onChange={(event) => { void i18n.changeLanguage(event.target.value); }}
        className={iconOnly ? "absolute inset-0 !h-full !w-full cursor-pointer opacity-0" : "min-w-0 max-w-full !w-auto !border-0 !bg-transparent !p-0 !text-xs !font-semibold focus:ring-0"}
      >
        <option value="pt-BR">Português (Brasil)</option>
        <option value="en">English</option>
        <option value="ja">日本語</option>
      </select>
    </label>
  );
}
