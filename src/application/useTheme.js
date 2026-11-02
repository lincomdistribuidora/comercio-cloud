import { useEffect, useState } from "react";
/** Persiste a preferência local de tema; não gera escrita nem custo no Firebase. */
export function useTheme() {
  const [theme, setTheme] = useState(
    () =>
      localStorage.getItem("orbita-theme") ||
      (window.matchMedia?.("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"),
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem("orbita-theme", theme);
  }, [theme]);
  return {
    theme,
    toggleTheme: () => setTheme((old) => (old === "dark" ? "light" : "dark")),
  };
}
