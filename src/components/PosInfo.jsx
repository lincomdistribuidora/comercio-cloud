import { CircleHelp } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { guideFor, usabilityLanguage } from "../domain/workspaceUsability";

const labels = ["Como usar esta tela", "How to use this screen", "この画面の使い方"];

/** Ajuda contextual no cabeçalho, disponível em todos os perfis. */
export function PosInfo({ page, saleStep = 0 }) {
  const ref = useRef(null);
  const { i18n } = useTranslation();
  const language = usabilityLanguage(i18n.resolvedLanguage || i18n.language);
  const guide = page === "sellerSale" && saleStep > 0
    ? saleStep === 1 ? "sellerPayment" : "sellerConfirm"
    : page;
  useEffect(() => {
    const close = event => {
      if (event.type === "keydown" ? event.key === "Escape" : !ref.current?.contains(event.target)) {
        if (ref.current) ref.current.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return <details key={guide} ref={ref} className="relative shrink-0">
    <summary aria-label={labels[language]} title={labels[language]}
      className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:bg-mist focus-visible:outline focus-visible:outline-2 dark:border-slate-700 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
      <CircleHelp size={20} aria-hidden="true"/>
    </summary>
    <div className="absolute right-0 top-12 z-50 w-72 max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-slate-300 bg-surface p-4 text-sm shadow-xl dark:border-slate-700">
      <p className="font-semibold">{labels[language]}</p>
      <ol className="list-decimal space-y-2 pl-5">
        {guideFor(guide, language).map(tip => <li key={tip}>{tip}</li>)}
      </ol>
    </div>
  </details>;
}
