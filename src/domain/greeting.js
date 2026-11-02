/** Saudação pelo horário local do navegador: manhã 05–11h, tarde 12–17h, noite 18–04h. */
export function greetingPeriod(hour) {
  return hour >= 5 && hour < 12
    ? "morning"
    : hour >= 12 && hour < 18
      ? "afternoon"
      : "evening";
}
/** Nome da sessão autenticada, com alternativas explícitas se o perfil ainda não tem nome. */
export function sessionDisplayName(user, member) {
  const name = String(
    user?.name || user?.displayName || member?.name || "",
  ).trim();
  return name
    ? name.split(/\s+/)[0]
    : user?.email || user?.username || member?.email || "";
}
