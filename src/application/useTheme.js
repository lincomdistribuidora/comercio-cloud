import { useEffect, useState } from "react";

function readThemePreference() {
  return localStorage.getItem("orbita-theme")
    || localStorage.getItem("orbita-partner-theme-v2")
    || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

/** Preferência compartilhada por todos os perfis neste navegador, sem gravar no Firebase. */
export function useTheme() {
  const [theme, setTheme] = useState(readThemePreference);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem("orbita-theme", theme);
  }, [theme]);

  useEffect(() => {
    const onThemeChange = (event) => {
      if (event.detail === "light" || event.detail === "dark") setTheme(event.detail);
    };
    const onStorage = (event) => {
      if (event.key === "orbita-theme" && (event.newValue === "light" || event.newValue === "dark")) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener("orbita-theme-change", onThemeChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("orbita-theme-change", onThemeChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    window.dispatchEvent(new CustomEvent("orbita-theme-change", { detail: nextTheme }));
  }

  return { theme, toggleTheme };
}
