import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { workspaceAppRequest } from "../domain/workspaceApp.js";
import { employeePathFromLocation, employeeLoginEmail } from "../domain/employeeAccess.js";
import { Field } from "../components/ui";
import { LanguageSelector } from "../components/LanguageSelector";

/** Funcionários entram com a conta já vinculada pelo administrador. */
export default function EmployeeLogin({ storePath }) {
  const { t } = useTranslation();
  const path = storePath || employeePathFromLocation(window.location);
  const [email, setEmail] = useState(() => employeeLoginEmail(window.location));
  const [branding, setBranding] = useState(null);
  useEffect(() => {
    let active = true;
    repository.employeeLoginBranding(path).then(value => {
      if (active) setBranding({ ...value, path });
    }).catch(() => {});
    return () => { active = false; };
  }, [path]);
  const store = branding?.path === path ? branding : null;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function signIn(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await repository.loginWithStorePassword(path, email.trim(), password);
    } catch (cause) {
      setError(["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(cause.code)
        ? t("authPage.invalidCredentials") : cause.message);
    } finally {
      setBusy(false);
    }
  }
  async function googleLogin() {
    setBusy(true); setMessage(""); setError("");
    try { await repository.loginWithGoogle(); }
    catch { setError(t("access.loginFailed")); }
    finally { setBusy(false); }
  }
  async function reset() {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t("employeeAccess.emailRequired"));
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await repository.resetPassword(email.trim());
      setMessage(t("employeeAccess.resetSent"));
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center bg-[#081321] px-5 py-10 text-slate-100">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-white/15 bg-[#101f31] p-6">
        <div className="flex items-center justify-between gap-3">
          <a href="/#/home" className="font-bold text-cyan-300">◉ Órbita</a>
          <LanguageSelector compact />
        </div>
        {store?.name && <div className="space-y-2 text-center">
          {store.logo && <img src={store.logo} alt={store.name} className="mx-auto h-24 max-w-full rounded-xl bg-white p-2 object-contain"/>}
          <p className="text-lg font-semibold">{store.name}</p>
        </div>}
        <h1 className="text-2xl font-bold">{t("employeeAccess.title")}</h1>
        <p className="text-sm text-slate-300">{t("employeeAccess.description")}</p>
        <form onSubmit={signIn} className="space-y-4">
          <Field label={t("email")} name="email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} />
          <Field label={t("password")} name="password" type="password" autoComplete="current-password" required />
          <button disabled={busy} className="w-full rounded-xl bg-cyan-300 px-4 py-3 font-bold text-slate-950 disabled:opacity-50">{t("auth.login")}</button>
          <button disabled={busy} type="button" onClick={reset} className="text-sm text-cyan-200 underline">{t("employeeAccess.reset")}</button>
        </form>
        {workspaceAppRequest(window.location)?.role === "seller" && <button type="button" disabled={busy} className="w-full rounded-xl border border-cyan-300/40 p-3 font-semibold text-cyan-100" onClick={googleLogin}>{t("access.google")}</button>}
        {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      </section>
    </main>
  );
}

