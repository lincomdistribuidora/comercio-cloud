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
export function AppVersion() {
  const [mergedAt, setMergedAt] = useState(latestMergedAt);

  useEffect(() => {
    let active = true;
    void loadLatestMergedAt().then(value => {
      if (active) setMergedAt(value);
    });
    return () => { active = false; };
  }, []);

  const time = mergedAt
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(new Date(mergedAt))
    : "";
  const label = packageInfo.version + " (latest)" + (time ? " - Atualizado em " + time : "");

  return <a href="/#/atualizacoes" className="underline decoration-slate-500/50 underline-offset-2 transition hover:text-cyan-600 dark:hover:text-cyan-300" title={time ? "Última PR integrada à main às " + time + ", horário de Brasília. Abrir histórico de atualizações." : "Abrir atualizações da Órbita"}>{label}</a>;
}
