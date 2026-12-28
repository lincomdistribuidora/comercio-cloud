import {randomUUID} from "node:crypto";
import {HttpsError} from "firebase-functions/v2/https";
import {FieldPath,FieldValue,getFirestore} from "firebase-admin/firestore";
import {DEFAULT_OPER_CONFIG,prepareOperationalConfig,prepareOperation,prepareVideo,prepareLegal,operationIssues,caseIssues} from "./domain/transportOperationalRules.js";
import {requireIssues} from "./domain/transportValidation.js";
const actions=new Set(["operGetConfig","operSaveConfig","operList","operSave","operHistory"]);
export const isTransportOperationalAction=a=>actions.has(a);
const root=(ref,k)=>ref.collection("transportData").doc(k).collection("records");
const fail=(msg,code="invalid-argument")=>{throw new HttpsError(code,msg);};
const safeId=v=>{if(typeof v!=="string"||!(/^[A-Za-z0-9_-]{1,128}$/).test(v))fail("Identificador inválido.");return v;};
const validate=fn=>{try{return fn();}catch(e){fail(e.message);}};
export async function handleTransportOperational({action,data,tenantRef,uid,member,enabledModules,hasPermission,db=getFirestore()}){
 const explicit=p=>member.role==="owner"||member.permissions?.includes(p);
 const self=["driver","collector"].includes(member.role),inspector=member.role==="inspector";
 const admin=!self&&!inspector&&enabledModules.has("transport_traffic_admin")&&hasPermission("transport.admin");
 const operations=!self&&(enabledModules.has("transport_traffic_ops")||enabledModules.has("transport_inspector_portal"))&&hasPermission("transport.operations");
 const video=enabledModules.has("transport_video")&&explicit("transport.video"),request=enabledModules.has("transport_video")&&explicit("transport.video.request");
 const legal=enabledModules.has("transport_legal")&&explicit("transport.legal");
 const fleet=!self&&enabledModules.has("transport_fleet")&&hasPermission("transport.fleet");
 const configRef=root(tenantRef,"operationalConfiguration").doc("config");
 if(action==="operGetConfig"){if(!admin&&!operations&&!video&&!request&&!legal&&!fleet)fail("Sem permissão.","permission-denied");const s=await configRef.get();return {record:s.exists?s.data():DEFAULT_OPER_CONFIG};}
 if(action==="operSaveConfig"){
  if(!admin)fail("Configuração exclusiva da administração do tráfego.","permission-denied");
  const record=validate(()=>prepareOperationalConfig(data.record));return db.runTransaction(async tx=>{const prev=await tx.get(configRef),v=prev.data()?.version||0;if(prev.exists)tx.set(configRef.collection("history").doc(String(v)),prev.data());tx.set(configRef,{...record,version:v+1,updatedBy:uid,updatedAt:FieldValue.serverTimestamp()});return {ok:true};});
 }
 const kind=data.kind;if(!["traffic","video","legal"].includes(kind))fail("Módulo inválido.");
 if(kind==="traffic"&&!operations||kind==="video"&&!video&&!request||kind==="legal"&&!legal)fail("Sem permissão neste módulo.","permission-denied");
 const records=root(tenantRef,{traffic:"operationEvents",video:"videoRequests",legal:"legalCases"}[kind]),ownOnly=kind==="video"&&!video;
 if(action==="operList"){
  let q=records;
  if(kind==="traffic"){if(!/^\d{4}-\d{2}-\d{2}$/.test(data.date||""))fail("Informe a data da operação.");q=q.where("serviceDate","==",data.date);}
  if(ownOnly)q=q.where("createdBy","==",uid);
  q=q.orderBy(FieldPath.documentId());if(data.cursor)q=q.startAfter(safeId(data.cursor));
  const docs=(await q.limit(101).get()).docs,rows=docs.slice(0,100);
  return {rows:rows.map(d=>{const r={...d.data(),id:d.id};if(ownOnly)delete r.evidenceRef;return r;}),nextCursor:docs.length>100?rows.at(-1).id:""};
 }
 if(action==="operHistory"){
  if(ownOnly)fail("Histórico interno restrito à equipe de videomonitoramento.","permission-denied");
  const ref=records.doc(safeId(data.id)),snap=await ref.get();if(!snap.exists||ownOnly&&snap.data().createdBy!==uid)fail("Registro não encontrado.","not-found");
  const docs=(await ref.collection("history").orderBy(FieldPath.documentId(),"desc").limit(50).get()).docs;return {rows:docs.map(d=>({...d.data(),id:d.id}))};
 }
 if(action!=="operSave")fail("Ação inválida.");
 const id=data.id?safeId(data.id):randomUUID(),ref=records.doc(id);
 return db.runTransaction(async tx=>{
  const [prev,cfg]=await Promise.all([tx.get(ref),tx.get(configRef)]),old=prev.data(),config=cfg.exists?cfg.data():DEFAULT_OPER_CONFIG;
  if(data.id&&!prev.exists)fail("Registro não encontrado.","not-found");
  if(ownOnly&&prev.exists)fail("Solicitante não pode alterar o atendimento.","permission-denied");
  if(kind==="traffic"&&inspector&&(data.record?.kind!=="inspection"||old&&old.kind!=="inspection"))fail("Fiscal pode registrar somente fiscalizações.","permission-denied");
  const record=validate(()=>kind==="traffic"?prepareOperation(data.record):kind==="video"?prepareVideo(ownOnly?{...data.record,requester:member.name||member.email||uid}:data.record,config,old,video):prepareLegal(data.record,config,old));
  const issues=validate(()=>requireIssues(kind==="traffic"?operationIssues(record,config):caseIssues(kind,record,config)));
  if(old&&Number(data.version)!==old.version)fail("Registro alterado por outro usuário. Atualize antes de salvar.","aborted");
  if(old)tx.set(ref.collection("history").doc(String(old.version).padStart(10,"0")),{...old,replacedBy:uid,replacedAt:FieldValue.serverTimestamp()});
  tx.set(ref,{...record,createdBy:old?.createdBy||uid,createdAt:old?.createdAt||FieldValue.serverTimestamp(),updatedBy:uid,updatedAt:FieldValue.serverTimestamp(),version:(old?.version||0)+1});
  return {id,ok:true,issues};
 });
}
