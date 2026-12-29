import test from "node:test";
import assert from "node:assert/strict";
import { INDUSTRIES, modulesForIndustries } from "../src/domain/industryCatalog.js";
import { BACKUP_COLLECTIONS, makeBackup, validateBackup } from "../src/domain/backup.js";
import { SPECIALIZED_BACKUP_GROUPS, validateSpecializedBackup } from "../functions/src/domain/backupCoverage.js";
import { createArchive, readArchive } from "../src/infrastructure/backupArchive.js";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";
import { unzipSync, zipSync } from "fflate";

const date="2026-12-29T12:00:00.000Z";
function fixture(sectors) {
  return {
    settings:{name:"Empresa teste",sector:sectors[0],sectors,enabledModules:modulesForIndustries(sectors),moduleSelectionVersion:2,
      salePolicy:"automatic",loginMethods:["email"],currency:"BRL",allowNegativeStock:false,salePageSize:4,saleGroupPageSize:5,
      paymentMethods:[{id:"custom-convenio",label:"Convênio",active:true}],sellerViewAllSales:true,
      ...(sectors.includes("barbershop") ? {barbershop:{services:[{id:"corte",name:"Corte",priceCents:1000}],loyaltyVisitsGoal:8}} : {}),
      ...(sectors.includes("public_transport") ? {transportProfile:{customerType:"operator",city:"Cariacica"}} : {}),
      ownerUid:"secret-owner",billing:{secret:true}},
    products:[{id:"p1",name:"Produto",stock:-2,price:100,cost:50,packSize:1,minStock:0}],
    customers:[{id:"c1",name:"Cliente"}],
    sales:[{id:"s1",date,total:100,status:"cancelled",customerId:"c1",items:[{productId:"p1",quantity:1,unitPrice:100,total:100}],payments:[{method:"custom-convenio",amount:100}]}],
    employees:[{id:"e1",uid:"e1",name:"Equipe",role:sectors.includes("public_transport")?"dispatcher":sectors.some(x=>x.startsWith("real_estate")||x==="construction_company")?"broker":"seller",permissions:[],active:false,storeAccessUid:"private",password:"private"}],
    employeeLedger:[{id:"l1",employeeUid:"e1",kind:"voucher",amount:100}],
    properties:[{id:"im1",name:"Imóvel",brokerUid:"e1"}],
    serviceVisits:[{id:"visit",customerId:"c1",employeeUid:"e1"}],appointments:[{id:"appt",customerId:"c1",employeeId:"e1"}],
    loyaltyVisits:[{id:"loyal",customerId:"c1"}],
  };
}
const active=INDUSTRIES.filter(i=>i.active).map(i=>i.id);
for(const sector of active) test("Backup JSON, ZIP e restauração local: "+sector,async()=>{
  const data=fixture([sector]);
  const backup=makeBackup(data,{tenantId:"source",name:data.settings.name,revision:3});
  const restored=validateBackup(JSON.parse(JSON.stringify(backup)));
  assert.deepEqual(restored.settings.sectors,[sector]);
  assert.deepEqual(restored.settings.enabledModules,data.settings.enabledModules);
  assert.equal(restored.settings.salePageSize,4);
  assert.equal(restored.settings.ownerUid,undefined);
  assert.equal(restored.settings.billing,undefined);
  assert.equal(restored.employees[0].storeAccessUid,undefined);
  assert.equal(restored.employees[0].password,undefined);
  assert.equal(restored.products[0].stock,-2);
  assert.equal(restored.sales[0].status,"cancelled");
  assert.equal(restored.sales[0].payments[0].method,"custom-convenio");
  const result=await readArchive(await createArchive(backup,[],{json:true,csv:false}));
  assert.deepEqual(result.backup.data,backup.data);
  // The demo adapter implements only common operational data; specialized
  // cloud records are tested separately and cannot be restored here.
  const map=new Map(), repo=createDemoRepository({getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)});
  await repo.setupLocalAdmin("AdminTeste123!");
  await repo.command("demo-store","restoreBackup",{backup});
  const local=await repo.read("demo-store");
  assert.deepEqual(local.settings.sectors,[sector]);
  assert.equal(local.products[0].stock,-2);
  assert.equal(local.sales[0].status,"cancelled");
  assert.notEqual(local.employees[0].id,"e1");
  assert.equal(local.employeeLedger[0]?.employeeUid,local.employees[0].id);
  assert.equal(local.properties[0].brokerUid,local.employees[0].id);
});
test("backup multi-segmento mantém dados de módulos desativados e configuração personalizada",()=>{
  const data=fixture(["distributor","barbershop","human_resources"]);
  data.settings.enabledModules=["products","recruitment","services"];
  const backup=makeBackup(data,{name:"Multi",tenantId:"source"});
  assert.deepEqual(validateBackup(backup).settings.enabledModules,data.settings.enabledModules);
  for(const collection of BACKUP_COLLECTIONS) assert.ok(Array.isArray(backup.data[collection]));
  assert.deepEqual(backup.data.settings.barbershop,data.settings.barbershop);
  assert.equal(backup.data.properties.length,1);
});
test("backup especializado preserva grupos, caminhos, PDF e impede restauração local",async()=>{
  const data=fixture(["human_resources","public_transport"]);
  data.specializedGroups=SPECIALIZED_BACKUP_GROUPS.map(group=>({group,records:[]}));
  data.specializedGroups[0].records.push({path:"private/recruitment/jobs/j1/applications/a1/resume/0",data:{bytes:{$orbitaType:"bytes",base64:"JVBERg=="}}});
  data.specializedGroups[1].records.push({path:"transportData/scaleModels/records/m1/tables/t1/history/1",data:{version:1}});
  const backup=makeBackup(data,{tenantId:"source",name:"Cloud",scope:"firebase-manual"});
  const result=await readArchive(await createArchive(backup,[],{json:true,csv:false}));
  assert.deepEqual(result.backup.data.specializedGroups,data.specializedGroups);
  const invalid=structuredClone(data.specializedGroups);
  invalid[1].records[0].path="members/admin";
  assert.throws(()=>validateSpecializedBackup(invalid),/inválido/);
  const map=new Map(),repo=createDemoRepository({getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)});
  await repo.setupLocalAdmin("AdminTeste123!");
  await assert.rejects(repo.command("demo-store","restoreBackup",{backup}),/especializados/);
  const incomplete=structuredClone(backup);incomplete.data.specializedGroups.pop();
  assert.throws(()=>validateBackup(incomplete),/incompleta/);
});
test("ZIP não aceita perda de um CSV declarado no manifesto",async()=>{
  const backup=makeBackup(fixture(["distributor"]),{name:"Teste",tenantId:"source"});
  const files=unzipSync(await createArchive(backup,[],{json:true,csv:true}));
  delete files["csv/products.csv"];
  await assert.rejects(readArchive(zipSync(files)),/ausente/);
});
