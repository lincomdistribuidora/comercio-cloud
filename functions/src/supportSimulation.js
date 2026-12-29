import { createHash } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { simulationAllowed } from "./domain/supportAssistance.js";
import { availableTransportSimulationDatasets, transportSimulationRecord, TRANSPORT_SIMULATION_LIMIT } from "./domain/supportSimulationTransport.js";
import { SIMULATION_PAGES, SIMULATION_PRODUCT_LIMIT, SIMULATION_PROFILE_LIMIT, simulationProfile, assertSimulationProfile, simulationSettings, simulationCatalog } from "./domain/supportSimulation.js";

const fail = (message, code = "permission-denied") => { throw new HttpsError(code, message); };
// The two entry points validate their own authorization; this reader never
// grants permissions, writes tenant data, or accepts a client-supplied mode.
const alias=(key,kind,id)=>createHash("sha256").update(JSON.stringify([key,kind,id])).digest("hex");
async function listProfiles(tx,tenant,page){
  const activeMembers=tenant.collection("members").where("active","==",true);
  const owners=await tx.get(activeMembers.where("role","==","owner").limit(SIMULATION_PROFILE_LIMIT+1));
  const sellers=page==="sales"?await tx.get(activeMembers.where("role","==","seller").limit(SIMULATION_PROFILE_LIMIT+1)):null;
  const docs=[...owners.docs,...(sellers?.docs||[])];
  if(docs.length>SIMULATION_PROFILE_LIMIT)fail("Mais de 200 perfis elegíveis. Contate o suporte para uma consulta específica.","resource-exhausted");
  return docs.map(doc=>simulationProfile(doc.data(),doc.id)).filter(profile=>profile&&(page==="sales"||profile.role==="owner"));
}
const directProfile=(profile,key,index)=>({...profile,uid:alias(key,"profile",profile.uid),name:"",simulationIndex:index+1});
function directTransportRow(dataset,doc,key){
  const row=transportSimulationRecord(dataset,doc.data(),doc.id);
  if(dataset.id==="employees"){
    const code=alias(key,"employee",doc.id);
    return {...row,id:code,employeeCode:"SIM-"+code.slice(0,10),name:"SIM-"+code.slice(0,10)};
  }
  if(dataset.id==="shifts"){
    // Do not preserve employee names/IDs or identifiers that might encode them.
    delete row.employeeName;
    row.id=alias(key,"shift",doc.id);
  }
  return row;
}
export async function readSupportSimulation({db,tx,ticket,member,session,data,now,admin,requester}){
  if(!admin||requester||member?.role!=="owner"||member.active!==true)
    fail("A simulação exige autorização do proprietário e operador da plataforma.");
  if(!simulationAllowed(session,data.page,now))fail("Esta tela não foi autorizada para simulação.");
  const tenant=db.doc("tenants/"+ticket.tenantId);
  const realSettings=(await tx.get(tenant)).data();
  if(!realSettings||realSettings.archived)fail("Estabelecimento indisponível.");
  return readSimulationSnapshot({tx,tenant,realSettings,data,now,expiresAt:session.expiresAt});
}
// Only called by the authorized ticket handler or the platform lab handler.
export async function readSimulationSnapshot({tx,tenant,realSettings,data,now,expiresAt,directKey}){
  const page=data.page;
  if(!SIMULATION_PAGES.includes(page))fail("Tela inválida para simulação.");
  if(data.action==="assistSimulationProfiles"){
    const profiles=await listProfiles(tx,tenant,page);
    const datasets=page==="transport"?availableTransportSimulationDatasets(simulationSettings(realSettings,null,now)).map(item=>item.id):[];
    return {profiles:directKey?profiles.map((p,i)=>directProfile(p,directKey,i)):profiles,datasets};
  }
  if(data.action!=="assistSimulationLoad")fail("Ação inválida.","invalid-argument");
  if(typeof data.profileUid!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(data.profileUid))
    fail("Perfil inválido.","invalid-argument");
  let profile;
  if(directKey){
    const eligible=await listProfiles(tx,tenant,page);
    const index=eligible.findIndex(p=>alias(directKey,"profile",p.uid)===data.profileUid);
    if(index>=0)profile=directProfile(eligible[index],directKey,index);
  }else{
    const ms=await tx.get(tenant.collection("members").doc(data.profileUid));
    profile=simulationProfile(ms.data(),data.profileUid);
  }
  // For a seller with sales permission removed, we can report the blocked
  // profile (including count only) without exposing product records.
  if (!profile || (page !== "sales" && profile.role !== "owner")) fail("Perfil não autorizado.");
  const denied = page === "sales" && profile.role === "seller" && !profile.permissions.includes("sales.create");
  if (!denied) assertSimulationProfile(profile,page);
  const cash = page === "sales" ? await tx.get(tenant.collection("cashRegister").doc("current")) : null;
  const settings = simulationSettings(realSettings,cash?.data(),now);
  if(page==="transport"){
    const dataset=availableTransportSimulationDatasets(settings).find(item=>item.id===data.dataset);
    if(!dataset)fail("Cadastro não habilitado para simulação deste estabelecimento.");
    // Uma coleção selecionada, não uma cópia abrangente do banco ou do RH.
    const records=await tx.get(tenant.collection("transportData").doc(dataset.id).collection("records").limit(TRANSPORT_SIMULATION_LIMIT+1));
    if(records.size>TRANSPORT_SIMULATION_LIMIT)fail("Cadastro acima de 2.000 registros. A cópia completa não foi carregada.","resource-exhausted");
    const rows=records.docs.map(doc=>directKey?directTransportRow(dataset,doc,directKey):transportSimulationRecord(dataset,doc.data(),doc.id));
    if(JSON.stringify(rows).length>750000)fail("Cópia acima do limite seguro.","resource-exhausted");
    return {page,profile,settings:{name:settings.name},dataset:dataset.id,rows,revision:Number(realSettings.workspaceRevision)||0,capturedAt:now,expiresAt};
  }
  const query = tenant.collection("products").limit(SIMULATION_PRODUCT_LIMIT+1);
  const records = await tx.get(query);
  if (records.size > SIMULATION_PRODUCT_LIMIT) fail("Catálogo acima de 2.000 registros. A simulação completa não foi carregada.", "resource-exhausted");
  const { products, counts } = simulationCatalog(records.docs,settings,profile);
  const enabled = settings.enabledModules.includes(page);
  return { page, profile, settings, products:denied || !enabled ? [] : products, counts,
    denied:denied || !enabled, revision:Number(realSettings.workspaceRevision)||0,
    capturedAt:now, expiresAt };
}
