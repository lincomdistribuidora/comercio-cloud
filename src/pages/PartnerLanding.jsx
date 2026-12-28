import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, BadgeCheck, TrendingUp, Gift, Handshake, ShieldCheck, Users, Wallet } from "lucide-react";
import { LanguageSelector } from "../components/LanguageSelector";

const money = value => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency", currency: "BRL", maximumFractionDigits: 2,
});

export function PartnerLanding() {
  const { t } = useTranslation();
  const [monthlyPrice, setMonthlyPrice] = useState(100);
  const [customers, setCustomers] = useState(5);
  const [partners, setPartners] = useState(10);
  const calculation = useMemo(() => {
    const safePrice = Math.min(1000000, Math.max(0, Number(monthlyPrice) || 0));
    const safeCustomers = Math.min(10000, Math.max(0, Math.floor(Number(customers) || 0)));
    const safePartners = Math.min(1000, Math.max(2, Math.floor(Number(partners) || 10)));
    const gross = safePrice * safeCustomers;
    // Premissa exclusivamente ilustrativa; a tarifa real será obtida do provedor no pagamento.
    const estimatedFee = gross * .04;
    const net = Math.max(0, gross - estimatedFee);
    // Simula que todos os parceiros considerados tenham o mesmo resultado financeiro.
    const annualBonusPool = net * safePartners * 12 * .2;
    const firstHalfSize = Math.ceil(safePartners / 2);
    const secondHalfSize = Math.floor(safePartners / 2);
    const totalRankingWeight = firstHalfSize * 2 + secondHalfSize;
    const bestRankBonus = totalRankingWeight ? annualBonusPool * 2 / totalRankingWeight : 0;
    const lastRankBonus = totalRankingWeight ? annualBonusPool / totalRankingWeight : 0;
    return {
      monthlyPrice: safePrice,
      customers: safeCustomers,
      partners: safePartners,
      gross,
      estimatedFee,
      net,
      partner: net * .5,
      reserve: net * .2,
      operation: net * .3,
      annualBonusPool,
      bestRankBonus,
      lastRankBonus,
    };
  }, [monthlyPrice, customers, partners]);

  return (
    <div className="min-h-screen bg-[#0c171d] text-slate-100">
      <header className="orbita-workspace-header sticky top-0 z-50 border-b border-white/10 bg-[#12232b]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
        <nav className="mx-auto flex orbita-fluid flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/#/home" className="text-2xl font-bold tracking-tight text-emerald-400">◉ Órbita</a>
          <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
            <LanguageSelector compact />
            <a href="/#/home" className="rounded-xl border border-white/15 px-3 py-2 text-slate-100 hover:bg-white/5">{t("partnerLanding.navHome")}</a>
            <a href="/#/planos" className="rounded-xl border border-cyan-300/25 px-3 py-2 text-cyan-100 hover:bg-cyan-200/10">{t("partnerLanding.navPlans")}</a>
            <a href="/#/login" className="rounded-xl bg-cyan-300 px-4 py-2.5 font-bold text-slate-950 hover:bg-cyan-200">{t("partnerLanding.navLogin")}</a>
            <a href="/#/parceiros/cadastro" className="rounded-lg px-2 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100">{t("partnerLanding.navJoin")}</a>
          </div>
        </nav>
      </header>
      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="orbita-adaptive-grid mx-auto grid orbita-fluid items-center gap-12 px-6 py-20 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.18em] text-emerald-300"><Handshake size={15}/> {t("partnerLanding.program")}</span>
              <h1 className="mt-7 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">{t("partnerLanding.headline")}</h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">{t("partnerLanding.description")}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="/#/parceiros/cadastro" className="inline-flex items-center gap-3 rounded-xl bg-emerald-500 px-6 py-4 font-semibold text-slate-950 hover:bg-emerald-400">{t("partnerLanding.join")} <ArrowRight size={18}/></a>
                <button type="button" onClick={() => document.getElementById("como-funciona")?.scrollIntoView({ behavior: "smooth" })} className="rounded-xl border border-white/20 px-6 py-4 font-semibold text-white hover:bg-white/5">{t("partnerLanding.howItWorks")}</button>
              </div>
              <p className="mt-4 text-xs text-slate-400">{t("partnerLanding.individualNotice")}</p>
            </div>
            <div className="rounded-3xl border border-emerald-300/20 bg-[#14262e] p-6 shadow-2xl shadow-black/20 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-sm text-slate-400">{t("partnerLanding.participation")}</p><h2 className="mt-1 text-xl font-semibold">{t("partnerLanding.participationTitle")}</h2></div>
                <div className="rounded-2xl bg-emerald-400/10 p-3 text-emerald-300"><TrendingUp size={27}/></div>
              </div>
              <div className="orbita-adaptive-grid mt-8 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Users className="text-emerald-400"/><p className="mt-4 text-4xl font-semibold">50%</p><p className="mt-1 text-sm text-slate-400">{t("partnerLanding.partnerShare")}</p></div>
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Gift className="text-emerald-400"/><p className="mt-4 text-4xl font-semibold">20%</p><p className="mt-1 text-sm text-slate-400">{t("partnerLanding.bonusReserve")}</p></div>
              </div>
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> {t("partnerLanding.recurringCommission")}</li>
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> {t("partnerLanding.referralLink")}</li>
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> {t("partnerLanding.ranking")}</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="como-funciona" className="mx-auto orbita-fluid px-6 py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">{t("partnerLanding.transparent")}</p>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{t("partnerLanding.splitTitle")}</h2>
            <p className="mt-4 leading-relaxed text-slate-400">{t("partnerLanding.splitDescription")}</p>
          </div>
          <div className="orbita-adaptive-grid mt-9 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-6"><Wallet className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold text-emerald-300">50%</p><h3 className="mt-2 font-semibold">{t("partnerLanding.partner")}</h3><p className="mt-2 text-sm text-slate-300">{t("partnerLanding.partnerDescription")}</p></article>
            <article className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><Gift className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold">20%</p><h3 className="mt-2 font-semibold">{t("partnerLanding.bonus")}</h3><p className="mt-2 text-sm text-slate-400">{t("partnerLanding.bonusDescription")}</p></article>
            <article className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><ShieldCheck className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold">30%</p><h3 className="mt-2 font-semibold">{t("partnerLanding.operations")}</h3><p className="mt-2 text-sm text-slate-400">{t("partnerLanding.operationsDescription")}</p></article>
          </div>
          <div className="mt-10 rounded-3xl border border-emerald-300/20 bg-[#12232b] p-6 sm:p-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[.16em] text-emerald-300">{t("partnerLanding.calculator")}</p>
              <h3 className="mt-2 text-2xl font-semibold sm:text-3xl">{t("partnerLanding.calculatorTitle")}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">{t("partnerLanding.calculatorDescription")}</p>
            </div>
            <div className="orbita-adaptive-grid mt-7 grid gap-5 sm:grid-cols-3">
              <label className="text-sm font-medium text-slate-200">{t("partnerLanding.averageMonthlyPrice")}
                <div className="mt-2 flex items-center rounded-xl border border-white/15 bg-[#0d1b21] px-4 focus-within:border-emerald-400">
                  <span className="text-slate-400">R$</span>
                  <input aria-label={t("partnerLanding.averageMonthlyPrice")} className="w-full min-w-0 bg-transparent px-3 py-3 text-lg font-semibold text-white outline-none" type="number" min="0" max="1000000" step="10" value={monthlyPrice} onChange={e=>setMonthlyPrice(e.target.value)}/>
                </div>
              </label>
              <label className="text-sm font-medium text-slate-200">{t("partnerLanding.activeCustomers")}
                <input aria-label={t("partnerLanding.activeCustomers")} className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d1b21] px-4 py-3 text-lg font-semibold text-white outline-none focus:border-emerald-400" type="number" min="0" max="10000" step="1" value={customers} onChange={e=>setCustomers(e.target.value)}/>
              </label>
              <label className="text-sm font-medium text-slate-200">{t("partnerLanding.partnersExample")}
                <input aria-label={t("partnerLanding.partnersExample")} className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d1b21] px-4 py-3 text-lg font-semibold text-white outline-none focus:border-emerald-400" type="number" min="2" max="1000" step="1" value={partners} onChange={e=>setPartners(e.target.value)}/>
              </label>
            </div>
            <div className="mt-7 rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-5 sm:p-6">
              <p className="text-sm text-emerald-100">{t("partnerLanding.monthlyEstimate")}</p>
              <p className="mt-2 text-4xl font-bold tracking-tight text-emerald-300 sm:text-5xl">{money(calculation.partner)}</p>
              <p className="mt-2 text-sm text-slate-300">{t("partnerLanding.monthlyEstimateDescription", { count: calculation.customers, amount: money(calculation.monthlyPrice) })}</p>
            </div>
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#0d1b21] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-200">{t("partnerLanding.annualBonusEstimate")}</p>
                  <p className="mt-1 text-sm text-slate-400">{t("partnerLanding.annualBonusHint")}</p>
                </div>
                <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400">{t("partnerLanding.partnersInRanking", { count: calculation.partners })}</span>
              </div>
              <div className="orbita-adaptive-grid mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4">
                  <p className="text-sm text-emerald-200">{t("partnerLanding.topHalf")}</p>
                  <p className="mt-2 text-2xl font-bold text-emerald-300">{money(calculation.bestRankBonus)}</p>
                  <p className="mt-1 text-xs text-slate-400">{t("partnerLanding.largerShare")}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#14232a] p-4">
                  <p className="text-sm text-slate-300">{t("partnerLanding.bottomHalf")}</p>
                  <p className="mt-2 text-2xl font-bold text-white">{money(calculation.lastRankBonus)}</p>
                  <p className="mt-1 text-xs text-slate-400">{t("partnerLanding.smallerShare")}</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("partnerLanding.estimateDisclaimer", { count: calculation.partners })}</p>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("partnerLanding.paymentDisclaimer")}</p>
          </div>
        </section>

        <section className="border-y border-white/10 bg-[#12232b]">
          <div className="orbita-adaptive-grid mx-auto grid orbita-fluid gap-12 px-6 py-20 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">{t("partnerLanding.annualRecognition")}</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{t("partnerLanding.annualTitle")}</h2>
              <p className="mt-5 leading-relaxed text-slate-300">{t("partnerLanding.annualDetails")}</p>
              <div className="mt-6 flex gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5"><ShieldCheck className="shrink-0 text-emerald-400"/><p className="text-sm text-slate-300">{t("partnerLanding.annualCaveat")}</p></div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-[#0c1a20] p-6 sm:p-8">
              <h3 className="text-xl font-semibold">{t("partnerLanding.stepsTitle")}</h3>
              <div className="mt-6 space-y-5">
                <div className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 font-semibold text-emerald-300">1</span><div><p className="font-semibold">{t("partnerLanding.stepRegister")}</p><p className="mt-1 text-sm text-slate-400">{t("partnerLanding.stepRegisterDescription")}</p></div></div>
                <div className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 font-semibold text-emerald-300">2</span><div><p className="font-semibold">{t("partnerLanding.stepRefer")}</p><p className="mt-1 text-sm text-slate-400">{t("partnerLanding.stepReferDescription")}</p></div></div>
                <div className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 font-semibold text-emerald-300">3</span><div><p className="font-semibold">{t("partnerLanding.stepTrack")}</p><p className="mt-1 text-sm text-slate-400">{t("partnerLanding.stepTrackDescription")}</p></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-white/10 bg-[#101d27]">
          <div className="mx-auto orbita-fluid px-6 py-20">
            <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-300">{t("partnerLanding.ecosystemTitle")}</p><h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{t("partnerLanding.rolesTitle")}</h2><p className="mt-4 leading-relaxed text-slate-300">{t("partnerLanding.ecosystemIntro")}</p></div>
            <div className="orbita-adaptive-grid mt-8 grid gap-4 md:grid-cols-2">
              {["roles","templates","split","cost","open","career"].map(key=><article key={key} className="rounded-2xl border border-white/10 bg-white/[.035] p-6"><h3 className="text-lg font-semibold text-emerald-200">{t("partnerLanding."+(key==="split"?"splitTitle2":key+"Title"))}</h3><p className="mt-3 text-sm leading-relaxed text-slate-300">{t("partnerLanding."+((["split","cost","open","career"].includes(key))?key+"Body":key))}</p>{key==="split"&&<p className="mt-3 text-sm leading-relaxed text-slate-400">{t("partnerLanding.example")}</p>}</article>)}
            </div>
            <a href={"https://wa.me/5527988792730?text="+encodeURIComponent(t("partnerLanding.contactMessage"))} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-2 rounded-xl border border-emerald-300/30 px-5 py-3 font-semibold text-emerald-100 hover:bg-emerald-300/10">{t("partnerLanding.contact")} <ArrowRight size={17}/></a>
            <p className="mt-4 max-w-4xl text-xs leading-relaxed text-slate-500">{t("partnerLanding.notice")}</p>
          </div>
        </section>

        <section className="mx-auto orbita-fluid px-6 py-20">
          <div className="rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-400 p-8 text-slate-950 sm:flex sm:items-center sm:justify-between sm:p-12">
            <div><h2 className="text-3xl font-semibold">{t("partnerLanding.closingTitle")}</h2><p className="mt-2 max-w-xl text-sm text-slate-800">{t("partnerLanding.closingDescription")}</p></div>
            <a href="/#/parceiros/cadastro" className="mt-6 inline-flex items-center gap-3 rounded-xl bg-slate-950 px-6 py-4 font-semibold text-white sm:mt-0">{t("partnerLanding.join")} <ArrowRight size={18}/></a>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">{t("partnerLanding.footer")}</footer>
    </div>
  );
}
