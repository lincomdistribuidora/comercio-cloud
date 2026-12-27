import test from "node:test";
import assert from "node:assert/strict";
import { MemoryFirestore } from "./memoryFirestore.js";
import { handlePeopleDevelopment } from "../src/peopleDevelopment.js";
import { canManagePeopleDevelopment, defaultPerson, defaultDevelopmentEvent } from "../src/domain/peopleDevelopment.js";

const cpf="52998224725";
const profile={...defaultPerson(),cpf,name:"Colaborador de teste",role:"Analista",admissionDate:"2026-12-27"};
const tenant={enabledModules:["recruitment"]};
const owner={active:true,role:"owner"};
const evaluation={...defaultDevelopmentEvent(),title:"Avaliação 45 dias",date:"2027-02-10",responsible:"RH",tool:"Feedback 360",followUpDate:"2027-03-10"};
function setup(){
  const db=new MemoryFirestore();
  const fail=(message,code="invalid-argument")=>{throw Object.assign(Error(message),{code});};
  const call=(action,params={},tid="a",member=owner)=>handlePeopleDevelopment(db,{action,...params},{
    tenantId:tid,uid:"owner",ref:db.doc("tenants/"+tid+"/private/recruitment"),
    meter:{firestoreReads:0,firestoreWrites:0},fail,
    authorize:async()=>{if(!canManagePeopleDevelopment(tenant,member))fail("Sem permissão","permission-denied");},
  });
  return {db,call};
}
test("CPF único por estabelecimento, histórico privado e separação entre empresas",async()=>{
  const {call}=setup();
  const {person}=await call("personSave",{person:profile});
  assert.equal((await call("personFind",{cpf:"529.982.247-25"})).person.id,person.id);
  assert.equal((await call("personFind",{cpf},"b")).person,null);
  await assert.rejects(call("personGet",{personId:person.id},"b"),/não encontrada/);
  await assert.rejects(call("personSave",{person:profile}),/já possui ficha/);
  assert.notEqual((await call("personSave",{person:profile},"b")).person.id,person.id);
  const dir=await call("peopleList");
  assert.equal(dir.rows.length,1);
  assert.equal(dir.rows[0].cpf,undefined);
  assert.equal(dir.rows[0].cpfMasked,"***.***.***-25");
  await assert.rejects(call("peopleList",{},"a",{...owner,active:false}),/Sem permissão/);
  await assert.rejects(call("personGet",{personId:person.id},"a",{role:"staff",active:true,permissions:["recruitment.manage"]}),/Sem permissão/);
  const {event}=await call("developmentSave",{personId:person.id,event:evaluation});
  assert.equal((await call("developmentList",{personId:person.id})).rows[0].tool,"Feedback 360");
  await assert.rejects(call("developmentList",{personId:person.id},"b"),/não encontrada/);
  await assert.rejects(call("personDelete",{personId:person.id}),/registros de desenvolvimento/);
  const completed=await call("developmentSave",{personId:person.id,eventId:event.id,event:{...evaluation,status:"completed",completedOn:"2027-02-10",result:"Resultado profissional"}});
  assert.equal(completed.event.createdAt,event.createdAt);
  assert.equal(completed.event.status,"completed");
  assert.equal((await call("developmentList",{personId:person.id})).rows.length,1);
  await call("developmentDelete",{personId:person.id,eventId:event.id});
  await call("personDelete",{personId:person.id});
  assert.equal((await call("personFind",{cpf})).person,null);
  assert.equal((await call("personFind",{cpf},"b")).person.name,profile.name);
});
test("admissão oriunda de candidatura selecionada cria vínculo transacional e não duplica",async()=>{
  const {db,call}=setup(), path="tenants/a/private/recruitment/jobs/job/applications/candidate";
  const source={jobId:"job",applicationId:"candidate"};
  db.seed(path,{status:"review",jobTitle:"Analista"});
  await assert.rejects(call("personSave",{person:profile,source}),/Selecionada/);
  assert.equal((await call("personFind",{cpf})).person,null);
  db.seed(path,{status:"accepted",jobTitle:"Analista"});
  const result=await call("personSave",{person:profile,source});
  assert.equal(result.person.source.jobTitle,"Analista");
  assert.equal(db.snapshot(path).data().personId,result.person.id);
  await assert.rejects(call("personSave",{person:{...profile,cpf:"12345678909"},source}),/já foi vinculada/);
  await call("personDelete",{personId:result.person.id});
  assert.equal(db.snapshot(path).data().personId,null);
});
