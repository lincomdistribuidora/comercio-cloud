import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import packageInfo from "../../package.json";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";

const CACHE_MS = 5 * 60 * 1000;
let latestMergedAt = "";
let cacheExpiresAt = 0;
let latestMergedAtRequest = null;

async function loadLatestMergedAt() {
  if (!isFirebase) return "";
  if (cacheExpiresAt > Date.now()) return latestMergedAt;
  if (latestMergedAtRequest) return latestMergedAtRequest;

  latestMergedAtRequest = httpsCallable(firebase.functions, "updatesHistory")({ page: 1, kind: "pullRequests" })
    .then(response => {
      const pullRequests = Array.isArray(response.data?.pullRequests) ? response.data.pullRequests : [];
      latestMergedAt = pullRequests
        .map(item => item.mergedAt)
        .filter(value => value && Number.isFinite(new Date(value).getTime()))
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || "";
      cacheExpiresAt = Date.now() + CACHE_MS;
      return latestMergedAt;
    })
    .catch(() => "")
    .finally(() => {
      latestMergedAtRequest = null;
    });

  return latestMergedAtRequest;
}

/** Versão atual e horário da PR mais recente integrada à main. */
export function AppVersion({ compact = false, short = false }) {
  const {t,i18n} = useTranslation();
  const [mergedAt, setMergedAt] = useState(latestMergedAt);

  useEffect(() => {
    let active = true;
    void loadLatestMergedAt().then(value => {
      if (active) setMergedAt(value);
    });
    return () => { active = false; };
  }, []);

  const updatedAt = mergedAt
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language || "pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(mergedAt))
    : "";
  const detail = updatedAt ? t("sidebar.merged", {date:updatedAt}) : t("sidebar.updates");
  const label = compact ? packageInfo.version : t("sidebar.version") + " " + packageInfo.version + (!short && updatedAt ? " · " + detail : "");

  return <a href="/#/atualizacoes" className="underline decoration-slate-500/50 underline-offset-2 transition hover:text-cyan-600 dark:hover:text-cyan-300" title={detail} aria-label={t("sidebar.version") + " " + packageInfo.version + " · " + detail}>{label}</a>;
}
