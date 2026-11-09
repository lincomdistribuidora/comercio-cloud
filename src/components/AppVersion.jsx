import packageInfo from "../../package.json";

/** Versão pública única, sincronizada com o package.json do release. */
export function AppVersion() {
  return <span>Versão {packageInfo.version}</span>;
}
