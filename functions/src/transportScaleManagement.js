import {scaleIssues,requireIssues} from "./domain/transportValidation.js";
import { randomUUID } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { FieldPath, FieldValue, getFirestore } from "firebase-admin/firestore";
import { digest } from "./domain/transportPlanningRules.js";
import { DEFAULT_SCALE_CONFIG,prepareScaleConfig,prepareScaleModel,prepareSource,prepareScaleTable,prepareScaleDuty,prepareScaleStaff,intervalsOverlap } from "./domain/transportScaleRules.js";

const ACTIONS=new Set(["scaleListModels","scaleSaveModel","scaleGetConfig","scaleSaveConfig","scaleModelContext","scaleListRecords","scaleSaveRecord","scaleImportTables"]);
export const isTransportScaleAction=action=>ACTIONS.has(action);
const KINDS=new Set(["tables","duties","staff"]);
function fail(message,code="invalid-argument"){throw new HttpsError(code,message);}
function validated(fn,raw,options){try{return fn(raw,options);}catch(error){fail(error.message);}}
function safeId(value,optional=false){if(optional&&(!value))return "";if(typeof value!=="string"||!(/^[A-Za-z0-9_-]{1,128}$/).test(value))fail("Identificador inválido.");return value;}
const root=(ref,kind)=>ref.collection("transportData").doc(kind).collection("records");
const safeText=(v,max)=>typeof v==="string"&&v.length<=max&&!/\p{Cc}/u.test(v)?v.trim():"";
async function page(query,cursor,size){
 let q=query.orderBy(FieldPath.documentId());if(cursor)q=q.startAfter(safeId(cursor));
 const docs=(await q.limit(size+1).get()).docs,rows=docs.slice(0,size);
 return {rows:rows.map(doc=>({...doc.data(),id:doc.id})),nextCursor:docs.length>size?rows.at(-1).id:""};
}
function metadata(uid,old){return {updatedAt:FieldValue.serverTimestamp(),updatedBy:uid,version:(Number(old?.version)||0)+1,...(!old?{createdAt:FieldValue.serverTimestamp(),createdBy:uid}:{})};}
async function dayType(tenantRef,value){
 const snap=await root(tenantRef,"dayTypes").doc(safeId(value)).get();
 if(!snap.exists||snap.data()?.active===false)fail("Selecione um tipo de dia ativo do estabelecimento.");
 return snap.data();
}
function employeeKey(value){return value.employeeCode?"code:"+value.employeeCode:value.employeeId?"id:"+value.employeeId:"";}
export async function handleTransportScale({action,data,tenantRef,uid,member,enabledModules,hasPermission,db=getFirestore()}){
 const canSchedule=enabledModules.has("transport_scheduling")&&hasPermission("transport.shifts")&&!["driver","collector","dispatcher","inspector"].includes(member.role);
 if(!canSchedule)fail("Seu perfil não pode gerenciar modelos de escala.","permission-denied");
 const models=root(tenantRef,"scaleModels"),configRef=root(tenantRef,"scaleConfiguration").doc("config");
 if(action==="scaleListModels")return page(models,data.cursor,50);
 if(action==="scaleGetConfig"){const snap=await configRef.get();return {record:snap.exists?snap.data():DEFAULT_SCALE_CONFIG};}
 if(action==="scaleSaveConfig"){
   if(!hasPermission("transport.admin"))fail("Somente a administração pode alterar as regras de escala.","permission-denied");
   const record=validated(prepareScaleConfig,data.record);
   await Promise.all(record.ranges.map(r=>dayType(tenantRef,r.dayTypeId)));
   return db.runTransaction(async tx=>{
     const prev=await tx.get(configRef),old=prev.exists?prev.data():null;
     if(old)tx.set(configRef.collection("history").doc(String(old.version||1)),{...old,replacedAt:FieldValue.serverTimestamp(),replacedBy:uid});
     tx.set(configRef,{...record,...metadata(uid,old)});return {ok:true};
   });
 }
 if(action==="scaleSaveModel"){
   const record=validated(prepareScaleModel,data.record);
   if(record.validFrom&&record.validTo&&record.validFrom>record.validTo)fail("Fim da vigência anterior ao início.");
   const dt=await dayType(tenantRef,record.dayTypeId);
   const id=safeId(data.id,true)||randomUUID(),ref=models.doc(id);
   return db.runTransaction(async tx=>{
     const snap=await tx.get(ref),old=snap.exists?snap.data():null;
     if(data.id&&!old)fail("Modelo não encontrado.","not-found");
     if(old&&old.dayTypeId!==record.dayTypeId&&old.importReference)fail("Um modelo importado conserva seu tipo de dia. Crie outro modelo para representação diferente.");
     tx.set(ref,{...record,dayTypeCode:dt.code||"",dayTypeName:dt.name||"",...metadata(uid,old)},{merge:true});
     return {ok:true,id};
   });
 }
 const modelId=safeId(data.modelId),modelRef=models.doc(modelId),modelSnap=await modelRef.get();
 if(!modelSnap.exists)fail("Modelo de escala não encontrado neste estabelecimento.","not-found");
 const model=modelSnap.data();
 if(action==="scaleModelContext"){
   const config=await configRef.get();
   let workRule=null;
   // Não devolve salários ou outros dados financeiros aos perfis de escala.
   if(model.validFrom){
     const snapshots=await root(tenantRef,"workRules").where(FieldPath.documentId(),"<=",model.validFrom).orderBy(FieldPath.documentId(),"desc").limit(1).get();
     const r=snapshots.docs[0]?.data();
     if(r)workRule={effectiveDate:r.effectiveDate,normalMinutes:r.normalMinutes,circularTripWeight:r.circularTripWeight,directionTripWeight:r.directionTripWeight,fullThreshold:r.fullThreshold};
   }
   return {model:{...model,id:modelId},config:config.exists?config.data():DEFAULT_SCALE_CONFIG,workRule};
 }
 if(action==="scaleListRecords"){
   if(!KINDS.has(data.kind))fail("Tipo de registro inválido.");
   return page(modelRef.collection(data.kind),data.cursor,data.kind==="tables"?30:100);
 }
 if(model.active===false)fail("O modelo está arquivado. Reative-o antes de alterar.");
 if(action==="scaleImportTables"){
   const source=validated(prepareSource,data.source);
   if(!Array.isArray(data.rows)||!data.rows.length||data.rows.length>10||JSON.stringify(data.rows).length>1000000)fail("Envie até 10 tabelas por lote (máximo 1 MB).");
   const records=modelRef.collection("tables");
   const entries=data.rows.map(raw=>{
     const record=validated(prepareScaleTable,raw,{imported:true}),sourceKey=safeText(raw.sourceKey,800);
     if(!sourceKey)fail("Identificador de origem da tabela inválido.");
     const key=record.identity||sourceKey;
     return {id:"t_"+digest(key),record:{...record,source:{...source,sourceKey},imported:true}};
   });
   if(new Set(entries.map(e=>e.id)).size!==entries.length)fail("Tabelas de origem repetidas no lote.");
   return db.runTransaction(async tx=>{
     const current=await tx.get(modelRef),previous=current.data();
     if(!current.exists||previous.active===false)fail("Modelo indisponível.");
     if(previous.importReference&&(previous.importReference.company!==source.company||previous.importReference.date!==source.date))fail("Este modelo já tem outra empresa ou dia de referência. Crie um novo modelo.");
     const refs=entries.map(e=>records.doc(e.id));
     const [docs,matches]=await Promise.all([Promise.all(refs.map(r=>tx.get(r))),Promise.all(entries.map(e=>e.record.identity?tx.get(records.where("identity","==",e.record.identity).limit(1)):Promise.resolve({docs:[]})))]);
     let created=0,skipped=0,conflicts=0;
     for(let i=0;i<entries.length;i++){
       const existing=docs[i].exists?docs[i]:matches[i].docs[0];
       if(existing){const s=existing.data()?.source;if(s?.sourceKey===entries[i].record.source.sourceKey&&s?.company===source.company&&s?.date===source.date)skipped++;else conflicts++;continue;}
       tx.create(refs[i],{...entries[i].record,...metadata(uid,null)});created++;
     }
     if(!previous.importReference)tx.set(modelRef,{importReference:source,updatedAt:FieldValue.serverTimestamp(),updatedBy:uid},{merge:true});
     return {created,skipped,conflicts};
   });
 }
 if(action!=="scaleSaveRecord"||!KINDS.has(data.kind))fail("Ação de escala inválida.");
 const kind=data.kind,records=modelRef.collection(kind);
 const prepare=kind==="tables"?prepareScaleTable:kind==="duties"?prepareScaleDuty:prepareScaleStaff;
 const record=validated(prepare,data.record);
 if(Buffer.byteLength(JSON.stringify(record))>600000)fail("Registro muito grande; divida a programação em tabelas menores.");
 if(kind!=="tables"&&record.employeeId){
   const snap=await root(tenantRef,"employees").doc(record.employeeId).get();
   if(!snap.exists)fail("Funcionário não encontrado neste estabelecimento.");
   const employee=snap.data();
   if(record.active&&employee.active===false)fail("Funcionário inativo.");
   record.employeeCode=employee.employeeCode||"";record.employeeName=employee.name||"";
 }
 if(kind!=="tables"){
   record.employeeKey=employeeKey(record);
   const config=await configRef.get(),cfg=config.exists?config.data():DEFAULT_SCALE_CONFIG;
   if(record.groupCode&&!cfg.groups.some(g=>g.code===record.groupCode))fail("Selecione um grupo de escala cadastrado.");
   if(kind==="staff"&&record.offTypeCode&&!cfg.offTypes.some(g=>g.code===record.offTypeCode))fail("Selecione um tipo de folga cadastrado.");
 }
 const key=kind==="tables"?record.identity:kind==="duties"?record.codeKey:"";
 const recordId=safeId(data.id,true)||(key?(kind==="tables"?"t_":"d_")+digest(key):randomUUID()),ref=records.doc(recordId);
 return db.runTransaction(async tx=>{
   const [previous,current,duplicates,employeeDuties,linkedTables,linkedDuties]=await Promise.all([
     tx.get(ref),tx.get(modelRef),key?tx.get(records.where(kind==="tables"?"identity":"codeKey","==",key).limit(2)):Promise.resolve({docs:[]}),
     kind==="duties"&&record.active&&record.employeeKey?tx.get(records.where("employeeKey","==",record.employeeKey)):Promise.resolve({docs:[]}),
     kind==="duties"&&record.active?Promise.all(record.tableIds.map(x=>tx.get(modelRef.collection("tables").doc(safeId(x))))):Promise.resolve([]),
     kind==="tables"&&record.active===false?tx.get(modelRef.collection("duties").where("tableIds","array-contains",recordId)):Promise.resolve({docs:[]}),
   ]);
   if(!current.exists||current.data()?.active===false)fail("Modelo indisponível.");
   const currentConfig=await tx.get(configRef),cfg=currentConfig.exists?currentConfig.data():DEFAULT_SCALE_CONFIG;
   let normal=null;
   if(kind==="duties"&&current.data()?.validFrom){
     const wr=await tx.get(root(tenantRef,"workRules").where(FieldPath.documentId(),"<=",current.data().validFrom).orderBy(FieldPath.documentId(),"desc").limit(1));
     normal=wr.docs[0]?.data()?.normalMinutes??null;
   }
   const issues=validated(requireIssues,scaleIssues(kind,record,cfg,current.data(),normal));
   if(linkedTables.some(s=>!s.exists||s.data()?.active===false))fail("A jornada contém tabela inexistente ou arquivada.");
   if(linkedDuties.docs.some(d=>d.data()?.active!==false))fail("A tabela ainda está vinculada a uma jornada ativa; revise a jornada antes de arquivar.");
   const old=previous.exists?previous.data():null;
   if(data.id&&!old)fail("Registro não encontrado.","not-found");
   if(duplicates.docs.some(d=>d.id!==recordId)||(!data.id&&old))fail("Já existe um registro com o mesmo número/tabela nesta escala.");
   if(employeeDuties.docs.some(d=>d.id!==recordId&&d.data().active!==false&&intervalsOverlap(d.data().segments||[],record.segments)))fail("O colaborador já possui outra jornada com horário sobreposto neste modelo.");
   if(old)tx.set(ref.collection("history").doc(String(old.version||1)),{...old,replacedAt:FieldValue.serverTimestamp(),replacedBy:uid});
   tx.set(ref,{...record,...metadata(uid,old)},{merge:true});
   return {ok:true,id:recordId,issues};
 });
}
