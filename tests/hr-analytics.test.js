import test from "node:test";
import assert from "node:assert/strict";
import { calculateHrReport, defaultOrganization, registerOrganizationPath, validateOrganization, normalizePayrollRow,
  monthRange, validateAttendance, hoursToMinutes } from "../src/domain/hrAnalytics.js";
import { defaultDevelopmentEvent, validateDevelopmentEvent } from "../src/domain/peopleDevelopment.js";
import { previewHrCsv, reportCsv } from "../src/domain/hrCsv.js";

const person={cpf:"52998224725",name:"Colaborador fictício",role:"Analista",admissionDate:"2026-01-01",branch:"Matriz",department:"RH"};
test("estrutura configurável normaliza combinações e mantém homônimos em filiais distintas",()=>{
  const org=defaultOrganization();
  registerOrganizationPath(org,person);
  registerOrganizationPath(org,{...person,branch:"MATRIZ",department:"rh"});
  registerOrganizationPath(org,{...person,branch:"Filial B"});
  assert.equal(org.paths.length,2);
  assert.equal(validateOrganization({...org,levels:["branch","department"]}).levels.length,2);
  assert.throws(()=>validateOrganization({...org,paths:[org.paths[0],org.paths[0]]}),/repita/);
});
test("CSV de folha reconhece datas brasileiras, CPF formatado, dados vazios sem sobrescrita e erros de linha",()=>{
  const result=previewHrCsv('CPF;Nome;Cargo;Admissao;Filial;Departamento\n529.982.247-25;"Pessoa; Teste";Analista;01/01/2026;Matriz;RH\n52998224725;Duplicado;Analista;01/01/2026;Matriz;RH\n123;Invalido;Analista;01/01/2026;;','people');
  assert.equal(result.valid.length,1);
  assert.equal(result.errors.length,2);
  assert.equal(result.valid[0].preview.name,"Pessoa; Teste");
  assert.equal(result.valid[0].preview.admissionDate,"2026-01-01");
  assert.equal(normalizePayrollRow({...person,branch:"",department:""},{branch:"Matriz",department:"RH"}).branch,"Matriz");
  assert.throws(()=>previewHrCsv("CPF;Nome\n123;Teste","people"),/Cabeçalho/);
});
test("importação de jornada valida HH:MM, decimal, competência e limites",()=>{
  assert.equal(hoursToMinutes("8:30"),510);
  assert.equal(hoursToMinutes("7,5"),450);
  const result=previewHrCsv("CPF;Competencia;Horas previstas;Horas ausentes\n52998224725;12/2026;220;8:30\n529.982.247-25;2026-12;220;2\n12345678909;2026-12;100;120","attendance");
  assert.equal(result.valid.length,1);assert.equal(result.errors.length,2);
  assert.equal(result.valid[0].month,"2026-12");assert.equal(result.valid[0].absentMinutes,510);
  assert.throws(()=>validateAttendance({month:"2026-02",plannedMinutes:42000,absentMinutes:0}),/previstas/);
  assert.throws(()=>monthRange("2025-01","2026-01"),/12/);
});
test("indicadores usam quadro anterior e final, jornada informada, cobertura e lotação",()=>{
  const people=[{...person,id:"p1",admissionDate:"2025-01-01"}, {...person,id:"p2",admissionDate:"2026-12-10"}, {...person,id:"p3",branch:"Filial B",admissionDate:"2025-01-01",departureDate:"2026-12-15"}];
  const attendance=[{personId:"p1",month:"2026-12",plannedMinutes:6000,absentMinutes:600},{personId:"p2",month:"2026-12",plannedMinutes:6000,absentMinutes:0}];
  const development=[{personId:"p1",type:"evaluation",status:"completed",date:"2026-12-11"},{personId:"p3",type:"feedback",status:"planned",date:"2026-12-19"}];
  const report=calculateHrReport(people,attendance,{start:"2026-12",end:"2026-12",groupBy:"department",development});
  assert.equal(report.totals.opening,2);assert.equal(report.totals.closing,2);
  assert.equal(report.totals.admissions,1);assert.equal(report.totals.departures,1);assert.equal(report.totals.turnover,50);
  assert.equal(report.totals.absenteeism,5);assert.equal(report.totals.attendanceCoverage,66.67);
  assert.equal(report.totals.evaluationsCompleted,1);assert.equal(report.totals.developmentOpen,1);
  assert.equal(report.groups.length,2);assert.equal(report.trend.length,1);
  assert.equal(report.groups.find(group=>group.name.includes("Filial B")).absenteeism,null);
  const filtered=calculateHrReport(people,attendance,{start:"2026-12",end:"2026-12",filters:{branch:"Matriz"}});
  assert.equal(filtered.totals.closing,2);assert.equal(filtered.totals.departures,0);
  assert.equal(filtered.totals.attendanceCoverage,100);
  assert.match(reportCsv(report),/Turnover/);assert.doesNotMatch(reportCsv(report),/52998224725/);
  assert.equal(calculateHrReport([],[],{start:"2026-12",end:"2026-12"}).totals.turnover,null);
});
test("trilhas exigem etapas concluídas e metas têm progresso verificável",()=>{
  const base={...defaultDevelopmentEvent(),title:"Desenvolvimento",responsible:"RH",date:"2026-12-27"};
  const trail=validateDevelopmentEvent({...base,type:"trail",steps:[{title:"Curso",done:true},{title:"Prática",done:false}]});
  assert.equal(trail.steps.length,2);
  assert.throws(()=>validateDevelopmentEvent({...trail,status:"completed",completedOn:"2026-12-28",result:"Resultado"}),/etapas/);
  assert.throws(()=>validateDevelopmentEvent({...base,type:"goal",target:"3 módulos",progress:101}),/progresso/);
  assert.equal(validateDevelopmentEvent({...base,type:"goal",target:"3 módulos",progress:50}).progress,50);
});
