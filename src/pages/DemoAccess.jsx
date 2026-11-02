import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { PLATFORM_ADMIN_EMAIL, LOGIN_METHODS } from "../domain/access.js";
import { Button, Card, Field } from "../components/ui";
/** Acesso de desenvolvimento local com senha derivada, sem conexão com Firebase. */
export default function DemoAccess() {
  const { t } = useTranslation();
  const [tenants, setTenants] = useState([]),
    [setup, setSetup] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [method, setMethod] = useState("email");
  useEffect(() => {
    Promise.all([repository.publicTenants(), repository.localSetupRequired()])
      .then(([list, required]) => {
        setTenants(list);
        setSetup(required);
      })
      .catch((e) => setError(e.message));
  }, []);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (setup) {
        if (f.password !== f.confirmPassword)
          throw new Error(t("localAuth.passwordMismatch"));
        await repository.setupLocalAdmin(f.password);
      } else
        await repository.login(f.identifier, f.password, {
          method,
          tenantId: f.tenantId,
        });
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-lg px-6 py-12">
      <h1 className="mb-8 text-3xl font-bold text-brand">◉ {t("brand")}</h1>
      <Card title={t(setup ? "localAuth.setup" : "localAuth.login")}>
        <p className="mb-5 text-sm text-slate-500 dark:text-slate-300">
          {t("localAuth.notice")}
        </p>
        {setup === null ? (
          <p>{t("loading")}</p>
        ) : (
          <form className="space-y-5" onSubmit={submit}>
            {setup ? (
              <>
                <Field
                  label={t("email")}
                  value={PLATFORM_ADMIN_EMAIL}
                  readOnly
                />
                <p className="text-xs text-brand">{t("localAuth.adminHint")}</p>
              </>
            ) : (
              <>
                <Field label={t("workspace")}>
                  <select name="tenantId">
                    {tenants.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("localAuth.method")}>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                  >
                    {LOGIN_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {t("loginMethods." + m)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={t("localAuth.identifier")}
                  name="identifier"
                  required
                  autoComplete="username"
                  defaultValue={PLATFORM_ADMIN_EMAIL}
                />
              </>
            )}
            <Field
              label={t("password")}
              name="password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete={setup ? "new-password" : "current-password"}
            />
            {setup && (
              <Field
                label={t("localAuth.confirmPassword")}
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
            )}
            {error && (
              <p
                role="alert"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {error}
              </p>
            )}
            <Button disabled={busy}>
              {t(setup ? "localAuth.start" : "auth.continue")}
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
