export function getPropertySubmissionIssue(values = {}) {
  if (!String(values.title || "").trim() || !String(values.city || "").trim()) {
    return {
      step: 0,
      message: "Informe o título/identificação do imóvel e a cidade na etapa 1 para finalizar a captação.",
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
