import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { ReferralNotice } from "../components/ReferralNotice";
import DemoAccess from "./DemoAccess";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";
import { Button, Field } from "../components/ui";
import { Chrome } from "lucide-react";

/** Entrada por e-mail com decisão explícita entre entrar e cadastrar. */
export default function Auth({ initialRegister = false, partner = false, onPartnerEnrolled }) {
  const { t } = useTranslation();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [notice, setNotice] = useState("");
  const [register, setRegister] = useState(initialRegister);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingGoogleLink, setPendingGoogleLink] = useState(false);

  if (!isFirebase) return <DemoAccess />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      if (step === "email") {
        const { data } = await httpsCallable(firebase.functions, "accountEntry")({ email: email.trim() });
        if (typeof data.exists !== "boolean") throw Error("Não foi possível verificar o e-mail.");
        setRegister(!data.exists);
        setNotice(data.exists
          ? "Encontramos sua conta. Informe sua senha para entrar."
          : "Ainda não existe uma conta com este e-mail. Preencha os dados para cadastrar.");
        setStep("password");
      } else {
        const user = await repository.login(email.trim(), form.get("password"), register);
        if (pendingGoogleLink) {
          await repository.linkGoogleToCurrentUser(user);
          setPendingGoogleLink(false);
          setNotice("Conta Google vinculada com sucesso.");
        }
        if (partner && register) {
          const { data } = await httpsCallable(firebase.functions, "partnerEnrollment")({
            contact: { name: partnerName.trim(), phone: partnerPhone.replace(/[^0-9+]/g, "") },
          });
          onPartnerEnrolled?.(data);
        }
        if (register) {
          await repository.sendVerificationEmail(user);
          await repository.logout();
          setStep("email");
          setNotice("Conta criada. Enviamos um link de verificação para seu e-mail. Confirme o endereço e depois entre normalmente.");
          setRegister(false);
          return;
        }
      }
    } catch (e) {
      if (e.code === "auth/email-already-in-use") {
        setRegister(false);
        setNotice("Este e-mail já está cadastrado. Informe sua senha para entrar.");
      } else {
        setError(e.code === "auth/invalid-credential"
          ? "Não foi possível entrar. Confira sua senha ou use Esqueci minha senha."
          : e.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setBusy(true);
    setError("");
    try {
      const user = await repository.loginWithGoogle();
      if (partner) {
        const { data } = await httpsCallable(firebase.functions, "partnerEnrollment")({
          contact: { name: user.displayName || user.email || "Parceiro", phone: "" },
        });
        onPartnerEnrolled?.(data);
      }
    } catch (e) {
      if (e.code === "auth/account-exists-with-different-credential" && e.customData?.email) {
        setEmail(e.customData.email);
        setRegister(false);
        setPendingGoogleLink(true);
        setStep("password");
        setNotice("Este e-mail já tem uma conta por senha. Entre com a senha atual para vincular o Google com segurança.");
      } else {
        setError(e.message);
      }
    } finally {
      setBusy(false);
    }
  }

  function backToEmail() {
    setStep("email");
    setEmail("");
    setNotice("");
    setError("");
  }

  const actionLabel = step === "email"
    ? "Verificar e-mail"
    : partner
      ? (register ? "Criar cadastro de sócio" : "Entrar")
      : t(register ? "auth.createAccount" : "auth.login");

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="flex flex-col justify-between bg-[#142b2a] p-10 text-white lg:p-16">
        <div className="space-y-5">
          <a href="/#/home" className="inline-block text-3xl font-bold tracking-tight">◉ {t("brand")}</a>
          <nav aria-label="Navegação de acesso" className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
            <a href="/#/home" className="text-cyan-100 hover:text-white">Página inicial</a>
            <a href="/#/parceiros" className="text-cyan-100 hover:text-white">Benefícios para sócios</a>
            {partner
              ? <a href="/#/login" className="text-cyan-100 hover:text-white">Entrar como cliente Órbita</a>
              : <a href="/#/parceiros/cadastro" className="text-cyan-100 hover:text-white">Entrar como sócio</a>}
          </nav>
        </div>
        <div>
          <span className="text-sm text-emerald-300">{partner ? "PROGRAMA DE SÓCIOS ÓRBITA" : t("auth.eyebrow")}</span>
          <h1 className="mt-5 max-w-lg text-5xl font-semibold leading-tight">
            {partner ? "Seu relacionamento com a Órbita começa aqui." : t("auth.headline")}
          </h1>
          <p className="mt-6 max-w-md text-slate-300">
            {partner ? "Indique empresas, acompanhe seus resultados e tenha uma área exclusiva para gerenciar suas indicações." : t("auth.description")}
          </p>
        </div>
        <p className="mt-10 text-sm text-slate-400">{t("auth.footer")}</p>
      </section>
      <section className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <p className="text-sm text-brand">{t("auth.welcome")}</p>
          <h2 className="text-3xl font-semibold">
            {step === "email"
              ? (partner ? "Entre na área de sócios" : "Entre ou crie sua conta")
              : partner
                ? (register ? "Criar cadastro de sócio" : "Entrar na área do sócio")
                : t(register ? "auth.register" : "auth.login")}
          </h2>
          <ReferralNotice />
          <button type="button" onClick={continueWithGoogle} disabled={busy} className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-3 font-semibold disabled:opacity-50">
            <Chrome size={19} /> Continuar com Google
          </button>
          <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700"/><span>ou use seu e-mail</span><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700"/></div>
          <Field
            label={t("email")}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            readOnly={step !== "email"}
            autoFocus={step === "email"}
            onChange={e => setEmail(e.target.value)}
            required
          />
          {step === "password" && partner && register && <>
            <Field label="Nome completo" name="partnerName" autoComplete="name" value={partnerName} onChange={e=>setPartnerName(e.target.value)} required minLength={2}/>
            <Field label="Telefone com DDD" name="partnerPhone" type="tel" autoComplete="tel" placeholder="(27) 99999-9999" value={partnerPhone} onChange={e=>setPartnerPhone(e.target.value)} required/>
          </>}
          {step === "password" && <Field
            label={t("password")}
            name="password"
            type="password"
            minLength={register ? 8 : undefined}
            autoComplete={register ? "new-password" : "current-password"}
            autoFocus
            required
          />}
          {notice && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{notice}</p>}
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <Button disabled={busy || (step === "password" && partner && register && (!partnerName.trim() || partnerPhone.replace(/\D/g, "").length < 10))}>
            {busy ? "Aguarde…" : actionLabel}
          </Button>
          {step === "password" && <button type="button" className="block text-sm text-brand" onClick={backToEmail}>Voltar e informar outro e-mail</button>}
          <button
            type="button"
            className="block text-sm text-slate-500 dark:text-slate-300"
            onClick={async () => {
              if (!email) { setError(t("auth.emailFirst")); return; }
              try {
                await repository.resetPassword(email.trim());
                setError(t("auth.resetSent"));
              } catch (e) { setError(e.message); }
            }}
          >
            {t("auth.forgot")}
          </button>
          {!partner && <a href="/#/parceiros" className="block font-semibold text-brand">Conheça o programa de sócios</a>}
        </form>
      </section>
    </main>
  );
}
