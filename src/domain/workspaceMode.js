// Uma claim administrativa não equivale a uma associação de proprietário.
export function effectiveTenantForMode(user, memberships, selectedId, simulationUid) {
  if (!user?.platformAdmin) return selectedId || "";
  return simulationUid === user.uid && memberships.some(row=>row.id === selectedId && row.member?.role === "owner") ? selectedId : "";
}
