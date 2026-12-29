import { sanitizeSyncDiagnostics, diagnosticCode } from "./supportDiagnostics.js";
export const ASSIST_PAGES = ["products","sales","stock","backup","finance","settings","transport","other"];
export const SIMULATION_PAGES = ["products","sales","stock","transport"];
export const SIMULATION_GRANT_VERSION = 2;
export const ASSIST_SCOPES = ["diagnostics","snapshot","guided","simulation"];
export const ACTIVE_TICKET = ["open","in_progress","waiting_user"];
const validSelection = (raw, allowed) => Array.isArray(raw) && raw.length > 0 &&
  raw.every(value => allowed.includes(value)) ? [...new Set(raw)] : null;
export function activeAssistance(session, now = Date.now()) {
  return session?.status === "active" && Number.isFinite(session.expiresAt) && session.expiresAt > now;
}
export function assistanceGrant(data, uid, now = Date.now()) {
  const scopes = validSelection(data.scopes, ASSIST_SCOPES), pages = validSelection(data.pages, ASSIST_PAGES);
  if (!scopes || !pages || ![15,30,60].includes(data.minutes) || data.consent !== true)
    throw Error("Selecione as permissões, telas e duração e confirme a autorização.");
  if (scopes.includes("simulation") && !pages.some(page => SIMULATION_PAGES.includes(page)))
    throw Error("A simulação exige autorização para Produtos, Vendas, Estoque ou Transporte.");
  return { status:"active", scopes, pages, grantedBy:uid, grantedAt:now, expiresAt:now + data.minutes * 60000, ...(scopes.includes("simulation")?{simulationVersion:SIMULATION_GRANT_VERSION}:{}) };
}
export function assistanceAllows(session, scope, page, now = Date.now()) {
  return activeAssistance(session, now) && session.scopes.includes(scope) && session.pages.includes(page);
}
// Autorizações antigas descreviam somente Produtos/Vendas. A ampliação exige
// novo consentimento; marcar Transporte anteriormente para outro escopo não basta.
export function simulationAllowed(session,page,now=Date.now()) {
  return SIMULATION_PAGES.includes(page) && assistanceAllows(session,"simulation",page,now) &&
    (["products","sales"].includes(page)||session.simulationVersion===SIMULATION_GRANT_VERSION);
}
export function safeSnapshot(raw) {
  if (typeof raw !== "string" || raw.length > 240000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(raw) ||
      !raw.startsWith("data:image/jpeg;base64,/9j/"))
    throw Error("Captura inválida ou muito grande.");
  return raw;
}
export function assistanceDiagnostic(raw) { return sanitizeSyncDiagnostics(raw); }
export function assistanceResult(raw) {
  return { code:diagnosticCode(raw?.code), count:Number.isSafeInteger(raw?.count) && raw.count >= 0 && raw.count <= 1000000 ? raw.count : null };
}
