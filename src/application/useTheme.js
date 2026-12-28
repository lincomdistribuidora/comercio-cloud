import { useEffect, useState } from "react";

const isMode = value => value === "light" || value === "dark";
function readPreference(key) {
  try {
    return localStorage.getItem(key) ||
      (key === "orbita-theme" ? localStorage.getItem("orbita-partner-theme-v2") : null);
  } catch { return null; }
}
function systemMode() {
  return globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
/** A preferência individual acompanha o usuário e a empresa quando a chave é fornecida. */
export function useTheme({ preferenceKey = "orbita-theme", defaultMode } = {}) {
  const [selection, setSelection] = useState(() => ({ key:preferenceKey, mode:readPreference(preferenceKey) }));
  const stored = selection.key === preferenceKey ? selection.mode : readPreference(preferenceKey);
  const theme = isMode(stored) ? stored : isMode(defaultMode) ? defaultMode : systemMode();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  useEffect(() => {
    const change = event => {
      const detail = event.detail;
      if (preferenceKey === "orbita-theme" && isMode(detail))
        setSelection({ key:preferenceKey, mode:detail });
      else if (detail?.key === preferenceKey && isMode(detail.mode))
        setSelection({ key:preferenceKey, mode:detail.mode });
    };
    const storage = event => {
      if (event.key === preferenceKey) setSelection({ key:preferenceKey, mode:event.newValue });
    };
    window.addEventListener("orbita-theme-change", change);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("orbita-theme-change", change);
      window.removeEventListener("storage", storage);
    };
  }, [preferenceKey]);
  function setTheme(mode) {
    if (!isMode(mode)) return;
    setSelection({ key:preferenceKey, mode });
    try { localStorage.setItem(preferenceKey, mode); } catch { /* A seleção permanece nesta sessão. */ }
    window.dispatchEvent(new CustomEvent("orbita-theme-change", {
      detail:preferenceKey === "orbita-theme" ? mode : { key:preferenceKey, mode }
    }));
  }
  function toggleTheme() { setTheme(theme === "dark" ? "light" : "dark"); }
  return { theme, toggleTheme, setTheme };
}
