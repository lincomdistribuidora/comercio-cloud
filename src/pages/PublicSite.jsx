import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Package,
  Users,
  Wallet,
  Building2,
  ArrowRight,
  Check,
  Sun,
  Moon,
} from "lucide-react";
import DemoAccess from "./DemoAccess";
import Auth from "./Auth";
import { Signup } from "./Signup";
import { isFirebase } from "../infrastructure/firebase";
/** Rotas públicas em hash, compatíveis com hospedagem estática e recarga direta. */
const currentRoute = () => window.location.hash.replace(/^#\/?/, "") || "home";
/** Home pública e pontos de entrada de proprietários, funcionários e operador. */
export function PublicSite({ theme, toggleTheme }) {
  const { t } = useTranslation();
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const form =
    route === "login" ? (
      isFirebase ? (
        <Auth />
      ) : (
        <DemoAccess />
      )
    ) : route === "admin-setup" && !isFirebase ? (
      <DemoAccess mode="setup" />
    ) : route === "register" ? (
      isFirebase ? (
        <Auth initialRegister />
      ) : (
        <Signup />
      )
    ) : null;
  return (
    <div className="min-h-screen bg-mist text-ink">
      <header className="border-b border-slate-200 dark:border-slate-700 bg-surface">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a
            href="#/home"
            className="text-2xl font-bold tracking-tight text-brand"
          >
            ◉ {t("brand")}
          </a>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-slate-500 dark:text-slate-300 sm:inline">
              {t("appearance.language")}
            </span>
            <button
              onClick={toggleTheme}
              aria-label={t(
                theme === "dark" ? "appearance.light" : "appearance.dark",
              )}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <a className="font-medium" href="#/login">
              {t("home.login")}
            </a>
            <a
              className="rounded-xl bg-[#147d64] px-4 py-2.5 font-semibold text-white"
              href="#/register"
            >
              {t("home.create")}
            </a>
          </div>
        </nav>
      </header>
      {form || (
        <main>
          <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:py-24">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">
                {t("home.eyebrow")}
              </p>
              <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
                {t("home.title")}
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-500 dark:text-slate-300">
                {t("home.description")}
              </p>
              <a
                href="#/register"
                className="mt-8 inline-flex items-center gap-3 rounded-xl bg-[#147d64] px-6 py-3.5 font-semibold text-white"
              >
                {t("home.start")}
                <ArrowRight size={18} />
              </a>
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">
                {t("home.freeHint")}
              </p>
            </div>
            <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-surface p-6 shadow-xl sm:p-8">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{t("home.previewTitle")}</span>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-3 py-1 text-xs text-brand">
                  {t("home.previewBadge")}
                </span>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {["stock", "team", "finance", "businesses"].map((key, i) => {
                  const Icon = [Package, Users, Wallet, Building2][i];
                  return (
                    <div key={key} className="rounded-2xl bg-mist p-5">
                      <Icon className="text-brand" size={23} />
                      <p className="mt-4 font-semibold">
                        {t("home.features." + key + ".title")}
                      </p>
                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">
                        {t("home.features." + key + ".description")}
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-6 text-xs text-slate-400">
                {t("home.previewHint")}
              </p>
            </div>
          </section>
          <section className="border-y border-slate-200 dark:border-slate-700 bg-surface">
            <div className="mx-auto max-w-7xl px-6 py-12">
              <p className="text-center text-lg font-medium">
                {t("home.sectors")}
              </p>
              <div className="mt-8 grid gap-5 sm:grid-cols-3">
                {["one", "two", "three"].map((key, i) => (
                  <div
                    key={key}
                    className="rounded-2xl border border-slate-200 dark:border-slate-700 p-5"
                  >
                    <span className="text-sm font-bold text-brand">
                      0{i + 1}
                    </span>
                    <h2 className="mt-3 font-semibold">
                      {t("home.steps." + key + ".title")}
                    </h2>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">
                      {t("home.steps." + key + ".description")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <section className="mx-auto max-w-7xl px-6 py-16">
            <h2 className="text-3xl font-semibold">{t("home.plansTitle")}</h2>
            <p className="mt-3 text-slate-500 dark:text-slate-300">
              {t("home.plansHint")}
            </p>
            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {["free", "basic", "premium"].map((key) => (
                <div
                  key={key}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-surface p-6"
                >
                  <h3 className="text-xl font-semibold">{t("plans." + key)}</h3>
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-300">
                    {t(
                      key === "free" ? "home.freeDescription" : "plans.future",
                    )}
                  </p>
                  {key === "free" && (
                    <a
                      href="#/register"
                      className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand"
                    >
                      <Check size={17} />
                      {t("home.create")}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        </main>
      )}
      <footer className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4 border-t border-slate-200 dark:border-slate-700 px-6 py-6 text-xs text-slate-500 dark:text-slate-300">
        <span>
          ◉ {t("brand")} · {t("appearance.language")}
        </span>
        <a className="underline" href="#/admin-setup">
          {t("localAuth.firstAdmin")}
        </a>
      </footer>
    </div>
  );
}
