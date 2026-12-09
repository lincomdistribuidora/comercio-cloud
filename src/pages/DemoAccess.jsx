import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { repository } from "../application/repository";
import { PLATFORM_ADMIN_EMAIL, LOGIN_METHODS } from "../domain/access.js";
import { Button, Card, Field } from "../components/ui";
/** Acesso de desenvolvimento local com senha derivada, sem conexão com Firebase. */
export default function DemoAccess({ mode = "login", storeLoginPath = null }) {
  const { t } = useTranslation();
  const [tenants, setTenants] = useState([]),
    [setupRequired, setSetupRequired] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [method, setMethod] = useState("email");
  useEffect(() => {
    Promise.all([repository.publicTenants(), repository.localSetupRequired()])
      .then(([list, required]) => {
        setTenants(list);
        setSetupRequired(required);
      })
      .catch((e) => setError(e.message));
  }, []);
  const [migration, setMigration] = useState(false);
  useEffect(() => {
    if (sharedLocal && localStorage.getItem("orbita-demo-v1"))
      repository
        .migrationStatus()
        .then((s) => setMigration(s.empty))
        .catch((e) => setError(e.message));
  }, []);
  const setup = mode === "setup";
  const store = tenants.find((x) => x.path === storeLoginPath);
  const selectedMethod = store?.methods?.length && !store.methods.includes(method)
    ? store.methods[0]
    : method;
  const employeeLogin = !!storeLoginPath;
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
      } else {
        if (employeeLogin && !store)
          throw Error("Loja não encontrada ou arquivada.");
        await repository.login(f.identifier, f.password, {
          method: selectedMethod,
          tenantId: store?.id,
        });
      }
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
          {sharedLocal
            ? "Teste local compartilhado neste computador. Contas e dados ficam no servidor de desenvolvimento, sem Firebase. Cada navegador tem sua própria sessão."
            : t("localAuth.notice")}
        </p>
        {migration && (
          <div className="mb-5 space-y-3 rounded-xl border border-brand p-4">
            <p>
              Encontramos cadastros neste navegador. Transfira-os uma única vez
              para entrar também em uma janela InPrivate, usando as mesmas
              senhas. A cópia original será preservada. Arquivos e fotos
              permanecem neste navegador.
            </p>
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await repository.migrateBrowser(
                    JSON.parse(localStorage.getItem("orbita-demo-v1")),
                  );
                  location.reload();
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Transferir meus cadastros para o servidor local
            </Button>
          </div>
        )}
        {setupRequired === null ? (
          <p>{t("loading")}</p>
        ) : setup && !setupRequired ? (
          <div className="space-y-4">
            <p>{t("localAuth.alreadyConfigured")}</p>
            <a href="#/login" className="text-brand underline">
              {t("home.login")}
            </a>
          </div>
        ) : employeeLogin && !store ? (
          <div className="space-y-4">
            <p className="font-semibold">{t("localAuth.storeMissingTitle")}</p>
            <p className="text-sm">
              {sharedLocal
                ? "Esta loja ainda não está na base compartilhada. Abra o login na janela original e transfira os cadastros locais pelo botão de transferência."
                : t("localAuth.storeMissingContext")}
            </p>
            <p className="text-sm">
              {sharedLocal
                ? "Depois, clique em Verificar loja novamente. Use o endereço e a porta do mesmo servidor local."
                : t("localAuth.storeMissingAction")}
            </p>
            <p className="break-all rounded-lg bg-mist p-3 text-xs">
              {storeLoginPath}
            </p>
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setTenants(await repository.publicTenants());
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("localAuth.checkStoreAgain")}
            </Button>
            {error && (
              <p role="alert" className="text-red-700 dark:text-red-400">
                {error}
              </p>
            )}
          </div>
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
                {employeeLogin && (
                  <>
                    <p className="font-semibold">
                      {store?.name || t("upgrade.storeNotFound")}
                    </p>
                    <Field label={t("localAuth.method")}>
                      <select
                        value={selectedMethod}
                        onChange={(e) => setMethod(e.target.value)}
                      >
                        {(store?.methods || LOGIN_METHODS).map((m) => (
                          <option key={m} value={m}>
                            {t("loginMethods." + m)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </>
                )}
                <Field
                  label={t(employeeLogin ? "localAuth.identifier" : "email")}
                  name="identifier"
                  required
                  type={employeeLogin ? "text" : "email"}
                  autoComplete="username"
                  placeholder={
                    selectedMethod === "phone"
                      ? "+5527999999999"
                      : selectedMethod === "username"
                        ? "gabriel"
                        : "seu@email.com"
                  }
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
            {setup && (
              <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950 p-3 text-sm text-brand">
                {t("localAuth.noDefaultPassword")}
              </p>
            )}
            <Button disabled={busy}>
              {t(setup ? "localAuth.start" : "auth.continue")}
            </Button>

            {!setup && !employeeLogin && (
              <div className="space-y-3 text-sm">
                <a className="block text-brand underline" href="#/register">
                  {t("home.create")}
                </a>
                {setupRequired && (
                  <a
                    className="block text-slate-500 dark:text-slate-300 underline"
                    href="#/admin-setup"
                  >
                    {t("localAuth.firstAdmin")}
                  </a>
                )}
              </div>
            )}
          </form>
        )}
      </Card>
    </main>
  );
}
