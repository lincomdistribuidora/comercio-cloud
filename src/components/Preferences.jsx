import { FontScaleControl } from "./FontScale";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
/** Preferências de tema, acessibilidade e idioma do usuário. */
export function Preferences({ theme, toggleTheme, compact = false }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={toggleTheme}
        aria-pressed={theme === "dark"}
        aria-label={t(theme === "dark" ? "appearance.light" : "appearance.dark")}
        title={t(theme === "dark" ? "appearance.light" : "appearance.dark")}
        className={`flex w-full items-center rounded-xl py-2.5 text-sm text-slate-500 dark:text-slate-300 hover:bg-mist ${compact ? "justify-center px-1" : "gap-3 px-3"}`}
      >
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        <span className={compact ? "sr-only" : ""}>
          {t(theme === "dark" ? "appearance.light" : "appearance.dark")}
        </span>
      </button>
      {!compact && <FontScaleControl/>}
    </div>
  );
}
