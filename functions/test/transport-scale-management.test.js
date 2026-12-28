import test from "node:test";
import assert from "node:assert/strict";
import {handleTransportScale} from "../src/transportScaleManagement.js";
import {DEFAULT_SCALE_CONFIG,dutySummary,prepareScaleDuty,movementSummary,clockMinute} from "../src/domain/transportScaleRules.js";
import {MemoryFirestore} from "./memoryFirestore.js";
function context(){
 const db=new MemoryFirestore(),tenantRef=db.doc("tenants/test");
 db.seed("tenants/test/transportData/dayTypes/records/DU",{code:"DU",name:"Dia útil",active:true});
 db.seed("tenants/test/transportData/dayTypes/records/AT",{code:"SAB-AT",name:"Sábado atípico",active:true});
 db.seed("tenants/test/transportData/workRules/records/2026-12-01",{effectiveDate:"2026-12-01",normalMinutes:420,circularTripWeight:1,directionTripWeight:.5,fullThreshold:91,driverSalary:9999});
 const call=(action,data={},overrides={})=>handleTransportScale({action,data,tenantRef,uid:"owner",member:{role:"owner"},enabledModules:new Set(["transport_scheduling"]),hasPermission:()=>true,db,...overrides});
 return {db,call};
}
const modelDraft={name:"Escala teste",dayTypeId:"DU",validFrom:"2026-12-08",validTo:"",notes:"",active:true};
const service={kind:"service",accounting:"unclassified",tripType:"unknown",lineCode:"010",itineraryCode:"010I",origin:"P1",destination:"",startMinute:330,endMinute:400,km:15,notes:""};
const reposition={kind:"garage_return",accounting:"idle",tripType:"unknown",lineCode:"",itineraryCode:"",origin:"Terminal",destination:"Garagem",startMinute:400,endMinute:450,km:5,notes:""};
const table={oso:"61240",tableCode:"5",vehiclePrefix:"0001",vehicleType:"CONV",notes:"",active:true,movements:[service,reposition]};
const employee={employeeCode:"00001",employeeName:"Pessoa teste",employeeId:"",role:"driver",workerType:"relief",groupCode:"G1"};
test("cria modelo manual, tabela, movimentos não monitorados e jornadas sem arquivo",async()=>{
 const {call}=context();
 await call("scaleSaveConfig",{record:{...DEFAULT_SCALE_CONFIG,groups:[{code:"G1",name:"Grupo 1"}],offTypes:[{code:"F",name:"Folga"}],ranges:[{dayTypeId:"DU",from:100,to:499,morningParity:"none"}],extra:{firstSuffix:"A",secondSuffix:"B",targetMinutes:420,minGapMinutes:60,maxGapMinutes:300}}});
 const {id:modelId}=await call("scaleSaveModel",{record:modelDraft});
 const result=await call("scaleSaveRecord",{modelId,kind:"tables",record:table});const tableId=result.id;
 const duty={...employee,code:"101",name:"Carro extra",dutyType:"extra",segments:[{startMinute:300,endMinute:540,label:"A",tableId},{startMinute:780,endMinute:960,label:"B",tableId}],notes:"",active:true};
 const {id}=await call("scaleSaveRecord",{modelId,kind:"duties",record:duty});assert.ok(id);
 const config=(await call("scaleGetConfig")).record,summary=dutySummary(prepareScaleDuty(duty),config,420,"DU");assert.equal(summary.work,420);assert.equal(summary.interval,240);assert.equal(summary.span,660);
 const ctx=await call("scaleModelContext",{modelId});assert.equal(ctx.workRule.normalMinutes,420);assert.ok(!("driverSalary" in ctx.workRule));
 const totals=movementSummary(table.movements);assert.equal(totals.total,20);assert.equal(totals.idle,5);assert.equal(totals.unclassified,15);
 await assert.rejects(call("scaleSaveRecord",{modelId,kind:"duties",record:{...duty,code:"102"}}),/sobreposto/);
 await assert.rejects(call("scaleSaveRecord",{modelId,kind:"tables",id:tableId,record:{...table,active:false}}),/jornada ativa/);
 await call("scaleSaveRecord",{modelId,kind:"staff",record:{...employee,availability:"day_off",offTypeCode:"F",from:"2026-12-08",to:"2026-12-08",notes:"",active:true}});
 assert.equal((await call("scaleListRecords",{modelId,kind:"staff"})).rows.length,1);assert.equal((await call("scaleListRecords",{modelId,kind:"tables"})).rows.length,1);
});
test("importação por dia/empresa é idempotente, preserva edição e impede outra referência no mesmo modelo",async()=>{
 const {call}=context();const {id:modelId}=await call("scaleSaveModel",{record:{...modelDraft,dayTypeId:"AT"}});
 const source={company:"Operadora teste",date:"2026-12-05",fileName:"test.csv"},rows=[{...table,sourceKey:"1"},{...table,tableCode:"",oso:"",sourceKey:"missing",vehiclePrefix:""}];
 assert.deepEqual(await call("scaleImportTables",{modelId,source,rows}),{created:2,skipped:0,conflicts:0});
 assert.deepEqual(await call("scaleImportTables",{modelId,source,rows}),{created:0,skipped:2,conflicts:0});
 const records=(await call("scaleListRecords",{modelId,kind:"tables"})).rows;assert.equal(records.length,2);
 const original=records.find(r=>r.tableCode==="5");await call("scaleSaveRecord",{modelId,kind:"tables",id:original.id,record:{...original,vehiclePrefix:"1234"}});
 await call("scaleImportTables",{modelId,source,rows});assert.equal((await call("scaleListRecords",{modelId,kind:"tables"})).rows.find(r=>r.tableCode==="5").vehiclePrefix,"1234");
 await assert.rejects(call("scaleImportTables",{modelId,source:{...source,date:"2026-12-06"},rows}),/outra empresa ou dia/);
 await assert.rejects(call("scaleSaveModel",{id:modelId,record:modelDraft}),/conserva seu tipo de dia/);
});
test("bloqueia portal e outro estabelecimento; valida tempos e carro extra",async()=>{
 const {db,call}=context();const {id:modelId}=await call("scaleSaveModel",{record:modelDraft});
 await assert.rejects(call("scaleListModels",{},{member:{role:"driver"}}),/não pode/);
 await assert.rejects(call("scaleModelContext",{modelId},{tenantRef:db.doc("tenants/other")}),/não encontrado/);
 await assert.rejects(call("scaleSaveRecord",{modelId,kind:"duties",record:{...employee,code:"9",dutyType:"extra",segments:[{startMinute:1,endMinute:100,tableId:""}]}}),/duas pegadas/);
 assert.equal(clockMinute("25:30"),1530);
});
test("severidade de escala bloqueia no backend, alerta permite e escalante não configura",async()=>{
 const {call}=context();const {id:modelId}=await call("scaleSaveModel",{record:modelDraft});
 const duty={...employee,groupCode:"",code:"500",dutyType:"normal",segments:[{startMinute:800,endMinute:1100,tableId:"",label:""}],active:true};
 await call("scaleSaveConfig",{record:{...DEFAULT_SCALE_CONFIG,validation:{dutyRange:"required"}}});
 await assert.rejects(call("scaleSaveRecord",{modelId,kind:"duties",record:duty}),/fora da faixa/);
 await call("scaleSaveConfig",{record:{...DEFAULT_SCALE_CONFIG,validation:{dutyRange:"warn"}}});
 const result=await call("scaleSaveRecord",{modelId,kind:"duties",record:duty});assert.ok(result.issues.some(i=>i.key==="dutyRange"&&i.level==="warn"));
 await assert.rejects(call("scaleSaveConfig",{record:DEFAULT_SCALE_CONFIG},{member:{role:"scheduler"},hasPermission:p=>p==="transport.shifts"}),/administração/);
});
