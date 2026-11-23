export function getPropertySubmissionIssue(values = {}) {
  if (!String(values.title || "").trim() || !String(values.city || "").trim()) {
    return {
      step: 0,
      message: "Informe o título/identificação do imóvel e a cidade na etapa 1 para finalizar a captação.",
    };
  }

  if (values.condominiumStatus === "known" && !(Number(values.condominium) > 0)) {
    return {
      step: 1,
      message: "Informe o valor mensal do condomínio ou marque que precisa confirmar esse valor.",
    };
  }

  if (values.condominiumStatus === "pending" && !String(values.condominiumNotes || "").trim()) {
    return {
      step: 1,
      message: "Registre uma observação explicando o que precisa ser confirmado sobre o condomínio, ou salve como rascunho para completar depois.",
    };
  }

  if (values.published === "on" && !["authorized", "published"].includes(values.acquisitionStage)) {
    return {
      step: 1,
      message: "Para publicar no site, altere a etapa da captação para “Autorizado para divulgação” ou “Captado e publicado”.",
    };
  }

  return null;
}
