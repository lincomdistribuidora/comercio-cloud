/** Regras de ciclo de vida de empresas pertencentes à mesma conta. */
export function assertEstablishmentArchiveAllowed({
  confirmName,
  targetName,
  reactivate,
  activeOwnedCount,
  activeChildCount,
  parentArchived = false,
}) {
  if (confirmName !== targetName)
    throw new Error("Confirme o nome exato da empresa.");
  if (typeof reactivate !== "boolean")
    throw new Error("Ação de arquivamento inválida.");
  if (!reactivate && activeOwnedCount <= 1)
    throw new Error("Mantenha ao menos uma empresa ativa nesta conta.");
  if (!reactivate && activeChildCount > 0)
    throw new Error("Arquive as filiais primeiro.");
  if (reactivate && parentArchived)
    throw new Error("Reative a empresa matriz antes de reativar esta filial.");
}
