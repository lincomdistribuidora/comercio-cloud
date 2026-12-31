import DemoAccess from "./DemoAccess";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";
import { ReferralNotice } from "../components/ReferralNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { Chrome, Store, Handshake, Code2, ShieldCheck } from "lucide-react";

const areas = [
  ["client", "/#/login", Store],
  ["partner", "/#/parceiros/portal", Handshake],
  ["developer", "/#/desenvolvedores/portal", Code2],
  ["admin", "/#/administracao/login", ShieldCheck],
];

export default function Auth({ area = "client" }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  if (!isFirebase) return <DemoAccess />;

  async function continueWithGoogle() {
    setBusy(true); setNotice(""); setError("");
    try { await repository.loginWithGoogle(); }
    catch (cause) {
      if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(cause.code))
        setNotice(t("authPage.googleLoginCancelled"));
      else if (cause.code === "auth/account-exists-with-different-credential")
        setError(t("access.legacyAccount"));
      else setError(t("access.loginFailed"));
    } finally { setBusy(false); }
  }
  async function adminLogin(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    try { await repository.login(String(form.get("email")).trim(), String(form.get("password"))); }
    catch { setError(t("access.loginFailed")); }
    finally { setBusy(false); }
  }
  const title = t("access." + area + ".title");
  return <div className="min-h-screen bg-[#081321] text-slate-100">
    <header className="border-b border-white/10 bg-[#081321]">
      <nav className="mx-auto orbita-fluid flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <a href="/#/home" className="flex items-center gap-3 text-xl font-bold"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-600 text-[#071321]">◉</span>Órbita <span className="text-cyan-300">Comércio Cloud</span></a>
        <div className="flex flex-wrap items-center gap-4 text-sm"><LanguageSelector compact/><a href="/#/home">{t("authPage.nav.home")}</a><a href="/#/planos">{t("authPage.nav.plans")}</a><a href="/#/desenvolvedores">{t("access.developer.title")}</a></div>
      </nav>
    </header>
    <main className="mx-auto grid max-w-6xl gap-8 px-5 py-12 lg:grid-cols-[1.1fr_.9fr] lg:gap-12 lg:py-20">
      <section>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{t("access.title")}</h1>
        <p className="mt-4 max-w-xl leading-relaxed text-slate-300">{t("access.intro")}</p>
        <nav aria-label={t("access.title")} className="mt-8 grid gap-3 sm:grid-cols-2">
          {areas.map(([id, href, Icon]) => <a key={id} href={href} aria-current={area === id ? "page" : undefined} className={`rounded-2xl border p-5 transition hover:bg-white/10 ${area === id ? "border-cyan-300 bg-cyan-300/10" : "border-white/15 bg-white/[.03]"}`}>
            <Icon size={25} className="mb-3 text-cyan-300"/><h2 className="text-lg font-semibold">{t("access." + id + ".title")}</h2><p className="mt-2 text-sm leading-6 text-slate-300">{t("access." + id + ".description")}</p>
          </a>)}
        </nav>
        <a href="/#/desenvolvedores" className="mt-6 inline-block text-sm font-semibold text-cyan-300 underline">{t("access.learnDeveloper")}</a>
      </section>
      <section className="self-start rounded-3xl border border-white/15 bg-[#102137] p-6 shadow-xl sm:p-9">
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-300">{t("access." + area + ".hint")}</p>
        <div className="mt-5"><ReferralNotice/></div>
        <button type="button" onClick={continueWithGoogle} disabled={busy} className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-cyan-300 px-4 py-3.5 font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50"><Chrome size={20}/>{busy ? t("authPage.pleaseWait") : t("access.google")}</button>
        {area === "admin" && <details className="mt-5 rounded-xl border border-white/15 p-4"><summary className="cursor-pointer text-sm font-semibold">{t("access.adminLegacy")}</summary><form onSubmit={adminLogin} className="mt-4 grid gap-3"><label className="text-sm">{t("email")}<input className="mt-1 w-full rounded-lg bg-slate-950 p-2 text-white" name="email" type="email" autoComplete="email" required/></label><label className="text-sm">{t("password")}<input className="mt-1 w-full rounded-lg bg-slate-950 p-2 text-white" name="password" type="password" autoComplete="current-password" required/></label><button disabled={busy} className="rounded-lg border border-cyan-300/40 p-2 text-cyan-100">{t("auth.login")}</button></form></details>}
        {notice && <p role="status" className="mt-4 text-sm text-cyan-200">{notice}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
        <p className="mt-6 text-xs leading-5 text-slate-400">{t("access.permissions")}</p>
      </section>
    </main>
  </div>;
}
