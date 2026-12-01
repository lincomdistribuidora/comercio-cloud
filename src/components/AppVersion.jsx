import packageInfo from "../../package.json";

/** Versão atual do aplicativo; o link abre o histórico público de atualizações. */
export function AppVersion() {
  return <a href="/#/atualizacoes" className="underline decoration-slate-500/50 underline-offset-2 transition hover:text-cyan-600 dark:hover:text-cyan-300" title="Abrir atualizações da Órbita">Versão {packageInfo.version} · latest</a>;
}
