import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Moon, Sun, Languages } from "lucide-react";
import { NotificationPreferences } from "./NotificationPreferences";
/** Controle de tema e identificação explícita do único idioma disponível. */
export function Preferences({ theme, toggleTheme }) {
  const { t } = useTranslation();
  const [scale, setScale] = useState(() =>
    Math.max(
      100,
      Math.min(150, Number(localStorage.getItem("orbita-font-scale")) || 100),
    ),
  );
  useEffect(() => {
    document.documentElement.style.fontSize = (16 * scale) / 100 + "px";
    localStorage.setItem("orbita-font-scale", String(scale));
  }, [scale]);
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
      <div
        className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
        role="group"
        aria-label={t("upgrade.fontSize")}
      >
        <button
          aria-label={t("upgrade.smaller")}
          disabled={scale <= 100}
          className="rounded border p-2"
          onClick={() => setScale(Math.max(100, scale - 10))}
        >
          A−
        </button>
        <button
          aria-label={t("upgrade.resetFont")}
          className="rounded border p-2"
          onClick={() => setScale(100)}
        >
          {scale}%
        </button>
        <button
          aria-label={t("upgrade.larger")}
          disabled={scale >= 150}
          className="rounded border p-2"
          onClick={() => setScale(Math.min(150, scale + 10))}
        >
          A+
        </button>
      </div>
      <details className="border-t border-slate-200 pt-3 dark:border-slate-700">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300">Alertas do Órbita</summary>
        <div className="px-2 pb-2"><NotificationPreferences compact /></div>
      </details>
      <div className="flex items-center gap-3 px-3 py-2 text-xs text-slate-500 dark:text-slate-300">
        <Languages size={17} />
        <span lang="pt-BR">{t("appearance.language")}</span>
      </div>
    </div>
  );
}
