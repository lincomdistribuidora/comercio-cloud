import test from "node:test";
import assert from "node:assert/strict";
import { tenantData } from "../src/tenantData.js";
import { MemoryFirestore } from "./memoryFirestore.js";
import { SPECIALIZED_BACKUP_GROUPS, validateSpecializedBackup } from "../src/domain/backupCoverage.js";
function setup(){
  const db=new MemoryFirestore(),tid="company",owner="owner";
  db.seed("tenants/"+tid,{name:"Teste",ownerUid:owner,sector:"other",sectors:["human_resources","public_transport"],paymentMethods:[{id:"custom-convenio"}],salePageSize:4,barbershop:{services:[]},transportProfile:{customerType:"operator"},billing:{secret:true}});
  db.seed("tenants/"+tid+"/members/"+owner,{role:"owner",active:true});
  db.seed("tenants/"+tid+"/members/seller",{role:"seller",active:true});
  const rows=["private/recruitment","private/recruitment/jobs/j1/applications/a1","private/recruitment/jobs/j1/applications/a1/resume/0","private/recruitment/people/p1","private/recruitment/people/p1/development/f1","private/recruitment/settings/organization","private/recruitment/attendance/a1","private/recruitment/agenda/e1","private/recruitment/developmentMetrics/m1","transportData/lines/records/l1","transportData/scaleModels/records/m1","transportData/scaleModels/records/m1/tables/t1","transportData/scaleModels/records/m1/tables/t1/history/1","transportData/workRules/records/w1","transportData/workRules/records/w1/history/1","transportRouteGeometries/g1","quality/managementSystem","communicationChannels/c1","communicationThreads/direct_e1/messages/m1"];
  for(const path of rows)db.seed("tenants/"+tid+"/"+path,{name:path,date:"2026-12-29",...(path.endsWith("resume/0")?{bytes:new Uint8Array([37,80,68,70])}:{})});
  for(const path of ["private/recruitment/limits/ip","private/instagram","members/admin","metrics/usage"])db.seed("tenants/"+tid+"/"+path,{secret:"NEVER EXPORT"});
  db.seed("tenants/other/private/recruitment",{name:"OTHER TENANT"});
  const call=(action,extra={},uid=owner)=>tenantData(db,{auth:{uid},data:{tenantId:tid,action,...extra}},{firestoreReads:0,firestoreWrites:0});
  return {rows,call};
}
test("backup especializado inclui subcoleções sem documento-pai e preserva o limite da empresa",async()=>{
  const {rows,call}=setup(), groups=[];
  for(const group of SPECIALIZED_BACKUP_GROUPS) groups.push(await call("backupSpecialized",{group}));
  validateSpecializedBackup(groups);
  assert.deepEqual(groups.flatMap(g=>g.records.map(r=>r.path)).sort(),rows.sort());
  const resume=groups[0].records.find(r=>r.path.endsWith("resume/0"));
  assert.equal(resume.data.bytes.base64,"JVBERg==");
  assert.doesNotMatch(JSON.stringify(groups),/NEVER EXPORT|OTHER TENANT/);
  await assert.rejects(call("backupSpecialized",{group:"members"}),/inválido/);
  await assert.rejects(call("backupSpecialized",{group:"recruitment"},"seller"),/exclusiva/);
  await assert.rejects(call("backupSpecialized",{group:"recruitment"},"outsider"),/exclusiva/);
});
test("configurações de segmentos e padrões antigos entram no backup, sem billing e ownerUid",async()=>{
  const {call}=setup(), {settings}=await call("backupInfo");
  assert.equal(settings.ownerUid,undefined);assert.equal(settings.billing,undefined);
  assert.deepEqual(settings.loginMethods,["email","phone","username"]);
  assert.equal(settings.salePageSize,4);
  assert.equal(settings.transportProfile.customerType,"operator");
  assert.deepEqual(settings.barbershop,{services:[]});
});
