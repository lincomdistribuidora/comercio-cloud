import { useTranslation } from "react-i18next";
import { Moon, Sun, Languages } from "lucide-react";
/** Controle de tema e identificação explícita do único idioma disponível. */
export function Preferences({ theme, toggleTheme }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3">
      <button
        type="button"
        onClick={toggleTheme}
        aria-pressed={theme === "dark"}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-500 dark:text-slate-300 hover:bg-mist"
      >
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        <span>
          {t(theme === "dark" ? "appearance.light" : "appearance.dark")}
        </span>
      </button>
      <div className="flex items-center gap-3 px-3 py-2 text-xs text-slate-500 dark:text-slate-300">
        <Languages size={17} />
        <span lang="pt-BR">{t("appearance.language")}</span>
      </div>
    </div>
  );
}
