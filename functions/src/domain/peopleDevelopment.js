import { canManageRecruitment, recruitmentDate } from "./recruitment.js";

export const PEOPLE_DEVELOPMENT_PERMISSION = "people_development.manage";
export const PEOPLE_STATUSES = Object.freeze(["active", "inactive", "departed"]);
export const DEVELOPMENT_TYPES = Object.freeze(["evaluation", "feedback", "pdi", "training", "onboarding", "meeting"]);
export const DEVELOPMENT_STATUSES = Object.freeze(["planned", "in_progress", "completed", "canceled"]);

const check = (ok, message) => { if (!ok) throw Error(message); };
const object = value => value && typeof value === "object" && !Array.isArray(value);
function field(value, max, label, required = false) {
  check(value == null || typeof value === "string", "Confira " + label + ".");
  const clean = String(value ?? "").trim();
  check(clean.length <= max && (!required || clean.length > 0), "Confira " + label + " (até " + max + " caracteres).");
  return clean;
}
function date(value, label, required = false) {
  const clean = field(value, 10, label, required);
  if (!clean) return "";
  const parsed = new Date(clean + "T12:00:00Z");
  check(/^\d{4}-\d{2}-\d{2}$/.test(clean) && Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0,10) === clean, "Informe uma data válida para " + label + ".");
  return clean;
}
function choice(value, values, label) {
  check(values.includes(value), "Confira " + label + ".");
  return value;
}
export function normalizeCpf(value) {
  check(typeof value === "string" && /^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(value.trim()),
    "Informe um CPF válido (11 dígitos).");
  const cpf = value.trim().replace(/\D/g, "");
  check(!/^(\d)\1{10}$/.test(cpf), "Informe um CPF válido.");
  for (const length of [9,10]) {
    const sum = [...cpf.slice(0,length)].reduce((acc,digit,i)=>acc + Number(digit)*(length+1-i),0);
    const digit = (sum*10)%11%10;
    check(digit === Number(cpf[length]), "Informe um CPF válido.");
  }
  return cpf;
}
export const formatCpf = cpf => String(cpf || "").replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
export const maskCpf = cpf => "***.***.***-" + String(cpf || "").slice(-2);

export function canManagePeopleDevelopment(tenant, member) {
  return canManageRecruitment(tenant, member) &&
    (member.role === "owner" || member.permissions?.includes(PEOPLE_DEVELOPMENT_PERMISSION) === true);
}
export const defaultPerson = () => ({
  cpf:"", name:"", email:"", phone:"", employeeCode:"", role:"", department:"",
  manager:"", admissionDate:"", status:"active", departureDate:"",
});
export function validatePerson(value) {
  check(object(value), "Ficha inválida.");
  const cpf = normalizeCpf(value.cpf);
  const status = choice(value.status ?? "active", PEOPLE_STATUSES, "a situação do vínculo");
  const admissionDate = date(value.admissionDate, "a data de admissão", true);
  const departureDate = status === "departed" ? date(value.departureDate, "a data de desligamento", true) : "";
  check(!departureDate || departureDate >= admissionDate, "O desligamento não pode ser anterior à admissão.");
  const email = field(value.email,254,"o e-mail");
  check(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Informe um e-mail válido.");
  return {
    cpf, name:field(value.name,120,"o nome",true), email, phone:field(value.phone,40,"o telefone"),
    employeeCode:field(value.employeeCode,60,"a matrícula"), role:field(value.role,120,"o cargo",true),
    department:field(value.department,120,"o departamento"), manager:field(value.manager,120,"o gestor"),
    admissionDate, status, departureDate,
  };
}
export const defaultDevelopmentEvent = () => ({
  type:"evaluation", title:"", date:recruitmentDate(), status:"planned", completedOn:"",
  responsible:"", tool:"", objective:"", result:"", nextSteps:"", followUpDate:"",
});
export function validateDevelopmentEvent(value) {
  check(object(value), "Registro de desenvolvimento inválido.");
  const type = choice(value.type, DEVELOPMENT_TYPES, "o tipo de registro");
  const status = choice(value.status, DEVELOPMENT_STATUSES, "a situação do registro");
  const scheduledDate = date(value.date,"a data do registro",true);
  const completedOn = status === "completed" ? date(value.completedOn,"a data de conclusão",true) : "";
  const followUpDate = date(value.followUpDate,"a próxima avaliação ou revisão");
  // A execução pode ocorrer antes do previsto, mas a revisão não deve preceder a execução.
  check(!followUpDate || followUpDate >= (completedOn || scheduledDate), "A revisão não pode anteceder o registro.");
  return {
    type, status, date:scheduledDate, completedOn, followUpDate,
    title:field(value.title,160,"o título",true),
    responsible:field(value.responsible,120,"o responsável",true),
    tool:field(value.tool,200,"a ferramenta ou metodologia",type === "evaluation"),
    objective:field(value.objective,2500,"o objetivo"),
    result:field(value.result,4000,"o resultado ou feedback",status === "completed"),
    nextSteps:field(value.nextSteps,2500,"os próximos passos"),
  };
}
export const isDevelopmentOverdue = (event, today = recruitmentDate()) =>
  ["planned","in_progress"].includes(event.status) && event.date < today;
