export const ISO_9001_EDITION = "ISO 9001:2015";
export const QUALITY_SECTIONS = Object.freeze([
  { id:"organization", title:"Contexto da organização", fields:["businessContext","interestedParties","scope","qualitySystemProcesses"] },
  { id:"leadership", title:"Liderança", fields:["qualityPolicy","rolesResponsibilities","customerFocus"] },
  { id:"planning", title:"Planejamento", fields:["risksOpportunities","qualityObjectives","changePlanning"] },
  { id:"support", title:"Apoio", fields:["resources","competence","awareness","communication","documentedInformation"] },
  { id:"operation", title:"Operação", fields:["operationalPlanning","customerRequirements","designDevelopment","externalProviders","serviceProvision","release","nonconformityControl"] },
  { id:"performance", title:"Avaliação de desempenho", fields:["monitoringMeasurement","customerSatisfaction","internalAudit","managementReview"] },
  { id:"improvement", title:"Melhoria", fields:["nonconformityCorrectiveAction","continualImprovement"] },
]);
export function validateQualityProfile(input = {}) {
  const cleanText = value => typeof value === "string" ? value.trim().slice(0, 12000) : "";
  const profile = {
    standard: ISO_9001_EDITION,
    organization: cleanText(input.organization),
    scope: cleanText(input.scope),
    qualityPolicy: cleanText(input.qualityPolicy),
    vision: cleanText(input.vision),
    mission: cleanText(input.mission),
    values: Array.isArray(input.values) ? input.values.filter(v => typeof v === "string").slice(0, 30).map(v => v.trim().slice(0,120)).filter(Boolean) : [],
    processes: Array.isArray(input.processes) ? input.processes.slice(0, 200).map((p, i) => ({
      id: typeof p.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(p.id) ? p.id : `process-${i+1}`,
      name: cleanText(p.name).slice(0,160),
      owner: cleanText(p.owner).slice(0,160),
      inputs: cleanText(p.inputs),
      activities: cleanText(p.activities),
      outputs: cleanText(p.outputs),
      indicators: cleanText(p.indicators),
      risks: cleanText(p.risks),
      records: cleanText(p.records),
      status: ["draft","active","review"].includes(p.status) ? p.status : "draft",
    })) : [],
    customFields: Array.isArray(input.customFields) ? input.customFields.slice(0,100).map((f,i)=>({
      id: typeof f.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(f.id) ? f.id : `field-${i+1}`,
      label: cleanText(f.label).slice(0,160),
      type: ["text","long_text","date","number","select","checkbox"].includes(f.type) ? f.type : "text",
      required: f.required === true,
      options: Array.isArray(f.options) ? f.options.filter(x=>typeof x==="string").slice(0,30).map(x=>x.slice(0,120)) : [],
      value: cleanText(f.value),
    })) : [],
    updatedAt: new Date().toISOString(),
  };
  return profile;
}
