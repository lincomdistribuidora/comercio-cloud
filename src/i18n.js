import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import pt from "./locales/pt-BR.json";
import employeeVouchers from "./locales/employee-vouchers.pt-BR.json";
/** Registra o idioma inicial; novas traduções entram como recursos por locale. */
i18n.use(initReactI18next).init({
  resources: { "pt-BR": { translation: { ...pt, ...employeeVouchers, nav: { ...pt.nav, ...employeeVouchers.nav }, subtitle: { ...pt.subtitle, ...employeeVouchers.subtitle } } } },
  lng: "pt-BR",
  fallbackLng: "pt-BR",
  interpolation: { escapeValue: false },
});
export default i18n;
