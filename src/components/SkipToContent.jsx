import { useTranslation } from "react-i18next";
import { usabilityLanguage } from "../domain/workspaceUsability.js";

const labels = ["Pular para o conteúdo", "Skip to content", "本文へ移動"];

export function SkipToContent({ target }) {
  const { i18n } = useTranslation();
  return <button type="button"
    className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[110] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold focus:text-ink focus:shadow-lg"
    onClick={() => {
      const element = document.getElementById(target);
      element?.focus();
      element?.scrollIntoView({ block: "start" });
    }}>
    {labels[usabilityLanguage(i18n.resolvedLanguage || i18n.language)]}
  </button>;
}
