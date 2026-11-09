import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { greetingPeriod, sessionDisplayName } from "../domain/greeting";
/** Mantém identidade visível e atualiza a saudação quando muda o horário ou a aba volta ao foco. */
export function SessionGreeting({ user, member, tenantName }) {
  const { t } = useTranslation(),
    [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const update = () => setHour(new Date().getHours()),
      timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  const name = String(tenantName || "").trim() || sessionDisplayName(user, member) || t("header.user");
  return (
    <div className="min-w-0 text-right">
      <p className="break-words text-sm font-semibold">
        {t("header." + greetingPeriod(hour), { name })}
      </p>
      <p className="break-all text-xs text-slate-500 dark:text-slate-300">
        {user?.email || user?.username || member?.email || t("header.signedIn")}
      </p>
    </div>
  );
}
