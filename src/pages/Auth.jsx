import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { ReferralNotice } from "../components/ReferralNotice";
import DemoAccess from "./DemoAccess";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";
import { PreferencesFields } from "../components/PersonalPreferences";
import { Field } from "../components/ui";
import { Chrome } from "lucide-react";
import { LanguageSelector } from "../components/LanguageSelector";

/** Entrada por e-mail com decisão explícita entre entrar e cadastrar. */
export default function Auth({ initialRegister = false, partner = false, defaultRole = "commercial", onPartnerEnrolled }) {
  const { t } = useTranslation();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [partnerProfiles, setPartnerProfiles] = useState(() => ({commercial:defaultRole !== "developer",developer:defaultRole === "developer" || defaultRole === "both"}));
  const [wantsFinancialContribution, setWantsFinancialContribution] = useState(true);
  const [notice, setNotice] = useState("");
  const [preferences,setPreferences] = useState({birthDate:"",gender:"",colors:[],consent:false});
  const [register, setRegister] = useState(initialRegister);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingGoogleLink, setPendingGoogleLink] = useState(false);
  const [googleLoginCancelled, setGoogleLoginCancelled] = useState(false);

  if (!isFirebase) return <DemoAccess />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      if (step === "email") {
        const { data } = await httpsCallable(firebase.functions, "accountEntry")({ email: email.trim() });
        if (typeof data.exists !== "boolean") throw Error(t("authPage.emailCheckFailed"));
        setRegister(!data.exists);
        setNotice(t(data.exists ? "authPage.accountFound" : "authPage.accountNotFound"));
        setStep("password");
      } else {
        const user = await repository.login(email.trim(), form.get("password"), register);
        if (pendingGoogleLink) {
          await repository.linkGoogleToCurrentUser(user);
          setPendingGoogleLink(false);
          setNotice(t("authPage.googleLinked"));
        }
        if (partner && register) {
          const { data } = await httpsCallable(firebase.functions, "partnerEnrollment")({
            contact: { name: partnerName.trim(), phone: partnerPhone.replace(/[^0-9+]/g, "") },
            profiles: partnerProfiles,
            contribution: { wantsFinancialContribution },
          });
          onPartnerEnrolled?.(data, user.uid);
        }
        if (register) {
          let preferenceFailed = false;
          if (preferences.consent) { try { await httpsCallable(firebase.functions,"personalPreferences")({action:"save",preferences}); } catch { preferenceFailed = true; } }
          await repository.sendVerificationEmail(user);
          await repository.logout();
          setStep("email");
          setNotice(t("authPage.accountCreated") + (preferenceFailed ? " Você poderá salvar suas preferências opcionais após entrar." : ""));
          setPreferences({birthDate:"",gender:"",colors:[],consent:false});
          setRegister(false);
          return;
        }
      }
    } catch (e) {
      if (e.code === "auth/email-already-in-use") {
        setRegister(false);
        setNotice(t("authPage.emailAlreadyRegistered"));
      } else {
        setError(e.code === "auth/invalid-credential"
          ? t("authPage.invalidCredentials")
          : (partner ? t("authPage.unexpectedError") : e.message));
      }
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setBusy(true);
    setGoogleLoginCancelled(false);
    setNotice("");
    setError("");
    try {
      const user = await repository.loginWithGoogle();
      if (partner) {
        const enroll = httpsCallable(firebase.functions, "partnerEnrollment");
        const lookup = await enroll({action:"lookup"});
        const payload = { contact:{name:user.displayName || user.email || "Parceiro",phone:user.phoneNumber || ""} };
        if (!lookup.data?.enrolled) {
          payload.profiles = partnerProfiles;
          payload.contribution = {wantsFinancialContribution};
        }
        const {data} = await enroll(payload);
        onPartnerEnrolled?.(data, user.uid);
      }
    } catch (e) {
      if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e.code)) {
        setGoogleLoginCancelled(true);
        setNotice(t("authPage.googleLoginCancelled"));
        setError("");
      } else if (e.code === "auth/account-exists-with-different-credential" && e.customData?.email) {
        setEmail(e.customData.email);
        setRegister(false);
        setPendingGoogleLink(true);
        setGoogleLoginCancelled(false);
        setStep("password");
        setNotice(t("authPage.googleLinkPassword"));
      } else {
        setError(partner ? t("authPage.unexpectedError") : e.message);
      }
    } finally {
      setBusy(false);
    }
  }

  function backToEmail() {
    setStep("email");
    setEmail("");
    setNotice("");
    setGoogleLoginCancelled(false);
    setError("");
  }

  const actionLabel = step === "email"
    ? t("authPage.continueEmail")
    : partner
      ? (register ? t("authPage.createPartnerAccount") : t("authPage.signIn"))
      : t(register ? "auth.createAccount" : "auth.login");

  const accentText = partner ? "text-emerald-300" : "text-cyan-300";
  const primaryAction = partner
    ? "w-full rounded-xl bg-emerald-400 px-5 py-3.5 font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
    : "w-full rounded-xl bg-cyan-300 px-5 py-3.5 font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50";
  return (
    <div className="min-h-screen bg-[#081321] text-slate-100">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#081321]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
        <nav className="mx-auto flex w-full orbita-fluid flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <a href="/#/home" className="flex items-center gap-3 text-xl font-bold"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-600 text-[#071321]">◉</span><span>Órbita <span className="font-medium text-cyan-300">Comércio Cloud</span></span></a>
          <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
            <LanguageSelector compact />
            <a className="rounded-xl border border-white/15 px-3 py-2 text-slate-100 hover:bg-white/5" href="/#/home">{t("authPage.nav.home")}</a>
            <a className="rounded-xl border border-cyan-300/25 px-3 py-2 text-cyan-100 hover:bg-cyan-200/10" href="/#/planos">{t("authPage.nav.plans")}</a>
            <a className="rounded-xl border border-emerald-300/25 px-3 py-2 text-emerald-100 hover:bg-emerald-200/10" href="/#/parceiros">{t("authPage.nav.benefits")}</a>
            <a className="rounded-xl bg-cyan-300 px-4 py-2.5 text-center font-bold text-slate-950 hover:bg-cyan-200" href="/#/login">{t("authPage.nav.login")}</a>
            <a className="rounded-lg px-2 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100" href="/#/parceiros/cadastro">{t("authPage.nav.partner")}</a>
          </div>
        </nav>
      </header>
      <main className="orbita-adaptive-grid grid min-h-[calc(100vh-76px)] w-full lg:grid-cols-2">
        <section className={`order-2 flex flex-col justify-center border-b border-white/10 p-6 sm:p-10 lg:order-1 lg:border-b-0 lg:p-14 xl:p-20 ${partner ? "bg-[#102522]" : "bg-[#0c1d33]"}`}>
          <div className="mx-auto w-full max-w-3xl">
            <span className={`text-sm font-bold uppercase tracking-[.18em] ${accentText}`}>{t(partner ? "authPage.partnerEyebrow" : "authPage.clientEyebrow")}</span>
            <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl xl:text-6xl">{t(partner ? "authPage.partnerHeadline" : "authPage.clientHeadline")}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">{t(partner ? "authPage.partnerDescription" : "authPage.clientDescription")}</p>
            <div className="orbita-adaptive-grid mt-8 grid max-w-2xl gap-3 sm:grid-cols-2">
              {(partner ? [t("authPage.partnerFeatures.catalog"), t("authPage.partnerFeatures.proposals"), t("authPage.partnerFeatures.referrals"), t("authPage.partnerFeatures.commissions")] : [t("authPage.clientFeatures.products"), t("authPage.clientFeatures.sales"), t("authPage.clientFeatures.team"), t("authPage.clientFeatures.plans")]).map(item => <div key={item} className={`rounded-2xl border bg-slate-950/20 p-4 text-sm text-slate-200 ${partner ? "border-emerald-300/20" : "border-cyan-300/20"}`}><span className={`mr-2 font-bold ${accentText}`}>✓</span>{item}</div>)}
            </div>
            {partner && <div className="mt-6 rounded-2xl border border-emerald-300/20 bg-[#0b1e1b]/60 p-5">
              <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-300">{t("authPage.partnerJourneyTitle")}</p>
              <p className="mt-2 text-sm leading-6 text-slate-200">{t("authPage.partnerJourneyDescription")}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-emerald-100"><span>{t("authPage.partnerStepCatalog")}</span><span>{t("authPage.partnerStepProposals")}</span><span>{t("authPage.partnerStepResults")}</span></div>
            </div>}
            <div className="mt-8 flex flex-wrap gap-3">
              {partner ? <>
                <a href="/#/parceiros" className="rounded-xl bg-emerald-400 px-5 py-3 font-bold text-slate-950 hover:bg-emerald-300">{t("authPage.partnerCtaBenefits")}</a>
                <a href="/#/home" className="rounded-xl border border-white/20 px-5 py-3 font-semibold text-white hover:bg-white/5">{t("authPage.partnerCtaHome")}</a>
              </> : <>
                <a href="/#/planos" className="rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950 hover:bg-cyan-200">{t("authPage.clientCtaPlans")}</a>
                <a href="/#/home" className="rounded-xl border border-white/20 px-5 py-3 font-semibold text-white hover:bg-white/5">{t("authPage.clientCtaHome")}</a>
              </>}
            </div>
            <p className="mt-10 text-sm text-slate-500">{partner ? t("authPage.partnerFootnote") : t("authPage.clientFootnote")}</p>
          </div>
        </section>
        <section className="order-1 flex items-center justify-center px-5 py-10 sm:px-10 lg:order-2 lg:px-14 xl:px-20">
          <form onSubmit={submit} className="w-full max-w-xl space-y-5">
            <p className={`text-sm font-semibold ${accentText}`}>{partner ? t("authPage.partnerAreaLabel") : t("authPage.clientAreaLabel")}</p>
            <h2 className="text-3xl font-semibold">{step === "email" ? (partner ? t("authPage.partnerEmailTitle") : t("authPage.clientEmailTitle")) : partner ? (register ? t("authPage.partnerRegisterTitle") : t("authPage.partnerPasswordTitle")) : t(register ? "auth.register" : "auth.login")}</h2>
            {step === "email" && <p className="text-sm leading-5 text-slate-400">{partner ? t("authPage.partnerEmailHint") : t("authPage.clientEmailHint")}</p>}
            <ReferralNotice />

            {partner && register && <fieldset className="space-y-3 rounded-2xl border border-emerald-300/25 bg-emerald-950/20 p-4">
              <legend className="px-1 text-sm font-semibold text-emerald-100">{t("authPage.partnerProfilesLegend")}</legend>
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={partnerProfiles.commercial} onChange={e=>setPartnerProfiles(current=>({...current,commercial:e.target.checked}))}/><span><b className="block">{t("authPage.partnerCommercialTitle")}</b><span className="mt-1 block text-xs leading-5 text-slate-400">{t("authPage.partnerCommercialDescription")}</span></span></label>
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={partnerProfiles.developer} onChange={e=>setPartnerProfiles(current=>({...current,developer:e.target.checked}))}/><span><b className="block">{t("authPage.partnerDeveloperTitle")}</b><span className="mt-1 block text-xs leading-5 text-slate-400">{t("authPage.partnerDeveloperDescription")}</span></span></label>
              <label className="flex items-start gap-3 border-t border-white/10 pt-3 text-sm"><input type="checkbox" checked={wantsFinancialContribution} onChange={e=>setWantsFinancialContribution(e.target.checked)}/><span><b className="block">{t("authPage.partnerContributionTitle")}</b><span className="mt-1 block text-xs leading-5 text-slate-400">{t("authPage.partnerContributionDescription")}</span></span></label>
              {!wantsFinancialContribution && <p className="rounded-lg bg-slate-900/70 p-3 text-xs leading-5 text-amber-100">{t("authPage.partnerContributionOptOut")}</p>}
              <p className="text-xs leading-5 text-slate-500">{t("authPage.partnerContributionNotice")}</p>
            </fieldset>}

            <button type="button" onClick={continueWithGoogle} disabled={busy || (partner && register && !partnerProfiles.commercial && !partnerProfiles.developer)} className={`flex w-full items-center justify-center gap-3 rounded-xl border bg-white/[.03] px-4 py-3 font-semibold transition hover:bg-white/[.07] disabled:opacity-50 ${partner ? "border-emerald-300/40 text-emerald-100" : "border-cyan-300/40 text-cyan-100"}`}><Chrome size={19} /> {partner ? t("authPage.partnerGoogle") : t("authPage.clientGoogle")}</button>
            <div className="flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-white/10"/><span>{t("authPage.emailDivider")}</span><span className="h-px flex-1 bg-white/10"/></div>
            <Field label={t("email")} name="email" type="email" autoComplete="email" value={email} readOnly={step !== "email"} autoFocus={step === "email"} onChange={e => setEmail(e.target.value)} required/>
            {step === "password" && partner && register && <>
              <Field label={t("authPage.fullName")} name="partnerName" autoComplete="name" value={partnerName} onChange={e=>setPartnerName(e.target.value)} required minLength={2}/>
              <Field label={t("authPage.phoneWithAreaCode")} name="partnerPhone" type="tel" autoComplete="tel" placeholder={t("authPage.phonePlaceholder")} value={partnerPhone} onChange={e=>setPartnerPhone(e.target.value)} required/>
            </>}
            {step === "password" && <Field label={t("password")} name="password" type="password" minLength={register ? 8 : undefined} autoComplete={register ? "new-password" : "current-password"} autoFocus required/>}
            {notice && <div role="status" className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-3 text-sm text-slate-200"><p>{notice}</p>{googleLoginCancelled && <button type="button" className="mt-2 rounded-lg border border-white/20 px-3 py-1.5 font-semibold hover:bg-white/5" onClick={() => { setNotice(""); setGoogleLoginCancelled(false); }}>{t("authPage.ok")}</button>}</div>}
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            {step === "password" && register && <details className="rounded-xl border border-white/20 p-4"><summary className="cursor-pointer font-semibold">Preferências pessoais (opcional)</summary><div className="mt-3"><PreferencesFields value={preferences} onChange={setPreferences}/></div></details>}
            <button type="submit" disabled={busy || (step === "password" && partner && register && ((!partnerProfiles.commercial && !partnerProfiles.developer) || !partnerName.trim() || partnerPhone.replace(/\D/g, "").length < 10))} className={primaryAction}>{busy ? t("authPage.pleaseWait") : actionLabel}</button>
            {step === "password" && <button type="button" className={`block text-sm ${accentText}`} onClick={backToEmail}>{t("authPage.useAnotherEmail")}</button>}
            <button type="button" className="block text-sm text-slate-400 hover:text-white" onClick={async () => {
              if (!email) { setError(t("auth.emailFirst")); return; }
              try { await repository.resetPassword(email.trim()); setError(t("auth.resetSent")); }
              catch (e) { setError(e.message); }
            }}>{t("auth.forgot")}</button>
          </form>
        </section>
      </main>
    </div>
  );
}
