import { useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Button, Card, Field } from "../components/ui";
/** Cadastro de proprietário e primeira empresa; não concede administração da plataforma. */
export function Signup() {
  const { t } = useTranslation();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError("");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (f.password !== f.confirmPassword) {
      setError(t("localAuth.passwordMismatch"));
      return;
    }
    setBusy(true);
    try {
      await repository.registerOwner(f);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <Card title={t("signup.title")}>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-300">
          {t("signup.description")}
        </p>
        <form onSubmit={submit} className="space-y-4">
          <Field
            label={t("signup.name")}
            name="name"
            minLength={2}
            maxLength={120}
            autoComplete="name"
            required
          />
          <Field
            label={t("email")}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <Field
            label={t("signup.company")}
            name="companyName"
            minLength={2}
            maxLength={120}
            required
          />
          <Field
            label={t("password")}
            name="password"
            type="password"
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            required
          />
          <Field
            label={t("localAuth.confirmPassword")}
            name="confirmPassword"
            type="password"
            minLength={8}
            autoComplete="new-password"
            required
          />
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <Button disabled={busy}>{t("signup.submit")}</Button>
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {t("signup.local")}
          </p>
          <a href="#/login" className="block text-sm text-brand underline">
            {t("auth.haveAccount")}
          </a>
        </form>
      </Card>
    </main>
  );
}
