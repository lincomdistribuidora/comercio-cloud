import { useTranslation } from "react-i18next";
import { Languages } from "lucide-react";

/** Preferência persistente acessível em todas as áreas que exibem este controle. */
export function LanguageSelector({ compact = false }) {
  const { i18n } = useTranslation();
  return (
    <label className={`inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 ${compact ? "" : "sm:px-3"}`}>
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">Idioma / Language / 言語</span>
      <select
        aria-label="Idioma / Language / 言語"
        name="orbita-language"
        value={i18n.resolvedLanguage || i18n.language}
        onChange={(event) => { void i18n.changeLanguage(event.target.value); }}
        className="!w-auto !border-0 !bg-transparent !p-0 !text-xs !font-semibold focus:ring-0"
      >
        <option value="pt-BR">Português (Brasil)</option>
        <option value="en">English</option>
        <option value="ja">日本語</option>
      </select>
    </label>
  );
}
