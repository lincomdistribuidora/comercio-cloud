import { useTranslation } from "react-i18next";
import { PLANS } from "../domain/plans";
import { money } from "../pages/shared";
/** Catálogo compartilhado; não simula cobrança nem ativação de IA. */
export function PlanCatalog() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {Object.values(PLANS).map((p) => (
        <section
          key={p.id}
          className="rounded-2xl border border-slate-700 bg-[#172635] p-5 text-slate-100 shadow-sm"
        >
          <h3 className="text-xl font-semibold text-white">{t("plans." + p.id)}</h3>
          <p className="my-4 text-2xl font-bold text-white">
            {money(p.monthlyPrice, "BRL")}
            <span className="text-xs font-normal text-slate-400">
              {t("subscriptions.perMonth")}
            </span>
          </p>
          <ul className="space-y-3 text-sm leading-relaxed text-slate-300">
            <li>
              {p.companies === null
                ? t("subscriptions.freeLimits")
                : t("subscriptions.companies", { count: p.companies })}
            </li>
            {p.employees !== null && (
              <li>{t("subscriptions.employees", { count: p.employees })}</li>
            )}
            <li>{t("subscriptions.unlimited")}</li>
            <li>{t("subscriptions.financeIncluded")}</li>
            <li>
              {t(
                "subscriptions." +
                  (p.advancedCharts ? "advanced" : "basicCharts"),
              )}
            </li>
            {p.aiPlanned && (
              <li className="font-semibold text-brand">
                {t("subscriptions.aiPlanned")}
              </li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
