import test from "node:test";
import assert from "node:assert/strict";
import { assistanceGrant, simulationAllowed } from "../functions/src/domain/supportAssistance.js";
import { simulationCatalog, simulationSettings, simulationProfile } from "../functions/src/domain/supportSimulation.js";
import { simulationProductUpdate, simulationProductDelete, simulationSale, simulationRecordUpdate } from "../src/domain/customerSimulation.js";
import { handleSupportAssistance } from "../functions/src/supportAssistance.js";
import { MemoryFirestore } from "../functions/test/memoryFirestore.js";

const settings={ name:"Empresa",sector:"distributor",sectors:["distributor"],enabledModules:["products","sales","stock"],moduleSelectionVersion:2,workspaceRevision:17,salePageSize:4,ownerUid:"owner",privateKey:"secret" };
const product=(n)=>({name:"Produto "+n,price:1000,stock:n===1?0:12,archived:n===24,cost:600,supplierId:"secret",imageId:"storage-id"});
test("cópia de catálogo mantém total superior à paginação e omite informações privadas",()=>{
  const profile=simulationProfile({role:"seller",active:true,permissions:["sales.create"],email:"secret",name:"Vendedor"},"seller");
  const projected=simulationSettings(settings,null);
  assert.equal(projected.salePageSize,4);
  const rows=Array.from({length:24},(_,i)=>({id:"p"+(i+1),data:()=>product(i+1)}));
  const {products,counts}=simulationCatalog(rows,projected,profile);
  assert.deepEqual(counts,{total:24,active:23,archived:1,inStock:22,sellerCatalog:23});
  assert.doesNotMatch(JSON.stringify({profile,projected,products}),/secret|supplierId|ownerUid|imageId|"cost"/);
});
test("inserção, edição, exclusão e venda são imutáveis e não alteram os registros originais",()=>{
  const original=[{id:"p1",...product(2)}];
  const local=simulationProductUpdate(original,{id:"new",name:"Novo",price:10,stock:1});
  const edited=simulationProductUpdate(local,{id:"new",name:"Editado",price:20,stock:1});
  const sold=simulationSale(edited,{items:[{productId:"p1",quantity:2}]},{allowNegativeStock:false});
  assert.equal(sold[0].stock,10); assert.equal(original[0].stock,12);
  assert.equal(original.length,1); assert.equal(edited[1].name,"Editado");
  assert.equal(simulationProductDelete(sold,"new").length,1);
  assert.throws(()=>simulationSale(original,{items:[{productId:"p1",quantity:13}]},{allowNegativeStock:false}));
});
function database() {
  const db=new MemoryFirestore();
  for(const [path,value] of Object.entries({
    "supportTickets/t":{requesterUid:"owner",tenantId:"a",status:"open"},
    "tenants/a":settings,"tenants/b":{...settings,name:"Outra"},
    "tenants/a/members/owner":{role:"owner",active:true,name:"Dono"},
    "tenants/a/members/seller":{role:"seller",active:true,permissions:["sales.create"],name:"Vendedor"},
    "tenants/a/members/blocked":{role:"seller",active:true,permissions:[]},
    "tenants/b/members/other":{role:"seller",active:true,permissions:["sales.create"]},
    "tenants/b/products/private":{name:"Outro estabelecimento",price:10},
  }))db.seed(path,value);
  for(let i=1;i<=24;i++) db.seed("tenants/a/products/p"+i,product(i));
  // Match real SDK DocumentSnapshot.get used by supportAssistance.
  const snapshot=db.snapshot.bind(db);
  db.snapshot=path=>({...snapshot(path),get:key=>snapshot(path).data()?.[key]});
  return db;
}
const grant={consent:true,scopes:["simulation"],pages:["sales","products"],minutes:15};
test("somente dono autoriza e administrador lê o perfil existente no estabelecimento do chamado",async()=>{
  const db=database();
  const call=(uid,admin,action,extra={})=>handleSupportAssistance(db,{auth:{uid},data:{action,ticketId:"t",...extra}},admin);
  const original=()=>[...db.docs.entries()].filter(([path])=>path.startsWith("tenants/"));
  const before=structuredClone(original());
  await assert.rejects(call("operator",true,"assistSimulationProfiles",{page:"sales"}));
  await assert.rejects(call("operator",true,"assistGrant",grant));
  assert.throws(()=>assistanceGrant({...grant,pages:["finance"]},"owner"));
  db.seed("tenants/a/members/owner",{role:"seller",active:true});
  await assert.rejects(call("owner",false,"assistGrant",grant));
  db.seed("tenants/a/members/owner",before.find(([path])=>path==="tenants/a/members/owner")[1]);
  await call("owner",false,"assistGrant",grant);
  await assert.rejects(call("other",false,"assistSimulationProfiles",{page:"sales"}));
  await assert.rejects(call("owner",false,"assistSimulationProfiles",{page:"sales"}));
  const profiles=await call("operator",true,"assistSimulationProfiles",{page:"sales"});
  assert.deepEqual(profiles.profiles.map(p=>p.uid).sort(),["blocked","owner","seller"]);
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"sales",profileUid:"other",tenantId:"b"}));
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"finance",profileUid:"owner"}));
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"products",profileUid:"seller"}));
  const result=await call("operator",true,"assistSimulationLoad",{page:"sales",profileUid:"seller",tenantId:"b"});
  assert.equal(result.products.length,24);assert.equal(result.counts.sellerCatalog,23);assert.equal(result.revision,17);
  const blocked=await call("operator",true,"assistSimulationLoad",{page:"sales",profileUid:"blocked"});
  assert.equal(blocked.denied,true);assert.deepEqual(blocked.products,[]);
  assert.deepEqual(original(),before);
  await call("owner",false,"assistRevoke");
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"sales",profileUid:"seller"}));
  await call("owner",false,"assistGrant",grant);
  const active=db.docs.get("supportTickets/t/assistance/current");
  active.expiresAt=Date.now()-100;
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"sales",profileUid:"seller"}));
  await call("owner",false,"assistGrant",grant);
  db.seed("tenants/a/members/owner",{role:"seller",active:true});
  assert.equal((await call("operator",true,"assistRead")).session.status,"revoked");
});

test("novas telas requerem consentimento da versão atual e nunca ampliam um grant antigo",()=>{
  const current=assistanceGrant({...grant,pages:["stock","transport","products"]},"owner",100);
  assert.equal(simulationAllowed(current,"stock",101),true);
  assert.equal(simulationAllowed(current,"transport",101),true);
  assert.equal(simulationAllowed(current,"sales",101),false);
  const old={...current};delete old.simulationVersion;
  assert.equal(simulationAllowed(old,"products",101),true);
  assert.equal(simulationAllowed(old,"stock",101),false);
  assert.equal(simulationAllowed(old,"transport",101),false);
  assert.equal(simulationAllowed(current,"transport",current.expiresAt),false);
});

test("Transcol: simulação estritamente local, com módulos e campos autorizados, mesmo em empresas grandes",async()=>{
  const db=database();
  db.seed("tenants/a",{...settings,sector:"public_transport",sectors:["public_transport"],enabledModules:["transport","transport_staff","transport_scheduling"]});
  for(let i=0;i<250;i++)db.seed("tenants/a/members/employee"+i,{role:"driver",active:true});
  db.seed("tenants/a/transportData/employees/records/e",{employeeCode:"0001",name:"Exemplo",role:"Motorista",active:true,email:"private@example.test",phone:"secret",salary:5000,notes:"private"});
  db.seed("tenants/b/transportData/employees/records/e",{employeeCode:"other",name:"Outro tenant"});
  const orig=()=>[...db.docs.entries()].filter(([path])=>path.startsWith("tenants/"));
  const before=structuredClone(orig());
  const call=(uid,admin,action,extra={})=>handleSupportAssistance(db,{auth:{uid},data:{action,ticketId:"t",...extra}},admin);
  await call("owner",false,"assistGrant",{...grant,pages:["transport"]});
  const profiles=await call("operator",true,"assistSimulationProfiles",{page:"transport"});
  assert.deepEqual(profiles.profiles.map(x=>x.uid),["owner"]);
  assert.ok(profiles.datasets.includes("employees"));
  assert.ok(!profiles.datasets.includes("vehicles"));
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"transport",profileUid:"owner",dataset:"vehicles"}));
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"transport",profileUid:"owner",dataset:"settings"}));
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"transport",profileUid:"seller",dataset:"employees"}));
  const snapshot=await call("operator",true,"assistSimulationLoad",{page:"transport",profileUid:"owner",dataset:"employees",tenantId:"b"});
  assert.deepEqual(snapshot.rows,[{id:"e",employeeCode:"0001",name:"Exemplo",role:"Motorista",active:true}]);
  assert.deepEqual(snapshot.settings,{name:"Empresa"});
  const {TRANSPORT_SIMULATION_DATASETS}=await import("../functions/src/domain/supportSimulationTransport.js");
  const dataset=TRANSPORT_SIMULATION_DATASETS.find(x=>x.id==="employees");
  assert.throws(()=>simulationRecordUpdate(snapshot.rows,{id:"new",name:"Teste"},dataset));
  const edited=simulationRecordUpdate(snapshot.rows,{...snapshot.rows[0],name:"Editado",salary:10},dataset);
  const added=simulationRecordUpdate(edited,{id:"new",employeeCode:"002",name:"Teste"},dataset);
  assert.equal(edited[0].name,"Editado");
  assert.equal(edited[0].salary,undefined);
  assert.equal(snapshot.rows[0].name,"Exemplo");
  assert.equal(simulationProductDelete(added,"e").length,1);
  assert.deepEqual(orig(),before);
  db.seed("tenants/a/transportData/employees/records/e",{employeeCode:"0001",name:"Atualizado na origem",role:"Motorista",active:true});
  const refreshed=await call("operator",true,"assistSimulationLoad",{page:"transport",profileUid:"owner",dataset:"employees"});
  assert.equal(refreshed.rows[0].name,"Atualizado na origem");
  assert.equal(snapshot.rows[0].name,"Exemplo");
  await call("owner",false,"assistRevoke");
  await assert.rejects(call("operator",true,"assistSimulationLoad",{page:"transport",profileUid:"owner",dataset:"employees"}));
  await call("owner",false,"assistGrant",{...grant,pages:["transport"]});
  db.seed("tenants/a",{...db.docs.get("tenants/a"),archived:true});
  assert.equal((await call("operator",true,"assistRead")).session.status,"revoked");
});

test("espelho operacional usa cópia efêmera, módulos e permissões reais, sem alterar consulta original", async()=>{
  const {mirrorWorkspace,mirrorCommand}=await import("../src/domain/customerSimulation.js");
  const snapshot={settings:{...simulationSettings(settings,null),cashRegisterRequired:false},products:[{id:"p1",name:"Produto",price:100,stock:12,packSize:2,imageId:"secret"}]};
  const owner={role:"owner",permissions:[]},seller={role:"seller",permissions:["sales.create"]};
  const id=()=>"local-id",now="2026-12-30";
  const initial=mirrorWorkspace(snapshot);
  assert.equal(initial.products[0].imageId,undefined);assert.equal(initial.products[0].cost,0);
  const edited=mirrorCommand(initial,owner,"product",{id:"p1",name:"Editado",price:200},id,now);
  const counted=mirrorCommand(edited,owner,"inventoryCount",{productId:"p1",expectedStock:12,counted:10},id,now);
  const sold=mirrorCommand(counted,seller,"sale",{items:[{productId:"p1",quantity:2,pack:"package"}]},id,now);
  assert.equal(sold.products[0].stock,6);assert.equal(sold.sales.length,1);assert.equal(snapshot.products[0].stock,12);
  assert.equal(initial.products[0].name,"Produto");assert.throws(()=>mirrorCommand(sold,seller,"product",{id:"p1"},id,now));
  assert.throws(()=>mirrorCommand(sold,owner,"settings",{},id,now));
  assert.throws(()=>mirrorCommand(sold,owner,"inventoryCount",{productId:"p1",expectedStock:12,counted:1},id,now));
  const archived=mirrorCommand(sold,owner,"deleteItem",{collection:"products",id:"p1"},id,now);
  assert.equal(archived.products[0].archived,true);assert.equal(snapshot.products[0].archived,undefined);
});
