import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { ReferralNotice } from "../components/ReferralNotice";
import DemoAccess from "./DemoAccess";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";
import { Button, Field } from "../components/ui";
/** Entrada real por e-mail/senha ou abertura explícita da demonstração local. */
export default function Auth({ initialRegister = false, partner = false }) {
  const { t } = useTranslation();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [register, setRegister] = useState(initialRegister),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!isFirebase) return <DemoAccess />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      if (step === "email") {
        const {data} = await httpsCallable(firebase.functions, "accountEntry")({email});
        if (typeof data.exists !== "boolean") throw Error("Não foi possível verificar o e-mail.");
        setRegister(!data.exists);
        setNotice(data.exists ? "Este e-mail já está cadastrado. Digite sua senha para entrar." : "Vamos criar sua conta. Defina uma senha com pelo menos oito caracteres.");
        setStep("password");
      } else {
        await repository.login(email.trim(), f.get("password"), register);
      }
    } catch (e) {
      if (e.code === "auth/email-already-in-use") {
        setRegister(false);
        setNotice("Este e-mail já está cadastrado. Digite sua senha para entrar.");
      } else setError(e.code === "auth/invalid-credential" ? "Não foi possível entrar. Confira sua senha ou use Esqueci minha senha." : e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="flex flex-col justify-between bg-[#142b2a] p-10 text-white lg:p-16">
        <span className="text-3xl font-bold tracking-tight">
          ◉ {t("brand")}
        </span>
        <div>
          <span className="text-sm text-emerald-300">{t("auth.eyebrow")}</span>
          <h1 className="mt-5 max-w-lg text-5xl font-semibold leading-tight">
            {t("auth.headline")}
          </h1>
          <p className="mt-6 max-w-md text-slate-300">
            {t("auth.description")}
          </p>
        </div>
        <p className="mt-10 text-sm text-slate-400 dark:text-slate-400">
          {t("auth.footer")}
        </p>
      </section>
      <section className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <p className="text-sm text-brand">{t("auth.welcome")}</p>
          <h2 className="text-3xl font-semibold">
            {step === "email" ? (partner ? "Acesse a área do parceiro" : "Entre ou crie sua conta") : partner ? (register ? "Criar conta de parceiro" : "Entrar como parceiro") : t(register ? "auth.register" : "auth.login")}
          </h2>
          <ReferralNotice />
          <Field
            label={t("email")}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            readOnly={step !== "email"}
            onChange={e => setEmail(e.target.value)}
            required
          />
          {notice && <p role="status">{notice}</p>}
          {step === "password" && <Field
            label={t("password")}
            name="password"
            type="password"
            minLength={register ? 8 : undefined}
            autoComplete={register ? "new-password" : "current-password"}
            required
          />}
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <Button disabled={busy}>{t("auth.continue")}</Button>
          <button
            type="button"
            className="ml-3 text-sm text-brand"
            onClick={() => {setStep("email"); setNotice(""); setError("");}}
          >
            {step === "password" ? "Alterar e-mail" : ""}
          </button>
          <button
            type="button"
            className="block text-sm text-slate-500 dark:text-slate-300"
            onClick={async () => {

              if (!email) {
                setError(t("auth.emailFirst"));
                return;
              }
              try {
                await repository.resetPassword(email);
                setError(t("auth.resetSent"));
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            {t("auth.forgot")}
          </button>
          {!partner && <a href="/#/parceiros" className="block font-semibold text-brand">Quero ser um parceiro</a>}
          {!isFirebase && (
            <p className="rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-200">
              {t("demoNotice")}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}
