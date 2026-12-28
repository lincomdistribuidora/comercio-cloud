import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
/** Preferências de tema, acessibilidade e idioma do usuário. */
export function Preferences({ theme, toggleTheme, compact = false }) {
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
      {!compact && <div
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
      </div>}
    </div>
  );
}
