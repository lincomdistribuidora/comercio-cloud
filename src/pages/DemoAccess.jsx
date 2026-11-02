import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Button, Card, Field } from "../components/ui";
/** Entrada explícita por persona de teste, sem armazenar ou simular senhas. */
export default function DemoAccess() {
  const { t } = useTranslation();
  const [accounts, setAccounts] = useState([]),
    [uid, setUid] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    repository
      .demoAccounts()
      .then((a) => {
        setAccounts(a);
        setUid(a[0]?.uid || "");
      })
      .catch((e) => setError(e.message));
  }, []);
  return (
    <main className="mx-auto max-w-lg px-6 py-20">
      <h1 className="mb-8 text-3xl font-bold text-brand">◉ {t("brand")}</h1>
      <Card title={t("demoSession.loginTitle")}>
        <p className="mb-5 text-sm text-slate-500 dark:text-slate-300">
          {t("demoNotice")}
        </p>
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await repository.switchDemoUser(uid);
            } catch (error) {
              setError(error.message);
            }
          }}
        >
          <Field label={t("demoSession.label")}>
            <select value={uid} onChange={(e) => setUid(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.name} · {a.email}
                </option>
              ))}
            </select>
          </Field>
          {error && (
            <p role="alert" className="text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <Button disabled={!uid}>{t("auth.continue")}</Button>
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {t("demoSession.loginHint")}
          </p>
        </form>
      </Card>
    </main>
  );
}
