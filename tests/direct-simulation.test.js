import test from "node:test";
import assert from "node:assert/strict";
import { handleDirectSimulation, DIRECT_SIMULATION_MINUTES } from "../functions/src/supportSimulationDirect.js";
import { handleSupportAssistance } from "../functions/src/supportAssistance.js";
import { MemoryFirestore } from "../functions/test/memoryFirestore.js";

function database(){
  const db=new MemoryFirestore();
  for(const [path,value] of Object.entries({
    "tenants/a":{ownerUid:"owner-real",ownerEmail:"owner@example.test",name:"Empresa A",sector:"distributor",sectors:["distributor"],enabledModules:["products","sales","stock"],moduleSelectionVersion:2,workspaceRevision:10,privateKey:"private-token"},
    "tenants/b":{ownerUid:"other",name:"Empresa B",sector:"distributor",sectors:["distributor"],enabledModules:["products"],moduleSelectionVersion:2},
    "tenants/a/members/owner-real":{role:"owner",active:true,name:"Nome real do proprietário",email:"owner@example.test"},
    "tenants/a/members/seller-real":{role:"seller",active:true,name:"Nome real do vendedor",permissions:["sales.create"]},
    "tenants/a/members/blocked-real":{role:"seller",active:true,name:"Bloqueado real",permissions:[]},
    "tenants/b/members/other":{role:"owner",active:true,name:"Outro proprietário"},
    "tenants/a/products/p":{name:"Produto A",price:123,stock:12,cost:80,supplierId:"SUPPLIER-PRIVATE"},
    "tenants/b/products/p":{name:"Produto B",price:987,stock:35},
    "tenants/a/customers/c":{name:"Cliente privado"},
    "supportTickets/t":{tenantId:"a",requesterUid:"owner-real",status:"open"},
  }))db.seed(path,value);
  const snapshot=db.snapshot.bind(db);
  db.snapshot=path=>({...snapshot(path),get:key=>snapshot(path).data()?.[key]});
  return db;
}
const call=(db,action,extra={},uid="admin",admin=true,tenantId="a")=>handleDirectSimulation(db,{auth:{uid},data:{action,tenantId,...extra}},admin);
const originals=db=>structuredClone([...db.docs.entries()].filter(([key])=>key.startsWith("tenants/")||key.startsWith("supportTickets/")));
test("laboratório interno independente de chamado, apenas operador verificado, isolado por UID e tenant",async()=>{
  const db=database(),before=originals(db);
  await assert.rejects(call(db,"simulationDirectStart",{},"owner-real",false));
  await assert.rejects(call(db,"simulationDirectStart",{},"admin",true,"a/b"));
  await assert.rejects(call(db,"simulationDirectLoad",{page:"products",profileUid:"owner-real"}));
  const start=await call(db,"simulationDirectStart");
  const {sessionId}=start;
  assert.equal(start.expiresAt-start.serverNow,DIRECT_SIMULATION_MINUTES*60000);
  assert.deepEqual(start.pages,["products","sales","stock"]);
  assert.equal(start.aliasKey,undefined);
  const args={sessionId,page:"products"};
  await assert.rejects(call(db,"simulationDirectProfiles",args,"other-admin"));
  await assert.rejects(call(db,"simulationDirectProfiles",args,"admin",false));
  await assert.rejects(call(db,"simulationDirectProfiles",args,"admin",true,"b"));
  await assert.rejects(call(db,"simulationDirectProfiles",{sessionId,page:"finance"}));
  const profiles=await call(db,"simulationDirectProfiles",args);
  assert.equal(profiles.profiles.length,1);
  assert.equal(profiles.profiles[0].simulationIndex,1);
  assert.doesNotMatch(JSON.stringify(profiles),/owner-real|Nome real|owner@example|aliasKey/);
  await assert.rejects(call(db,"simulationDirectLoad",{...args,profileUid:"owner-real"}));
  const result=await call(db,"simulationDirectLoad",{...args,profileUid:profiles.profiles[0].uid});
  assert.equal(result.products[0].name,"Produto A");
  assert.equal(result.products[0].stock,12);
  assert.doesNotMatch(JSON.stringify(result),/Produto B|SUPPLIER-PRIVATE|"cost"|Cliente privado|Nome real|private-token|owner-real/);
  const events=[...db.docs.entries()].filter(([key])=>key.startsWith("platformSimulationSessions/"+sessionId+"/events/")).map(([,record])=>record);
  assert.deepEqual(events.map(e=>e.action),["simulationDirectProfiles","simulationDirectLoad"]);
  assert.ok(events.every(e=>e.actorUid==="admin"&&e.tenantId==="a"&&e.page==="products"));
  assert.doesNotMatch(JSON.stringify(events),/Produto|Nome real|aliasKey/);
  assert.deepEqual(originals(db),before);
  // A direct session must not authorize the original assisted route.
  await assert.rejects(handleSupportAssistance(db,{auth:{uid:"admin"},data:{action:"assistSimulationProfiles",ticketId:"t",page:"products",sessionId}},true));
  db.seed("tenants/a/products/p",{name:"Produto A",price:123,stock:50});
  assert.equal((await call(db,"simulationDirectLoad",{...args,profileUid:profiles.profiles[0].uid})).products[0].stock,50);
  await call(db,"simulationDirectClose",{sessionId});
  await assert.rejects(call(db,"simulationDirectLoad",{...args,profileUid:profiles.profiles[0].uid}));
});

test("sessão respeita módulos, proprietário ativo, arquivamento, expiração e permissões reais do vendedor",async()=>{
  const db=database();
  let {sessionId}=await call(db,"simulationDirectStart");
  const list=await call(db,"simulationDirectProfiles",{sessionId,page:"sales"});
  const blocked=list.profiles.find(p=>p.role==="seller"&&!p.permissions.includes("sales.create"));
  const seller=list.profiles.find(p=>p.role==="seller"&&p.permissions.includes("sales.create"));
  assert.ok(blocked&&seller);
  const denied=await call(db,"simulationDirectLoad",{sessionId,page:"sales",profileUid:blocked.uid});
  assert.equal(denied.denied,true);assert.deepEqual(denied.products,[]);
  const allowed=await call(db,"simulationDirectLoad",{sessionId,page:"sales",profileUid:seller.uid});
  assert.equal(allowed.products.length,1);
  db.seed("tenants/a",{...db.docs.get("tenants/a"),enabledModules:["products"]});
  await assert.rejects(call(db,"simulationDirectLoad",{sessionId,page:"sales",profileUid:seller.uid}));
  db.seed("tenants/a/members/owner-real",{role:"owner",active:false});
  await assert.rejects(call(db,"simulationDirectRead",{sessionId}));
  db.seed("tenants/a/members/owner-real",{role:"owner",active:true});
  db.seed("tenants/a",{...db.docs.get("tenants/a"),archived:true});
  await assert.rejects(call(db,"simulationDirectRead",{sessionId}));
  db.seed("tenants/a",{...db.docs.get("tenants/a"),archived:false});
  ({sessionId}=await call(db,"simulationDirectStart"));
  const path="platformSimulationSessions/"+sessionId;
  db.seed(path,{...db.docs.get(path),expiresAt:Date.now()-1});
  await assert.rejects(call(db,"simulationDirectRead",{sessionId}));
});

test("Transcol interno mantém dados operacionais, mas não devolve identidade real do colaborador ou turno",async()=>{
  const db=database();
  db.seed("tenants/a",{...db.docs.get("tenants/a"),sector:"public_transport",sectors:["public_transport"],enabledModules:["transport","transport_staff","transport_scheduling"],moduleSelectionVersion:2});
  db.seed("tenants/a/transportData/employees/records/00123",{employeeCode:"00123",name:"Nome real do motorista",role:"Motorista",active:true,email:"driver@example.test",salary:5000});
  db.seed("tenants/a/transportData/shifts/records/shift-real",{employeeName:"Nome real do motorista",employeeCode:"00123",serviceDate:"2026-12-29",departureTime:"07:00",role:"Motorista",status:"active"});
  const before=originals(db);
  const {sessionId}=await call(db,"simulationDirectStart");
  const profiles=await call(db,"simulationDirectProfiles",{sessionId,page:"transport"});
  assert.ok(profiles.datasets.includes("employees")&&profiles.datasets.includes("shifts"));
  const data={sessionId,page:"transport",profileUid:profiles.profiles[0].uid};
  const employees=await call(db,"simulationDirectLoad",{...data,dataset:"employees"});
  assert.equal(employees.rows[0].role,"Motorista");
  assert.equal(employees.rows[0].active,true);
  assert.match(employees.rows[0].employeeCode,/^SIM-/);
  assert.doesNotMatch(JSON.stringify(employees),/00123|Nome real|driver@example|salary/);
  const shifts=await call(db,"simulationDirectLoad",{...data,dataset:"shifts"});
  assert.equal(shifts.rows[0].departureTime,"07:00");
  assert.doesNotMatch(JSON.stringify(shifts),/Nome real|00123|shift-real/);
  await assert.rejects(call(db,"simulationDirectLoad",{...data,dataset:"settings"}));
  const other=await call(db,"simulationDirectStart");
  const profiles2=await call(db,"simulationDirectProfiles",{sessionId:other.sessionId,page:"transport"});
  assert.notEqual(profiles2.profiles[0].uid,profiles.profiles[0].uid);
  await assert.rejects(call(db,"simulationDirectLoad",{...data,sessionId:other.sessionId,dataset:"employees"}));
  assert.deepEqual(originals(db),before);
});

test("espelho da área de trabalho consulta a configuração e dados do perfil, sem gravação produtiva",async()=>{
  const db=database();
  db.seed("tenants/a",{...db.docs.get("tenants/a"),enabledModules:["products","sales","stock","website","customers"],salePageSize:4,publicSite:{enabled:true,title:"Site da empresa"}});
  db.seed("tenants/a/sales/s",{product:"Produto A",sellerUid:"seller-real",total:123,status:"completed",date:"2026-12-29"});
  const before=originals(db),{sessionId}=await call(db,"simulationDirectStart");
  const {profiles}=await call(db,"simulationDirectWorkspaceProfiles",{sessionId});
  const owner=profiles.find(r=>r.role==="owner"),seller=profiles.find(r=>r.permissions.includes("sales.create"));
  const args={sessionId,profileUid:owner.uid};
  const copy=await call(db,"simulationDirectWorkspaceLoad",args);
  assert.equal(copy.format,"orbita-workspace-mirror-v1");
  assert.equal(copy.data.products[0].name,"Produto A");
  assert.equal(copy.data.products[0].cost,80);
  assert.equal(copy.data.settings.publicSite.title,"Site da empresa");
  assert.equal(copy.data.settings.salePageSize,4);
  assert.equal(copy.data.sales.length,1);
  assert.notEqual(copy.data.customers[0].name,"Cliente privado");
  assert.doesNotMatch(JSON.stringify(copy.data),/private-token|owner@example|owner-real|seller-real|Produto B/);
  assert.equal(copy.membership.member.role,"owner");
  const sellerCopy=await call(db,"simulationDirectWorkspaceLoad",{sessionId,profileUid:seller.uid});
  assert.equal(sellerCopy.data.products[0].cost,undefined);
  assert.equal(sellerCopy.data.settings.publicSite,undefined);
  assert.equal(sellerCopy.membership.member.role,"seller");
  copy.data.products[0].stock=999;
  assert.equal((await call(db,"simulationDirectWorkspaceLoad",args)).data.products[0].stock,12);
  assert.deepEqual(originals(db),before);
  await assert.rejects(call(db,"simulationDirectWorkspaceLoad",args,"other-admin"));
});
