import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCpf, formatCpf, maskCpf, validatePerson, defaultPerson, defaultDevelopmentEvent,
  validateDevelopmentEvent, canManagePeopleDevelopment, isDevelopmentOverdue } from "../src/domain/peopleDevelopment.js";

// Dados de teste da validação matemática, sem associação com pessoa real.
const cpf = "52998224725";
const profile = {...defaultPerson(),cpf,name:"Colaborador de teste",role:"Analista",admissionDate:"2026-12-27"};

test("CPF normalizado e dígitos verificadores, sem duplicação por formatação",()=>{
  assert.equal(normalizeCpf(cpf),cpf);
  assert.equal(normalizeCpf(formatCpf(cpf)),cpf);
  assert.equal(maskCpf(cpf),"***.***.***-25");
  for(const invalid of ["11111111111","52998224724","529abc98224725",12345678909,"123"])assert.throws(()=>normalizeCpf(invalid),/CPF/);
});
test("valida ficha, datas de vínculo e remove campos inesperados",()=>{
  assert.equal(validatePerson({...profile,cpf:formatCpf(cpf)}).cpf,cpf);
  assert.equal(validatePerson({...profile,secret:"private"}).secret,undefined);
  assert.throws(()=>validatePerson({...profile,admissionDate:"2026-02-31"}),/data/);
  assert.throws(()=>validatePerson({...profile,status:"departed",departureDate:"2026-12-26"}),/anterior/);
  assert.equal(validatePerson({...profile,status:"departed",departureDate:"2026-12-28"}).departureDate,"2026-12-28");
});
test("avaliações exigem ferramenta, conclusão exige data e resultado, PDI guarda revisão",()=>{
  const event={...defaultDevelopmentEvent(),date:"2026-12-27",title:"Avaliação 45 dias",responsible:"RH"};
  assert.throws(()=>validateDevelopmentEvent(event),/ferramenta/);
  const evaluation=validateDevelopmentEvent({...event,tool:"Entrevista por competências",followUpDate:"2027-01-27"});
  assert.equal(evaluation.tool,"Entrevista por competências");
  assert.equal(evaluation.followUpDate,"2027-01-27");
  assert.throws(()=>validateDevelopmentEvent({...evaluation,status:"completed"}),/conclusão/);
  assert.throws(()=>validateDevelopmentEvent({...evaluation,status:"completed",completedOn:"2026-12-28"}),/resultado/);
  assert.equal(validateDevelopmentEvent({...evaluation,status:"completed",completedOn:"2026-12-28",result:"Evidências observadas"}).status,"completed");
  assert.throws(()=>validateDevelopmentEvent({...evaluation,followUpDate:"2026-12-26"}),/revisão/);
  assert.equal(validateDevelopmentEvent({...event,type:"pdi",objective:"Meta profissional",followUpDate:"2027-01-27"}).objective,"Meta profissional");
  assert.equal(isDevelopmentOverdue(evaluation,"2026-12-28"),true);
  assert.equal(isDevelopmentOverdue({...evaluation,status:"completed"},"2026-12-28"),false);
});
test("acesso a desenvolvimento requer vínculo e permissão adicional explícita",()=>{
  const tenant={enabledModules:["recruitment"]};
  const staff={active:true,role:"staff",permissions:["recruitment.manage"]};
  assert.equal(canManagePeopleDevelopment(tenant,staff),false);
  assert.equal(canManagePeopleDevelopment(tenant,{...staff,permissions:[...staff.permissions,"people_development.manage"]}),true);
  assert.equal(canManagePeopleDevelopment(tenant,{...staff,permissions:["people_development.manage"]}),false);
  assert.equal(canManagePeopleDevelopment(tenant,{role:"owner",active:true}),true);
  assert.equal(canManagePeopleDevelopment(tenant,{role:"seller",active:true,permissions:["recruitment.manage","people_development.manage"]}),false);
  assert.equal(canManagePeopleDevelopment(tenant,{role:"owner",active:false}),false);
  assert.equal(canManagePeopleDevelopment({enabledModules:[]},{role:"owner",active:true}),false);
});
