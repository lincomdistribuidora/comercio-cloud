import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
/** Alterna identidades apenas no modo demonstrativo. Não autentica contas Firebase. */
export function DemoSessionSwitch({ user, onError, busy }) {
  const { t } = useTranslation();
  const [accounts, setAccounts] = useState([]),
    [switching, setSwitching] = useState(false);
  useEffect(() => {
    repository
      .demoAccounts()
      .then(setAccounts)
      .catch((e) => onError(e.message));
  }, [user.uid, onError]);
  async function change(e) {
    setSwitching(true);
    try {
      await repository.switchDemoUser(e.target.value);
    } catch (error) {
      onError(error.message);
    } finally {
      setSwitching(false);
    }
  }
  return (
    <label className="mb-3 block rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-3 text-xs text-amber-800 dark:text-amber-200">
      <span className="mb-2 block font-semibold">{t("demoSession.label")}</span>
      <select
        value={user.uid}
        onChange={change}
        disabled={busy || switching}
        aria-label={t("demoSession.label")}
      >
        {accounts.map((a) => (
          <option key={a.uid} value={a.uid}>
            {a.name} · {a.email}
          </option>
        ))}
      </select>
      <span className="mt-2 block">{t("demoSession.hint")}</span>
    </label>
  );
}
