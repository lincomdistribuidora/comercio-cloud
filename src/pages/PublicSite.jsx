import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Package, Users, Wallet, Building2, ArrowRight, Check,
  Store, BarChart3, ShieldCheck, ClipboardList, Smartphone, Github, Menu,
} from "lucide-react";
import DemoAccess from "./DemoAccess";
import Auth from "./Auth";
import EmployeeLogin from "./EmployeeLogin";
import { workspaceAppRequest } from "../domain/workspaceApp.js";
import { employeeLoginPath } from "../domain/employeeAccess.js";
import { Signup } from "./Signup";
import { isFirebase } from "../infrastructure/firebase";
import { InstallAppButton } from "../components/InstallAppButton";
import { AppVersion } from "../components/AppVersion";
import { PublicIndustryDiscovery } from "../components/PublicIndustryDiscovery";
import { PublicSponsorCarousel } from "../components/PublicSponsorCarousel";
import { LanguageSelector } from "../components/LanguageSelector";
import { SkipToContent } from "../components/SkipToContent";

/** Rotas públicas em hash, compatíveis com hospedagem estática e recarga direta. */
const currentRoute = () =>
  window.location.hash.replace(/^#\/?/, "").split("?")[0] ||
  window.location.pathname.replace(/^\/|\/$/g, "") ||
  "home";

/** Site institucional da Órbita: apresenta a plataforma, seus recursos e caminhos de conversão. */
export function PublicSite() {
  const { t } = useTranslation();
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const appRequest = workspaceAppRequest(window.location);
  const employeeRoute = Boolean(employeeLoginPath(route) || (appRequest?.role === "seller" && appRequest.store));
  const form =
    employeeRoute ? (
      isFirebase ? <EmployeeLogin key={route} storePath={appRequest?.store || undefined} /> : <DemoAccess key={route} storeLoginPath={employeeLoginPath(route)} />
    ) : (["login","administracao/login"].includes(route) || appRequest) ? (
      isFirebase ? <Auth key={route} area={route === "administracao/login" ? "admin" : "client"}/> : <DemoAccess />
    ) : route === "admin-setup" && !isFirebase ? (
      <DemoAccess mode="setup" />
    ) : route === "register" ? (
      isFirebase ? <Auth /> : <Signup />
    ) : null;

  const authOwnsLayout = isFirebase && (employeeRoute || route === "login" || route === "administracao/login" || route === "register" || appRequest);

  const features = [
    { icon: Package, title: t("publicSite.feature.products.title"), description: t("publicSite.feature.products.description") },
    { icon: Wallet, title: t("publicSite.feature.sales.title"), description: t("publicSite.feature.sales.description") },
    { icon: Users, title: t("publicSite.feature.team.title"), description: t("publicSite.feature.team.description") },
    { icon: Building2, title: t("publicSite.feature.companies.title"), description: t("publicSite.feature.companies.description") },
    { icon: ClipboardList, title: t("publicSite.feature.menus.title"), description: t("publicSite.feature.menus.description") },
    { icon: BarChart3, title: t("publicSite.feature.reports.title"), description: t("publicSite.feature.reports.description") },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#081321] text-slate-100">
      {!form && <SkipToContent target="public-content" />}
      {!authOwnsLayout && (
      <header className="orbita-public-header sticky top-0 z-50 border-b border-white/10 bg-[#081321]/90 backdrop-blur-xl">
        <nav className="mx-auto flex flex-wrap orbita-fluid items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-8 sm:py-4">
          <a href="#/home" className="flex min-w-0 items-center gap-3 text-xl font-bold tracking-tight">
            <span className="orbita-public-brand-icon grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-600 text-[#071321] shadow-lg shadow-cyan-500/20">◉</span>
            <span>Órbita <span className="hidden font-medium text-cyan-300 sm:inline">Comércio Cloud</span></span>
          </a>
          <div className="orbita-public-nav-links flex min-w-0 flex-wrap items-center justify-end gap-2 text-sm">
            <LanguageSelector compact />
            <a className="hidden rounded-lg px-2 py-2 font-semibold text-teal-200 hover:bg-teal-300/10 lg:inline-flex" href="#/agenda">Agenda</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#recursos">{t("publicSite.nav.features")}</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#segmentos">{t("publicSite.nav.segments")}</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#planos">{t("publicSite.nav.plans")}</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#/atualizacoes">{t("publicSite.nav.updates")}</a>
            {isFirebase && <a href="/#/desenvolvedores" className="hidden text-cyan-200 lg:inline">{t("access.developer.title")}</a>}{isFirebase && <a className="hidden rounded-lg px-2 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100 lg:inline-flex" href="#/parceiros/cadastro">{t("publicSite.nav.partner")}</a>}
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#ecossistema">{t("publicSite.nav.ecosystem")}</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#sugestoes">{t("publicSite.nav.suggestions")}</a>
            {isFirebase && <a className="hidden rounded-xl border border-cyan-300/25 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-200/10 xl:inline-flex" href="/#/patrocinador">{t("publicSite.nav.sponsor")}</a>}
            <a className="orbita-primary-login rounded-xl bg-cyan-300 px-3 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-200 sm:px-4 sm:py-2.5 sm:text-sm" href="#/login">{t("publicSite.nav.login")}</a>
            <details className="orbita-public-menu lg:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-xl border border-white/20 px-2 py-2 [&::-webkit-details-marker]:hidden">
                <Menu size={18} aria-hidden="true"/>{t("menu")}
              </summary>
              <div className="absolute inset-x-3 top-full z-50 mt-2 grid max-h-[60dvh] overflow-auto gap-1 rounded-2xl border border-white/15 bg-[#102236] p-3 shadow-xl">
                {[
                  ["#recursos", t("publicSite.nav.features")], ["#segmentos", t("publicSite.nav.segments")],
                  ["#planos", t("publicSite.nav.plans")], ["#/atualizacoes", t("publicSite.nav.updates")],
                  ["#ecossistema", t("publicSite.nav.ecosystem")], ["#sugestoes", t("publicSite.nav.suggestions")],
                  ["#/agenda", "Agenda"], ...(isFirebase ? [["/#/desenvolvedores", t("access.developer.title")], ["#/parceiros/cadastro", t("publicSite.nav.partner")], ["/#/patrocinador", t("publicSite.nav.sponsor")]] : []),
                ].map(([href, label]) => <a key={href} href={href} className="rounded-lg px-3 py-2 hover:bg-white/10"
                  onClick={e => { e.currentTarget.closest("details").open = false; }}>{label}</a>)}
              </div>
            </details>
          </div>
        </nav>
      </header>
      )}

      {form || (
        <main id="public-content" tabIndex={-1} className="min-w-0">
          <section className="relative isolate">
            <div className="pointer-events-none absolute -right-40 -top-24 -z-10 h-[34rem] w-[34rem] rounded-full bg-blue-600/20 blur-3xl" />
            <div className="pointer-events-none absolute -left-40 top-40 -z-10 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="orbita-adaptive-grid mx-auto grid orbita-fluid items-center gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-xs font-bold uppercase tracking-[.18em] text-cyan-200">
                  <span className="h-2 w-2 rounded-full bg-cyan-300" /> {t("publicSite.eyebrow")}
                </p>
                <h1 className="mt-7 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
                  {t("publicSite.headline")}
                </h1>
                <p className="mt-7 max-w-2xl text-lg leading-relaxed text-slate-300">
                  {t("publicSite.description")}
                </p>
                <div className="mt-9 flex flex-wrap gap-3">
                  <a href="#/register" className="inline-flex items-center gap-3 rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 shadow-xl shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:bg-cyan-200">
                    {t("publicSite.start")} <ArrowRight size={18}/>
                  </a>
                  <a href="#recursos" className="rounded-xl border border-white/15 px-6 py-3.5 font-semibold text-white transition hover:bg-white/5">{t("publicSite.explore")}</a>
                  <InstallAppButton />
                </div>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
                  {t("publicSite.benefits", { returnObjects: true }).map((x, index) => <span key={index} className="inline-flex items-center gap-2"><Check size={16} className="text-cyan-300"/>{x}</span>)}
                </div>
                <p className="mt-4 max-w-xl text-xs leading-relaxed text-slate-500">{t("publicSite.install")}</p>
              </div>

              <div className="relative">
                <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-cyan-400/20 via-blue-500/10 to-orange-400/10 blur-2xl"/>
                <div className="relative rounded-[2rem] border border-white/10 bg-[#101f31]/95 p-5 shadow-2xl shadow-black/40 sm:p-7">
                  <div className="flex items-center justify-between border-b border-white/10 pb-5">
                    <div><p className="text-sm font-semibold">{t("publicSite.card.title")}</p><p className="mt-1 text-xs text-slate-400">{t("publicSite.card.subtitle")}</p></div>
                    <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">{t("publicSite.card.badge")}</span>
                  </div>
                  <div className="orbita-adaptive-grid mt-5 grid grid-cols-2 gap-3">
                    {[["products",t("publicSite.card.products"),t("publicSite.card.productsSub"),Package],["stock",t("publicSite.card.stock"),t("publicSite.card.stockSub"),Store],["finance",t("publicSite.card.finance"),t("publicSite.card.financeSub"),Wallet],["team",t("publicSite.card.team"),t("publicSite.card.teamSub"),Users]].map(([key,title,sub,Icon]) => <div key={key} className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><Icon className="text-cyan-300" size={22}/><p className="mt-5 font-semibold">{title}</p><p className="mt-1 text-xs text-slate-400">{sub}</p></div>)}
                  </div>
                  <div className="mt-4 rounded-2xl border border-cyan-300/20 bg-cyan-300/[.07] p-4">
                    <div className="flex items-center gap-3"><BarChart3 className="text-cyan-200"/><div><p className="text-sm font-semibold">{t("publicSite.card.insight")}</p><p className="mt-1 text-xs text-slate-400">{t("publicSite.card.insightSub")}</p></div></div>
                  </div>
                  <p className="mt-5 text-center text-[11px] text-slate-500">{t("publicSite.card.caption")}</p>
                </div>
              </div>
            </div>
          </section>

          <section id="recursos" className="scroll-mt-24 border-y border-white/10 bg-[#0d1b2a]">
            <div className="mx-auto orbita-fluid px-5 py-20 sm:px-8">
              <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.features.eyebrow")}</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{t("publicSite.features.title")}</h2><p className="mt-4 leading-relaxed text-slate-400">{t("publicSite.features.description")}</p></div>
              <div className="orbita-adaptive-grid mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {features.map(({icon:Icon,title,description}) => <article key={title} className="rounded-2xl border border-white/10 bg-white/[.035] p-6 transition hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-white/[.055]"><div className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200"><Icon size={22}/></div><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p></article>)}
              </div>
            </div>
          </section>

          <PublicIndustryDiscovery />

          <section className="border-y border-white/10 bg-gradient-to-r from-[#10263a] via-[#102033] to-[#17233a]">
            <div className="orbita-adaptive-grid mx-auto grid orbita-fluid gap-8 px-5 py-14 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
              <div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.real.eyebrow")}</p><h2 className="mt-3 text-2xl font-bold">{t("publicSite.real.title")}</h2><p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">{t("publicSite.real.description")}</p></div>
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 p-4"><ShieldCheck className="text-cyan-200" size={28}/><span className="text-sm font-semibold">{t("publicSite.real.badge")}</span></div>
            </div>
          </section>

          {isFirebase && <section className="mx-auto orbita-fluid px-5 py-12 sm:px-8"><div className="rounded-3xl border border-violet-300/25 bg-violet-300/[.07] p-8"><h2 className="text-3xl font-bold">{t("developerPublic.headline")}</h2><p className="mt-3 max-w-3xl text-slate-300">{t("developerPublic.intro")}</p><a href="/#/desenvolvedores" className="mt-5 inline-block rounded-xl bg-violet-300 px-5 py-3 font-bold text-slate-950">{t("access.learnDeveloper")}</a></div></section>}
          {isFirebase && <section className="mx-auto orbita-fluid px-5 py-16 sm:px-8"><div className="rounded-3xl border border-cyan-300/20 bg-cyan-300/[.07] p-8 sm:p-10"><div className="orbita-adaptive-grid grid gap-8 md:grid-cols-[1fr_auto] md:items-center"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.partners.eyebrow")}</p><h2 className="mt-3 text-3xl font-bold">{t("publicSite.partners.title")}</h2><p className="mt-3 max-w-2xl text-slate-300">{t("publicSite.partners.description")}</p></div><a href="/#/parceiros" className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 px-5 py-3 font-semibold text-cyan-100 hover:bg-cyan-200/10">{t("publicSite.partners.cta")} <ArrowRight size={17}/></a></div></div></section>}


          <section id="ecossistema" className="scroll-mt-24 border-y border-white/10 bg-[#081523]">
            <div className="mx-auto orbita-fluid px-5 py-20 sm:px-8">
              <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.ecosystem.eyebrow")}</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{t("publicSite.ecosystem.title")}</h2><p className="mt-4 leading-relaxed text-slate-400">{t("publicSite.ecosystem.description")}</p></div>
              <div className="orbita-adaptive-grid mt-10 grid gap-5 lg:grid-cols-3">
                <article className="flex flex-col rounded-2xl border border-cyan-300/20 bg-[#102236] p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200"><Store size={22}/></div><h3 className="mt-5 text-xl font-semibold">{t("publicSite.ecosystem.useTitle")}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{t("publicSite.ecosystem.useDescription")}</p><a href="#planos" className="mt-5 inline-flex items-center gap-2 font-semibold text-cyan-200 hover:text-white">{t("publicSite.ecosystem.useCta")} <ArrowRight size={16}/></a></article>
                <article className="flex flex-col rounded-2xl border border-emerald-300/20 bg-[#102236] p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-300/10 text-emerald-200"><Users size={22}/></div><h3 className="mt-5 text-xl font-semibold">{t("publicSite.ecosystem.referTitle")}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{t("publicSite.ecosystem.referDescription")}</p><a href="/#/parceiros/cadastro" className="mt-5 inline-flex items-center gap-2 font-semibold text-emerald-200 hover:text-white">{t("publicSite.ecosystem.referCta")} <ArrowRight size={16}/></a></article>
                <article className="flex flex-col rounded-2xl border border-violet-300/20 bg-[#102236] p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><Github size={22}/></div><h3 className="mt-5 text-xl font-semibold">{t("publicSite.ecosystem.buildTitle")}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{t("publicSite.ecosystem.buildDescription")}</p><div className="mt-5 flex flex-wrap gap-4"><a href="/#/atualizacoes" className="inline-flex items-center gap-2 font-semibold text-violet-200 hover:text-white">{t("publicSite.ecosystem.updates")} <ArrowRight size={16}/></a><a href="https://wa.me/5527988792730?text=Ol%C3%A1%2C%20quero%20conversar%20sobre%20aprender%20e%20contribuir%20com%20o%20desenvolvimento%20da%20%C3%93rbita." target="_blank" rel="noreferrer" className="text-sm text-slate-300 underline underline-offset-4 hover:text-white">{t("publicSite.ecosystem.contact")}</a></div></article>
              </div>
            </div>
          </section>

          <section id="planos" className="scroll-mt-24 bg-[#0d1b2a]">
            <div className="mx-auto orbita-fluid px-5 py-20 sm:px-8">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.plans.eyebrow")}</p>
              <h2 className="mt-4 text-3xl font-bold">{t("publicSite.plans.title")}</h2>
              <p className="mt-3 max-w-3xl leading-relaxed text-slate-400">{t("publicSite.plans.description")}</p>
              <div className="orbita-adaptive-grid mt-9 grid gap-5 lg:grid-cols-2">
                <article className="rounded-3xl border border-cyan-300/20 bg-[#132333] p-6 sm:p-8">
                  <h3 className="text-xl font-semibold text-white">{t("publicSite.plans.monthlyTitle")}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{t("publicSite.plans.monthlyDescription")}</p>
                  <ul className="mt-5 space-y-3 text-sm text-slate-300">
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.itemModules")}</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.itemScale")}</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.itemGrow")}</li>
                  </ul>
                </article>
                <article className="rounded-3xl border border-white/10 bg-[#132333] p-6 sm:p-8">
                  <h3 className="text-xl font-semibold text-white">{t("publicSite.plans.externalTitle")}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{t("publicSite.plans.externalDescription")}</p>
                  <ul className="mt-5 space-y-3 text-sm text-slate-300">
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.externalItemDetail")}</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.externalItemAccount")}</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.externalItemMonthly")}</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> {t("publicSite.plans.externalItemLimit")}</li>
                  </ul>
                </article>
              </div>
              <p className="mt-6 max-w-4xl text-sm leading-relaxed text-slate-400">{t("publicSite.plans.transparency")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="https://wa.me/5527988792730?text=Ol%C3%A1%21%20Vim%20pelo%20site%20da%20%C3%93rbita%20e%20gostaria%20de%20falar%20com%20um%20especialista%20sobre%20uma%20proposta%20personalizada." target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 transition hover:bg-cyan-200">Falar com um especialista <ArrowRight size={18}/></a>
                <a href="#/register" className="inline-flex items-center justify-center rounded-xl border border-white/15 px-6 py-3.5 font-semibold text-white hover:bg-white/5">{t("publicSite.plans.createAccount")}</a>
              </div>
            </div>
          </section>

          <PublicSponsorCarousel />

          <section className="mx-auto orbita-fluid px-5 py-16 sm:px-8"><div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#12283b] to-[#101a2a] p-8 text-center sm:p-12"><Smartphone className="mx-auto text-cyan-200" size={30}/><h2 className="mt-4 text-3xl font-bold">{t("publicSite.cta.title")}</h2><p className="mx-auto mt-3 max-w-xl text-slate-400">{t("publicSite.cta.description")}</p><a href="#/register" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 hover:bg-cyan-200">{t("publicSite.cta.start")} <ArrowRight size={18}/></a></div></section>
        </main>
      )}

      {!authOwnsLayout && (
      <footer className="border-t border-white/10 bg-[#060e18]">
        <div className="mx-auto flex orbita-fluid flex-wrap items-center justify-between gap-6 px-5 py-8 text-sm sm:px-8">
          <div><p className="font-bold">Órbita <span className="font-medium text-cyan-300">Comércio Cloud</span></p><p className="mt-2 text-xs text-slate-500">{t("publicSite.footer.tagline")}</p><p className="mt-1 text-xs text-slate-500"><AppVersion /></p></div>
          <div className="flex flex-wrap gap-5 text-slate-400"><a href="#recursos" className="hover:text-white">{t("publicSite.footer.features")}</a><a href="#ecossistema" className="hover:text-white">{t("publicSite.footer.ecosystem")}</a><a href="#planos" className="hover:text-white">{t("publicSite.footer.plans")}</a><a href="#/agenda" className="hover:text-white">Agenda</a><a href="#/atualizacoes" className="hover:text-white">{t("publicSite.footer.updates")}</a><a href="#/login" className="hover:text-white">{t("publicSite.footer.login")}</a><a href="#/register" className="hover:text-white">{t("publicSite.footer.register")}</a></div>
          <div className="text-xs text-slate-500"><p>{t("publicSite.footer.author")}</p><a className="mt-1 inline-block underline" href="https://wa.me/5527988792730" target="_blank" rel="noreferrer">{t("publicSite.footer.contact")}</a></div>
        </div>
      </footer>
      )}
    </div>
  );
}


