import { normalizeCpf, validatePerson } from "./peopleDevelopment.js";

export const ORG_LEVELS = Object.freeze(["branch","department","sector","area"]);
export const ORG_LABELS = Object.freeze({branch:"Filial",department:"Departamento",sector:"Setor",area:"Área"});
export const MAX_ORG_PATHS = 1000;
export const IMPORT_BATCH_SIZE = 40;
export const MAX_HR_PROFILES = 5000;
export const MAX_HR_ATTENDANCE = 30000;
const check = (ok,message) => {if(!ok)throw Error(message);};
const clean = value => {
  check(value == null || typeof value === "string","Lotação inválida.");
  const text=String(value??"").trim();
  check(text.length<=120,"Use até 120 caracteres por nível organizacional.");
  return text;
};
export const normalized = value => String(value??"").normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase();
export const organizationPath = value => Object.fromEntries(ORG_LEVELS.map(level=>[level,clean(value?.[level])]));
export const pathKey = value => JSON.stringify(ORG_LEVELS.map(level=>normalized(value?.[level])));
export const pathLabel = (value,levels=ORG_LEVELS) => levels.map(level=>value?.[level]).filter(Boolean).join(" / ") || "Sem lotação";
export const defaultOrganization = () => ({levels:[...ORG_LEVELS],paths:[]});
export function validateOrganization(value) {
  check(value && typeof value === "object" && Array.isArray(value.levels) && Array.isArray(value.paths),"Estrutura organizacional inválida.");
  check(value.levels.every(level=>ORG_LEVELS.includes(level)) && new Set(value.levels).size===value.levels.length,"Níveis organizacionais inválidos.");
  check(value.paths.length<=MAX_ORG_PATHS,"Limite de 1.000 combinações de lotação.");
  const paths=value.paths.map(organizationPath).filter(path=>ORG_LEVELS.some(level=>path[level]));
  check(new Set(paths.map(pathKey)).size===paths.length,"Não repita combinações de lotação.");
  return {levels:ORG_LEVELS.filter(level=>value.levels.includes(level)),paths};
}
export function registerOrganizationPath(config,value) {
  const path=organizationPath(value);
  if(!ORG_LEVELS.some(level=>path[level]))return path;
  const existing=config.paths.find(item=>pathKey(item)===pathKey(path));
  if(existing)return existing;
  check(config.paths.length<MAX_ORG_PATHS,"Limite de 1.000 combinações de lotação.");
  config.paths.push(path);
  return path;
}
export function validateMonth(value) {
  check(typeof value==="string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && Number(value.slice(0,4))>=1900 && Number(value.slice(0,4))<=9998,"Informe a competência no formato AAAA-MM.");
  return value;
}
const monthIndex = month => Number(month.slice(0,4))*12+Number(month.slice(5,7))-1;
export function monthEnd(month) {
  const [year,m]=validateMonth(month).split("-").map(Number);
  return new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);
}
export function monthRange(start,end) {
  validateMonth(start);validateMonth(end);
  const months=monthIndex(end)-monthIndex(start)+1;
  check(months>=1&&months<=12,"Selecione um período de até 12 competências.");
  const first=start+"-01";
  return {start,end,first,last:monthEnd(end),previous:new Date(Date.parse(first+"T12:00:00Z")-86400000).toISOString().slice(0,10),months};
}
export function validateAgendaRange(start,end) {
  const valid=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+"T12:00:00Z"))&&new Date(value+"T12:00:00Z").toISOString().slice(0,10)===value;
  check(valid(start)&&valid(end)&&start<=end,"Selecione datas válidas.");
  check((Date.parse(end)-Date.parse(start))/86400000<=366,"Selecione até 366 dias para a agenda.");
  return {start,end};
}
export const matchesOrganization = (person,filters={}) => ORG_LEVELS.every(level=>!filters[level]||normalized(person[level])===normalized(filters[level]));
export function hoursToMinutes(input) {
  const value=String(input??"").trim();
  if(/^\d{1,3}:[0-5]\d$/.test(value)){
    const [hours,minutes]=value.split(":").map(Number);return hours*60+minutes;
  }
  check(/^\d{1,3}(?:[.,]\d{1,4})?$/.test(value),"Informe horas no formato decimal ou HH:MM.");
  return Math.round(Number(value.replace(",","."))*60);
}
export function validateAttendance(value) {
  check(value && typeof value === "object","Jornada inválida.");
  const month=validateMonth(value.month);
  const {plannedMinutes,absentMinutes}=value;
  check(Number.isSafeInteger(plannedMinutes)&&plannedMinutes>=0&&plannedMinutes<=Number(monthEnd(month).slice(8,10))*1440,"Horas previstas inválidas para a competência.");
  check(Number.isSafeInteger(absentMinutes)&&absentMinutes>=0&&absentMinutes<=plannedMinutes,"Horas ausentes não podem superar as horas previstas.");
  return {month,plannedMinutes,absentMinutes};
}
export const linkedOn = (person,date) => Boolean(person.admissionDate && person.admissionDate<=date && (!person.departureDate || person.departureDate>date));
export const linkedInMonth = (person,month) => Boolean(person.admissionDate && person.admissionDate<=monthEnd(month) && (!person.departureDate || person.departureDate>=month+"-01"));
const ratio = (num,den) => den>0 ? Math.round(num/den*10000)/100 : null;
function summary(people, attendance, range, development=[]) {
  const byId=new Map(people.map(person=>[person.id,person]));
  const opening=people.filter(person=>linkedOn(person,range.previous)).length;
  const closing=people.filter(person=>linkedOn(person,range.last)).length;
  const admissions=people.filter(person=>person.admissionDate>=range.first&&person.admissionDate<=range.last).length;
  const departures=people.filter(person=>person.departureDate&&person.departureDate>=range.first&&person.departureDate<=range.last).length;
  const average=(opening+closing)/2;
  // Cobertura em colaborador-competência: ausência de dados jamais equivale a zero faltas.
  let expected=0;
  let month=range.start;
  for(let i=0;i<range.months;i++){
    for(const person of people)if(linkedInMonth(person,month))expected++;
    const [y,m]=month.split("-").map(Number);
    month=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
  }
  const valid=attendance.filter(row=>byId.has(row.personId)&&row.month>=range.start&&row.month<=range.end&&linkedInMonth(byId.get(row.personId),row.month));
  const plannedMinutes=valid.reduce((sum,row)=>sum+row.plannedMinutes,0);
  const absentMinutes=valid.reduce((sum,row)=>sum+row.absentMinutes,0);
  const developmentRows=development.filter(row=>byId.has(row.personId)&&row.date>=range.first&&row.date<=range.last);
  const count=type=>developmentRows.filter(row=>row.type===type&&row.status==="completed").length;
  const activity={evaluationsCompleted:count("evaluation"),feedbacksCompleted:count("feedback"),trainingsCompleted:count("training"),
    trailsCompleted:count("trail"),goalsCompleted:count("goal"),pdisCompleted:count("pdi"),developmentOpen:developmentRows.filter(row=>["planned","in_progress"].includes(row.status)).length};
  return {opening,closing,admissions,departures,average,...activity,turnover:ratio((admissions+departures)/2,average),
    departureRate:ratio(departures,average),admissionRate:ratio(admissions,average),
    plannedMinutes,absentMinutes,absenteeism:ratio(absentMinutes,plannedMinutes),
    attendanceRecords:valid.length,expectedAttendanceRecords:expected,attendanceCoverage:ratio(valid.length,expected)};
}
export function calculateHrReport(people, attendance, {start,end,groupBy="company",filters={},development=[]}) {
  const range=monthRange(start,end);
  check(groupBy==="company"||ORG_LEVELS.includes(groupBy),"Agrupamento inválido.");
  const selected=people.filter(person=>matchesOrganization(person,filters));
  const selectedIds=new Set(selected.map(person=>person.id));
  const records=attendance.filter(row=>selectedIds.has(row.personId));
  const activity=development.filter(row=>selectedIds.has(row.personId));
  const totals=summary(selected,records,range,activity);
  const trend=[];
  let competence=range.start;
  for(let i=0;i<range.months;i++){
    const single=monthRange(competence,competence);
    trend.push({month:competence,...summary(selected,records.filter(row=>row.month===competence),single,activity)});
    const [y,m]=competence.split("-").map(Number);competence=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
  }
  if(groupBy==="company")return {range,totals,trend,groups:[]};
  const levels=ORG_LEVELS.slice(0,ORG_LEVELS.indexOf(groupBy)+1);
  const groups=new Map();
  for(const person of selected){
    const key=JSON.stringify(levels.map(level=>normalized(person[level])));
    if(!groups.has(key))groups.set(key,{name:pathLabel(person,levels)+(person[groupBy]?"":" · Sem "+ORG_LABELS[groupBy].toLowerCase()),people:[],ids:new Set()});
    groups.get(key).people.push(person);groups.get(key).ids.add(person.id);
  }
  // Uma passagem pelos dados de jornada; evita custo quadrático com muitos departamentos.
  const groupById=new Map();
  for(const [key,group] of groups)for(const personId of group.ids)groupById.set(personId,key);
  const rowsByGroup=new Map();
  for(const row of records){const key=groupById.get(row.personId);if(!rowsByGroup.has(key))rowsByGroup.set(key,[]);rowsByGroup.get(key).push(row);}
  const activityByGroup=new Map();
  for(const row of activity){const key=groupById.get(row.personId);if(!activityByGroup.has(key))activityByGroup.set(key,[]);activityByGroup.get(key).push(row);}
  return {range,totals,trend,groups:[...groups.entries()].map(([key,group])=>({id:key,name:group.name,...summary(group.people,rowsByGroup.get(key)||[],range,activityByGroup.get(key)||[])})).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"))};
}

const PROFILE_FIELDS=["cpf","name","role","admissionDate","employeeCode","email","phone","manager","status","departureDate",...ORG_LEVELS];
const STATUS_ALIASES={active:"active",ativo:"active",ativa:"active",inactive:"inactive",inativo:"inactive",inativa:"inactive",afastado:"inactive",afastada:"inactive",departed:"departed",desligado:"departed",desligada:"departed",demitido:"departed"};
function importDate(value){const text=String(value??"").trim();return /^\d{2}\/\d{2}\/\d{4}$/.test(text)?text.split("/").reverse().join("-"):text;}
export function normalizePayrollRow(value, prior={}) {
  check(value&&typeof value==="object","Linha de cadastro inválida.");
  const row={};
  for(const key of PROFILE_FIELDS){
    const entry=value[key];
    check(entry==null||typeof entry==="string","Campo de importação inválido: "+key);
    if(typeof entry==="string"&&entry.trim())row[key]=entry.trim();
  }
  for(const field of ["cpf","name","role","admissionDate"])check(row[field],"Preencha CPF, nome, cargo e admissão.");
  row.cpf=normalizeCpf(row.cpf);
  row.admissionDate=importDate(row.admissionDate);
  if(row.departureDate){row.departureDate=importDate(row.departureDate);if(!row.status)row.status="departed";}
  if(row.status){row.status=STATUS_ALIASES[normalized(row.status)];check(row.status,"Situação do vínculo inválida.");}
  // Colunas vazias/opcionais não apagam dados existentes; a atualização é explícita.
  return validatePerson({...prior,...row});
}
