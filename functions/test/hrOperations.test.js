import test from "node:test";
import assert from "node:assert/strict";
import { MemoryFirestore } from "./memoryFirestore.js";
import { handlePeopleDevelopment } from "../src/peopleDevelopment.js";
import { personKey } from "../src/hrOperations.js";
import { defaultDevelopmentEvent } from "../src/domain/peopleDevelopment.js";

function setup(){
  const db=new MemoryFirestore();
  const fail=(message,code="invalid-argument")=>{throw Object.assign(Error(message),{code});};
  const call=(action,params={},tenantId="a",allowed=true)=>handlePeopleDevelopment(db,{...params,action},{
    tenantId,uid:"owner",ref:db.doc("tenants/"+tenantId+"/private/recruitment"),
    meter:{firestoreReads:0,firestoreWrites:0},fail,authorize:async()=>{if(!allowed)fail("Sem permissão","permission-denied");}
  });
  return {db,call};
}
const cpf="52998224725";
const person={cpf,name:"Pessoa fictícia",role:"Analista",admissionDate:"2026-01-01",branch:"Matriz",department:"RH",sector:"Desenvolvimento",area:"Pessoas"};
const evaluation={...defaultDevelopmentEvent(),title:"Avaliação",date:"2026-12-20",responsible:"RH",tool:"Metodologia interna",followUpDate:"2027-01-20"};
test("importa folha, preserva histórico ao atualizar, agenda e indicadores isolados por estabelecimento",async()=>{
  const {call}=setup();
  const imported=await call("hrImportPeople",{mode:"skip",rows:[{line:2,person}]});
  assert.equal(imported.created,1);
  assert.equal(imported.organization.paths[0].branch,"Matriz");
  const profile=(await call("personFind",{cpf})).person;
  assert.equal(profile.source.type,"payroll");
  const {event}=await call("developmentSave",{personId:profile.id,event:evaluation});
  assert.equal((await call("hrImportPeople",{mode:"skip",rows:[{line:2,person}]})).skipped,1);
  const changed=await call("hrImportPeople",{mode:"update",rows:[{line:2,person:{...person,name:"Pessoa atualizada",branch:"",department:"RH"}}]});
  assert.equal(changed.updated,1);
  assert.equal((await call("personFind",{cpf})).person.branch,"Matriz");
  assert.equal((await call("developmentList",{personId:profile.id})).rows.length,1);
  const agenda=await call("hrAgenda",{start:"2026-12-01",end:"2027-01-31",filters:{branch:"Matriz"}});
  assert.equal(agenda.rows.length,2);assert.equal(agenda.rows[0].name,"Pessoa atualizada");
  assert.equal((await call("hrAgenda",{start:"2026-12-01",end:"2027-01-31"},"b")).rows.length,0);
  await assert.rejects(call("hrReport",{start:"2026-12",end:"2026-12"},"a",false),/Sem permissão/);
  const absence=await call("hrImportAttendance",{mode:"skip",rows:[{line:2,cpf,month:"2026-12",plannedMinutes:12000,absentMinutes:600},{line:3,cpf:"12345678909",month:"2026-12",plannedMinutes:12000,absentMinutes:0}]});
  assert.equal(absence.created,1);assert.equal(absence.errors.length,1);
  assert.equal((await call("hrAttendanceList",{personId:profile.id})).rows.length,1);
  await call("developmentSave",{personId:profile.id,eventId:event.id,event:{...evaluation,status:"completed",completedOn:"2026-12-21",result:"Realizada"}});
  assert.equal((await call("hrAgenda",{start:"2026-12-01",end:"2027-01-31"})).rows.length,1);
  const report=await call("hrReport",{start:"2026-12",end:"2026-12",groupBy:"sector"});
  assert.equal(report.totals.absenteeism,5);assert.equal(report.totals.evaluationsCompleted,1);
  assert.equal(report.totals.attendanceCoverage,100);assert.equal(report.groups.length,1);
  await call("developmentDelete",{personId:profile.id,eventId:event.id});
  assert.equal((await call("hrAgenda",{start:"2026-12-01",end:"2027-01-31"})).rows.length,0);
  await assert.rejects(call("personDelete",{personId:profile.id}),/jornada/);
  await call("hrAttendanceDelete",{personId:profile.id,month:"2026-12"});
  await call("personDelete",{personId:profile.id});
  assert.equal((await call("hrReport",{start:"2026-12",end:"2026-12"})).totals.absenteeism,null);
});
test("reindexa registros antigos na agenda/indicadores e mantém lotações usadas",async()=>{
  const {db,call}=setup();
  const {person:profile}=await call("personSave",{person});
  db.seed("tenants/a/private/recruitment/people/"+profile.id+"/development/old",evaluation);
  assert.equal((await call("hrAgenda",{start:"2026-12-01",end:"2027-01-31"})).rows.length,0);
  assert.equal((await call("hrAgendaReindex",{personId:profile.id})).indexed,1);
  assert.equal((await call("hrAgenda",{start:"2026-12-01",end:"2027-01-31"})).rows.length,2);
  const {organization}=await call("hrOrganizationSave",{organization:{levels:["branch","department"],paths:[]}});
  assert.equal(organization.paths[0].branch,"Matriz");
});
function syntheticCpf(i){
  const digits=String(800000000+i).split("").map(Number);
  for(const size of [9,10]){
    const sum=digits.slice(0,size).reduce((acc,digit,index)=>acc+digit*(size+1-index),0);
    digits.push((sum*10)%11%10);
  }
  return digits.join("");
}
test("importação em 25 lotes de 40 suporta 1.000 fichas, CPF exato e relatório agregado",async()=>{
  const {call}=setup();
  const rows=Array.from({length:1000},(_,i)=>({line:i+2,person:{...person,cpf:syntheticCpf(i),name:"Pessoa sintética "+i,branch:i<500?"Matriz":"Filial B"}}));
  for(let offset=0;offset<rows.length;offset+=40){
    const result=await call("hrImportPeople",{mode:"skip",rows:rows.slice(offset,offset+40)});
    assert.equal(result.created,40);assert.equal(result.errors.length,0);
  }
  const report=await call("hrReport",{start:"2026-12",end:"2026-12",groupBy:"branch"});
  assert.equal(report.totals.closing,1000);assert.equal(report.groups.length,2);
  assert.deepEqual(report.groups.map(group=>group.closing),[500,500]);
  assert.equal((await call("personFind",{cpf:syntheticCpf(999)})).person.id,personKey("a",syntheticCpf(999)));
  const first=await call("peopleList");const second=await call("peopleList",{cursor:first.nextCursor});
  assert.equal(first.rows.length,25);assert.equal(second.rows.length,25);
  assert.ok(second.rows.every(row=>!first.rows.some(previous=>previous.id===row.id)));
});
