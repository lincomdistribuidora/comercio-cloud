// Campos públicos e critérios profissionais são validados na mesma camada usada pelo frontend.
export const RECRUITMENT_MODULE = "recruitment";
export const RECRUITMENT_PERMISSION = "recruitment.manage";
export const MAX_RECRUITMENT_JOBS = 50;
export const MAX_RESUME_BYTES = 2 * 1024 * 1024;
export const RESUME_CHUNK_BYTES = 700 * 1024;
export const APPLICATION_STATUSES = Object.freeze(["new", "review", "interview", "accepted", "declined"]);
export const JOB_STATUSES = Object.freeze(["draft", "open", "closed"]);
export const JOB_FIELDS = Object.freeze({
  title: 120, department: 100, location: 120, employment: 80, modality: 80,
  salary: 120, benefits: 1000, careerPlan: 1000, schedule: 300,
  duties: 1800, experience: 1200, education: 600, description: 1800,
  instructions: 1500,
});
export const validRecruitmentId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
const object = value => value && typeof value === "object" && !Array.isArray(value);
const check = (condition, message) => { if (!condition) throw Error(message); };
function text(value, max, label, required = false) {
  check(value === undefined || value === null || typeof value === "string", "Confira " + label + ".");
  const clean = String(value ?? "").trim();
  check(clean.length <= max && (!required || clean.length > 0), "Confira " + label + " (até " + max + " caracteres).");
  return clean;
}
function email(value, required = false) {
  const clean = text(value, 254, "o e-mail", required);
  check(!clean || /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(clean), "Informe um e-mail válido.");
  return clean;
}
function enumValue(value, values, fallback, label) {
  const next = value ?? fallback;
  check(values.includes(next), "Confira " + label + ".");
  return next;
}
export const defaultRecruitmentSettings = () => ({
  enabled: false, mode: "jobs", email: "", instructions: "", introduction: "",
  privacyNotice: "", carousel: false, news: false, notice: false,
});
export const defaultRecruitmentJob = () => ({
  ...Object.fromEntries(Object.keys(JOB_FIELDS).map(key => [key, ""])),
  status: "draft", deadline: "", applicationMode: "form", email: "",
  requirePhone: false, requireExperience: false, resume: "required",
  requirements: [], highlight: false, news: false, notice: false,
});
export function validateRecruitmentSettings(value = {}) {
  check(object(value), "Configuração inválida.");
  const mode = enumValue(value.mode, ["jobs","email"], "jobs", "o modo de divulgação");
  const enabled = value.enabled === true;
  return {
    enabled, mode, email: email(value.email, enabled && mode === "email"),
    instructions: text(value.instructions, 1800, "as orientações"),
    introduction: text(value.introduction, 1500, "a apresentação"),
    privacyNotice: text(value.privacyNotice, 1500, "o aviso de privacidade"),
    carousel: value.carousel === true, news: value.news === true, notice: value.notice === true,
  };
}
export function validateRecruitmentJob(value, settings = defaultRecruitmentSettings()) {
  check(object(value), "Vaga inválida.");
  const status = enumValue(value.status, JOB_STATUSES, "draft", "a situação da vaga");
  const applicationMode = enumValue(value.applicationMode, ["email","form","both"], "form", "a candidatura");
  const contact = email(value.email);
  check(status !== "open" || applicationMode === "form" || Boolean(contact || settings.email), "Informe o e-mail de candidatura.");
  const deadline = text(value.deadline, 10, "a data de encerramento");
  if (deadline) {
    const date = new Date(deadline + "T12:00:00Z");
    check(/^\d{4}-\d{2}-\d{2}$/.test(deadline) && Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === deadline, "Data de encerramento inválida.");
  }
  const requirements = Array.isArray(value.requirements) ? value.requirements : [];
  check(requirements.length <= 10, "Cadastre até 10 requisitos profissionais.");
  const cleanRequirements = requirements.map(item => text(item, 180, "o requisito profissional", true));
  check(new Set(cleanRequirements).size === cleanRequirements.length, "Não repita requisitos.");
  return {
    ...Object.fromEntries(Object.entries(JOB_FIELDS).map(([key, max]) => [key, text(value[key], max, key === "title" ? "o título" : "os dados da vaga", key === "title")])),
    status, deadline, applicationMode, email: contact, requirePhone: value.requirePhone === true,
    requireExperience: value.requireExperience === true,
    resume: enumValue(value.resume, ["hidden","optional","required"], "required", "a exigência de currículo"),
    requirements: cleanRequirements, highlight: value.highlight === true, news: value.news === true, notice: value.notice === true,
  };
}
export function recruitmentDate(now = Date.now()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone:"America/Sao_Paulo", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(new Date(now)).map(part => [part.type, part.value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}
export const jobIsOpen = (job, now = Date.now()) => job?.status === "open" && (!job.deadline || job.deadline >= recruitmentDate(now));
export const recruitmentEnabled = tenant => Array.isArray(tenant?.enabledModules)
  ? tenant.enabledModules.includes(RECRUITMENT_MODULE)
  : tenant?.sectors?.includes("human_resources") === true;
export function canManageRecruitment(tenant, member) {
  return !!tenant && tenant.archived !== true && recruitmentEnabled(tenant) && member?.active === true &&
    member.role !== "seller" && (member.role === "owner" || member.permissions?.includes(RECRUITMENT_PERMISSION));
}
export const publicRecruitmentEnabled = tenant => recruitmentEnabled(tenant) &&
  (Array.isArray(tenant.enabledModules) ? tenant.enabledModules.includes("website") : true) &&
  tenant.publicSite?.enabled === true && !tenant.archived;
export function publicRecruitmentProjection(record, now = Date.now()) {
  const cfg = record?.settings;
  if (!cfg?.enabled) return null;
  const settings = validateRecruitmentSettings(cfg);
  const jobs = settings.mode === "jobs" ? (record.jobs || []).filter(job => jobIsOpen(job, now)).map(job => {
    const safe = validateRecruitmentJob(job, settings);
    return { id: job.id, ...safe, email: safe.applicationMode === "form" ? "" : safe.email || settings.email,
      highlight: settings.carousel && safe.highlight, news: settings.news && safe.news, notice: settings.notice && safe.notice };
  }) : [];
  return { mode: settings.mode, introduction: settings.introduction, instructions: settings.instructions,
    email: settings.mode === "email" ? settings.email : "", privacyNotice: settings.privacyNotice,
    jobs };
}
export function validateRecruitmentApplication(value, job, settings, hasPdf = false) {
  check(object(value) && jobIsOpen(job), "Esta vaga não recebe mais candidaturas.");
  check(settings?.enabled === true && settings.mode === "jobs" && ["form","both"].includes(job.applicationMode), "Candidatura pelo formulário indisponível.");
  check(value.privacyNotice === (settings.privacyNotice || ""), "O aviso de privacidade foi atualizado. Leia novamente antes de enviar.");
  check(value.consent === true, "Confirme a autorização para encaminhar seus dados à empresa.");
  check(!value.website, "Não foi possível validar a candidatura.");
  const requirements = job.requirements || [];
  // As respostas referenciam a versão exata dos critérios exibidos. Uma vaga
  // editada durante o preenchimento exige que o candidato releia os requisitos.
  check(Array.isArray(value.confirmedRequirements) && value.confirmedRequirements.length === requirements.length &&
    requirements.every((item, index) => value.confirmedRequirements[index] === item), "Confirme todos os requisitos profissionais atualizados da vaga.");
  const resumeText = job.resume === "hidden" ? "" : text(value.resumeText, 12000, "o currículo em texto");
  check(job.resume !== "hidden" || !hasPdf, "Esta vaga não solicita currículo em anexo.");
  check(job.resume !== "required" || hasPdf || resumeText.length > 0, "Envie um currículo em PDF ou em texto.");
  return {
    name: text(value.name, 120, "o nome", true), email: email(value.email, true).toLowerCase(),
    phone: text(value.phone, 40, "o telefone", job.requirePhone),
    experience: text(value.experience, 2500, "a experiência", job.requireExperience),
    resumeText, confirmedRequirements: [...requirements],
    consent: true, privacyNotice: settings.privacyNotice || "",
  };
}
export function filterPublicJobs(jobs, { query = "", location = "", employment = "", modality = "" } = {}) {
  const normalize = value => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (jobs || []).filter(job => {
    const haystack = normalize([job.title, job.department, job.location, job.employment, job.modality, job.description, job.experience, job.duties, job.education, job.salary, job.benefits, job.careerPlan, job.schedule, ...(job.requirements || [])].join(" "));
    return terms.every(term => haystack.includes(term)) && (!location || job.location === location) &&
      (!employment || job.employment === employment) && (!modality || job.modality === modality);
  });
}
