import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import pt from "./locales/pt-BR.json";
import en from "./locales/en.json";
import ja from "./locales/ja.json";
import { sidebarTranslations } from "./domain/sidebarNavigation.js";
import employeeVouchers from "./locales/employee-vouchers.pt-BR.json";
import workspaceInstall from "./locales/workspace-install.json";

const supported = ["pt-BR", "en", "ja"];
function detectLanguage() {
  try {
    const saved = localStorage.getItem("orbita-language");
    if (supported.includes(saved)) return saved;
  } catch { /* Storage can be unavailable in private browsing. */ }
  const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const raw of browserLanguages) {
    const language = String(raw || "").toLowerCase();
    if (language.startsWith("ja")) return "ja";
    if (language.startsWith("en")) return "en";
    if (language.startsWith("pt")) return "pt-BR";
  }
  return "pt-BR";
}

i18n.use(initReactI18next).init({
  resources: {
    "pt-BR": { translation: { ...pt, ...employeeVouchers, sidebar:sidebarTranslations["pt-BR"], workspaceInstall:workspaceInstall["pt-BR"], nav: { ...pt.nav, ...employeeVouchers.nav }, subtitle: { ...pt.subtitle, ...employeeVouchers.subtitle } } },
    en: { translation: { ...en, sidebar:sidebarTranslations.en, workspaceInstall:workspaceInstall.en } },
    ja: { translation: { ...ja, sidebar:sidebarTranslations.ja, workspaceInstall:workspaceInstall.ja } },
  },
  lng: detectLanguage(),
  fallbackLng: ["pt-BR", "en"],
  supportedLngs: supported,
  interpolation: { escapeValue: false },
});
i18n.on("languageChanged", (language) => {
  try { localStorage.setItem("orbita-language", language); } catch { /* Keep the in-memory preference for this session. */ }
  if (typeof document !== "undefined") {
    document.documentElement.lang = language === "en" ? "en" : language === "ja" ? "ja" : "pt-BR";
  }
});
if (typeof document !== "undefined") {
  document.documentElement.lang = i18n.language === "en" ? "en" : i18n.language === "ja" ? "ja" : "pt-BR";
}
export default i18n;
