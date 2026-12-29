import test from "node:test";
import assert from "node:assert/strict";
import { handleSimulationOffice } from "../functions/src/supportSimulationOffice.js";
import { handleSupportAssistance } from "../functions/src/supportAssistance.js";
import { MemoryFirestore } from "../functions/test/memoryFirestore.js";

function database(){
  const db=new MemoryFirestore();
  for(const [path,value] of Object.entries({
    "tenants/a":{ownerUid:"owner",name:"Empresa A",ownerEmail:"privado@example.test",billing:{secret:"x"}},
    "tenants/b":{ownerUid:"other",name:"Empresa B"},
    "tenants/own":{ownerUid:"admin",name:"Minha empresa"},
    "tenants/archived":{ownerUid:"owner",archived:true},
    "tenants/a/members/owner":{role:"owner",active:true},
    "tenants/b/members/other":{role:"owner",active:true},
    "tenants/own/members/admin":{role:"owner",active:true},
    "supportTickets/other":{tenantId:"b",requesterUid:"other",status:"open",title:"Outro cliente"},
    "supportTickets/employee":{tenantId:"a",requesterUid:"employee",status:"open",title:"Funcionário"},
    "supportTickets/owner":{tenantId:"a",requesterUid:"owner",status:"open",title:"Chamado do dono"},
    "tenants/a/products/p":{name:"Produto",price:100,stock:2},
  }))db.seed(path,value);
  const snapshot=db.snapshot.bind(db);
  db.snapshot=path=>({...snapshot(path),get:key=>snapshot(path).data()?.[key]});
  return db;
}
const office=(db,uid,admin,action,tenantId,extra={})=>handleSimulationOffice(db,{auth:{uid},data:{action,tenantId,...extra}},admin);
test("consulta direta por ID exige operador e não expõe dados ou chamados de outra empresa",async()=>{
  const db=database();
  // Não depende dos primeiros 500 estabelecimentos.
  for(let i=0;i<600;i++)db.seed("tenants/first"+i,{name:"Outro"});
  await assert.rejects(office(db,"owner",false,"simulationLookup","a"));
  await assert.rejects(office(db,"admin",true,"simulationLookup","a/other"));
  await assert.rejects(office(db,"admin",true,"simulationLookup","missing"));
  await assert.rejects(office(db,"admin",true,"simulationLookup","archived"));
  const result=await office(db,"admin",true,"simulationLookup","a");
  assert.deepEqual(result.company,{id:"a",name:"Empresa A",own:false});
  assert.deepEqual(result.tickets.map(t=>t.id),["owner"]);
  assert.doesNotMatch(JSON.stringify(result),/privado|billing|Produto|Outro cliente/);
  assert.equal((await office(db,"admin",true,"simulationLookup","own")).company.own,true);
  await assert.rejects(office(db,"admin",true,"simulationRequest","own",{reason:"Teste"}));
  db.seed("tenants/a/members/owner",{role:"owner",active:false});
  await assert.rejects(office(db,"admin",true,"simulationLookup","a"));
});
test("solicitação dedicada idempotente registra o administrador, não cria grant nem altera tenant",async()=>{
  const db=database(),before=structuredClone([...db.docs.entries()].filter(([key])=>key.startsWith("tenants/")));
  const request=()=>office(db,"admin",true,"simulationRequest","a",{reason:"Reproduzir erro"});
  const [first,second]=await Promise.all([request(),request()]);
  assert.equal(first.created,true);assert.equal(second.created,false);
  assert.equal(first.ticket.id,second.ticket.id);
  const path="supportTickets/"+first.ticket.id, grantPath=path+"/assistance/current";
  const ticket=db.docs.get(path);
  assert.equal(ticket.requesterUid,"owner");assert.equal(ticket.messages[0].actorUid,"admin");
  assert.equal(ticket.status,"waiting_user");assert.equal(db.docs.has(grantPath),false);
  const assist=(uid,admin,action,extra={})=>handleSupportAssistance(db,{auth:{uid},data:{ticketId:first.ticket.id,action,...extra}},admin);
  await assert.rejects(assist("admin",true,"assistSimulationProfiles",{page:"products"}));
  await assert.rejects(assist("admin",true,"assistGrant",{consent:true,scopes:["simulation"],pages:["products"],minutes:15}));
  await assist("owner",false,"assistGrant",{consent:true,scopes:["simulation"],pages:["products"],minutes:15});
  assert.equal(db.docs.get(grantPath).grantedBy,"owner");
  db.seed(path,{...ticket,status:"closed"});
  assert.equal((await request()).created,true);
  assert.equal(db.docs.has(grantPath),false);
  assert.deepEqual([...db.docs.entries()].filter(([key])=>key.startsWith("tenants/")),before);
  const lookup=await office(db,"admin",true,"simulationLookup","a");
  assert.ok(lookup.tickets.some(t=>t.id===first.ticket.id));
});

test("textos da simulação e campos de transporte em português, inglês e japonês",async()=>{
  const {readFile}=await import("node:fs/promises");
  const {TRANSPORT_SIMULATION_DATASETS}=await import("../functions/src/domain/supportSimulationTransport.js");
  const locales=await Promise.all(["pt-BR","en","ja"].map(async locale=>JSON.parse(await readFile(new URL("../src/locales/"+locale+".json",import.meta.url),"utf8")).assist));
  const flat=(object,prefix="")=>Object.entries(object).flatMap(([key,value])=>typeof value==="string"?[prefix+key]:flat(value,prefix+key+".")).sort();
  for(const locale of locales){
    assert.deepEqual(flat(locale),flat(locales[0]));
    for(const dataset of TRANSPORT_SIMULATION_DATASETS){
      assert.ok(locale.simulation.datasets[dataset.id]);
      for(const [key] of dataset.fields)assert.ok(locale.simulation.fields[key]);
    }
    for(const key of ["tenantId","lookup","refresh","requestConfirm","requestButton","safety"])assert.ok(locale.office[key]);
  }
});
