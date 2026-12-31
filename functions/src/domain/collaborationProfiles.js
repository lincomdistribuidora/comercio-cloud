// Cadastros antigos sem perfis eram comerciais. Um vínculo DEV já existente
// continua disponível, sem alterar o estado de aprovação ou as permissões GitHub.
export function collaborationProfiles(saved, developer = {}) {
  return {
    commercial: saved?.commercial === true || saved == null,
    developer: saved?.developer === true || Boolean(developer.githubUsername) ||
      ["pending", "active", "rejected", "inactive"].includes(developer.status),
  };
}
export function activateCollaborationProfile(saved, role, developer) {
  if (!["commercial", "developer"].includes(role)) throw new Error("Perfil de colaboração inválido.");
  return { ...collaborationProfiles(saved, developer), [role]: true };
}
