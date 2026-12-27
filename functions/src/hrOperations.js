import { createHash } from "node:crypto";
import { normalizeCpf } from "./domain/peopleDevelopment.js";
import { validRecruitmentId } from "./domain/recruitment.js";
import { ORG_LEVELS, IMPORT_BATCH_SIZE, MAX_HR_PROFILES, MAX_HR_ATTENDANCE,
  defaultOrganization, validateOrganization, registerOrganizationPath, normalizePayrollRow,
  validateAttendance, linkedInMonth, validateMonth, calculateHrReport, monthRange, matchesOrganization,
  validateAgendaRange } from "./domain/hrAnalytics.js";

export const HR_ACTIONS = Object.freeze(["hrOrganizationGet","hrOrganizationSave","hrImportPeople",
  "hrImportAttendance","hrAttendanceList","hrAttendanceDelete","hrReport","hrAgenda","hrAgendaReindex"]);
export const personKey = (tenantId,cpf) => createHash("sha256").update(tenantId+":people:"+cpf).digest("hex");
const attendanceKey = (personId,month) => personId+"_"+month;
export const organizationRef = ref=>ref.collection("settings").doc("organization");
export const organizationData = snap => snap.exists ? validateOrganization(snap.data()) : defaultOrganization();
const record = snap=>({...snap.data(),id:snap.id});
export const normalizeError = error => error?.message || "Dados inválidos.";
export function writeOrganization(tx,ref,config,meter) {
  if(Buffer.byteLength(JSON.stringify(config))>650000)throw Error("Estrutura muito extensa. Reduza as combinações de lotação.");
  tx.set(ref,config);meter.firestoreWrites++;
}
const hasDue = event => event && ["planned","in_progress"].includes(event.status);
const hasReview = event => event?.status!=="canceled" && Boolean(event?.followUpDate);
export function syncAgenda(tx,ref,meter,personId,eventId,event,prior=null) {
  const agenda=ref.collection("agenda");
  const metric=ref.collection("developmentMetrics").doc(personId+"_"+eventId);
  if(event){tx.set(metric,{personId,eventId,type:event.type,status:event.status,date:event.completedOn||event.date});meter.firestoreWrites++;}
  else if(prior){tx.delete(metric);meter.firestoreWrites++;}
  for (const [kind,active,wasActive,date] of [
    ["event",hasDue(event),hasDue(prior),event?.date],
    ["review",hasReview(event),hasReview(prior),event?.followUpDate],
  ]) {
    const item=agenda.doc(personId+"_"+eventId+"_"+kind);
    if(active){
      tx.set(item,{personId,eventId,kind,date,type:event.type,title:event.title,responsible:event.responsible,status:event.status});
      meter.firestoreWrites++;
    }else if(wasActive){tx.delete(item);meter.firestoreWrites++;}
  }
}
const importMode=(value,fail)=>["skip","update"].includes(value)?value:fail("Modo de importação inválido.");
const importRows=(value,fail)=>{
  if(!Array.isArray(value)||!value.length||value.length>IMPORT_BATCH_SIZE)fail("Envie até "+IMPORT_BATCH_SIZE+" linhas por lote.");
  return value;
};
const rowNumber=(row,index)=>Number.isSafeInteger(row?.line)&&row.line>=2?row.line:index+2;

export async function handleHrOperations(db,params,context) {
  const {tenantId,uid,ref,meter,fail,authorize}=context;
  const people=ref.collection("people"),attendance=ref.collection("attendance"),orgRef=organizationRef(ref);
  const action=params.action;
  const validation=fn=>{try{return fn();}catch(error){return fail(normalizeError(error));}};
  const get=async(tx,doc)=>{
    const snap=await tx.get(doc);meter.firestoreReads+=Math.max(1,snap.size||0);return snap;
  };
  const id=value=>validRecruitmentId(value)?value:fail("Identificador inválido.");
  const requirePerson=snap=>{if(!snap.exists)fail("Ficha do colaborador não encontrada.","not-found");return record(snap);};
  const bounded=async(tx,query,max,label)=>{
    const snap=await get(tx,query.limit(max+1));
    if(snap.size>max)fail(label+" excede o limite desta consulta. Reduza o período ou entre em contato com o suporte.","resource-exhausted");
    return snap.docs.map(record);
  };
  const readOnly=["hrOrganizationGet","hrAttendanceList","hrReport","hrAgenda"].includes(action);
  const transaction=async tx=>{
    await authorize(tx);
    if(action==="hrOrganizationGet")return {organization:organizationData(await get(tx,orgRef))};
    if(action==="hrOrganizationSave"){
      const config=validation(()=>validateOrganization(params.organization));
      // A edição da configuração não remove opções ainda utilizadas pelas fichas.
      await get(tx,orgRef);
      const profiles=await bounded(tx,people,MAX_HR_PROFILES,"O cadastro de pessoas");
      validation(()=>{for(const person of profiles)registerOrganizationPath(config,person);writeOrganization(tx,orgRef,config,meter);});
      return {organization:config};
    }
    if(action==="hrImportPeople"){
      const mode=importMode(params.mode,fail),rows=importRows(params.rows,fail);
      const config=organizationData(await get(tx,orgRef));
      const seen=new Set(), errors=[], items=[];
      for(const [index,row] of rows.entries()){
        const line=rowNumber(row,index);
        try{
          const cpf=normalizeCpf(row?.person?.cpf);
          if(seen.has(cpf))throw Error("CPF repetido neste lote.");
          seen.add(cpf);items.push({line,raw:row.person,key:personKey(tenantId,cpf)});
        }catch(error){errors.push({line,message:normalizeError(error)});}
      }
      const snapshots=await Promise.all(items.map(item=>get(tx,people.doc(item.key))));
      let created=0,updated=0,skipped=0;
      const writes=[];
      const initialSize=config.paths.length;
      const now=new Date().toISOString();
      for(const [index,item] of items.entries()){
        const prior=snapshots[index];
        if(prior.exists&&mode==="skip"){skipped++;continue;}
        try{
          const value=normalizePayrollRow(item.raw,prior.data()||{});
          const path=registerOrganizationPath(config,value);
          const person={...value,...path,source:prior.data()?.source||{type:"payroll"},createdBy:prior.data()?.createdBy||uid,
            createdAt:prior.data()?.createdAt||now,updatedBy:uid,updatedAt:now};
          writes.push({ref:prior.ref,person,existing:prior.exists});
          if(prior.exists)updated++;else created++;
        }catch(error){errors.push({line:item.line,message:normalizeError(error)});}
      }
      if(config.paths.length!==initialSize)validation(()=>writeOrganization(tx,orgRef,config,meter));
      for(const item of writes){if(item.existing)tx.set(item.ref,item.person);else tx.create(item.ref,item.person);meter.firestoreWrites++;}
      return {created,updated,skipped,errors,...(config.paths.length!==initialSize?{organization:config}:{})};
    }
    if(action==="hrImportAttendance"){
      const mode=importMode(params.mode,fail),rows=importRows(params.rows,fail);
      const seen=new Set(),items=[],errors=[];
      for(const [index,row] of rows.entries()){
        const line=rowNumber(row,index);
        try{
          const cpf=normalizeCpf(row?.cpf);
          const data=validateAttendance(row);
          const personId=personKey(tenantId,cpf),key=attendanceKey(personId,data.month);
          if(seen.has(key))throw Error("CPF e competência repetidos neste lote.");
          seen.add(key);items.push({line,personId,key,data});
        }catch(error){errors.push({line,message:normalizeError(error)});}
      }
      const snapshots=await Promise.all(items.map(async item=>Promise.all([get(tx,people.doc(item.personId)),get(tx,attendance.doc(item.key))])));
      let created=0,updated=0,skipped=0;
      const now=new Date().toISOString();
      for(const [index,item] of items.entries()){
        const [person,prior]=snapshots[index];
        if(!person.exists||!linkedInMonth(person.data(),item.data.month)){errors.push({line:item.line,message:"CPF sem vínculo cadastrado nesta competência."});continue;}
        if(prior.exists&&mode==="skip"){skipped++;continue;}
        const data={...item.data,personId:item.personId,createdAt:prior.data()?.createdAt||now,createdBy:prior.data()?.createdBy||uid,updatedAt:now,updatedBy:uid};
        if(prior.exists){tx.set(prior.ref,data);updated++;}else{tx.create(prior.ref,data);created++;}
        meter.firestoreWrites++;
      }
      return {created,updated,skipped,errors};
    }
    if(action==="hrAttendanceList"){
      const person=requirePerson(await get(tx,people.doc(id(params.personId))));
      const rows=await bounded(tx,attendance.where("personId","==",person.id),240,"O histórico de jornada");
      return {rows:rows.sort((a,b)=>b.month.localeCompare(a.month))};
    }
    if(action==="hrAttendanceDelete"){
      const person=requirePerson(await get(tx,people.doc(id(params.personId))));
      const month=validation(()=>validateMonth(params.month));
      tx.delete(attendance.doc(attendanceKey(person.id,month)));meter.firestoreWrites++;
      return {ok:true};
    }
    if(action==="hrReport"||action==="hrAgenda"){
      const organization=organizationData(await get(tx,orgRef));
      const filters=Object.fromEntries(ORG_LEVELS.map(level=>[level,typeof params.filters?.[level]==="string"?params.filters[level].slice(0,120):""]));
      // Uma leitura por ficha, sem currículos, histórico detalhado ou dados de outros tenants.
      const profiles=await bounded(tx,people,MAX_HR_PROFILES,"O cadastro de pessoas");
      validation(()=>{for(const person of profiles)registerOrganizationPath(organization,person);});
      if(action==="hrReport"){
        const {start,end}=validation(()=>monthRange(params.start,params.end));
        const rows=await bounded(tx,attendance.where("month",">=",start).where("month","<=",end),MAX_HR_ATTENDANCE,"O volume de jornadas");
        const range=monthRange(start,end);
        const development=await bounded(tx,ref.collection("developmentMetrics").where("date",">=",range.first).where("date","<=",range.last),MAX_HR_ATTENDANCE,"O volume de desenvolvimento");
        const report=validation(()=>calculateHrReport(profiles,rows,{start,end,groupBy:params.groupBy,filters,development}));
        return {...report,organization};
      }
      const {start,end}=validation(()=>validateAgendaRange(params.start,params.end));
      const agenda=await bounded(tx,ref.collection("agenda").where("date",">=",start).where("date","<=",end),5000,"A agenda");
      const byPerson=new Map(profiles.filter(person=>matchesOrganization(person,filters)).map(person=>[person.id,person]));
      const rows=agenda.filter(item=>byPerson.has(item.personId)).map(item=>{
        const person=byPerson.get(item.personId);
        return {...item,name:person.name,role:person.role,...Object.fromEntries(ORG_LEVELS.map(level=>[level,person[level]||""]))};
      }).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,"pt-BR"));
      return {rows,organization};
    }
    if(action==="hrAgendaReindex"){
      const person=requirePerson(await get(tx,people.doc(id(params.personId))));
      const history=people.doc(person.id).collection("development");
      let query=history.orderBy("date","desc").limit(151);
      if(params.cursor){
        const cursor=await get(tx,history.doc(id(params.cursor)));
        if(!cursor.exists)fail("Atualize a ficha para continuar.","failed-precondition");
        query=query.startAfter(cursor);
      }
      const snap=await get(tx,query),docs=snap.docs.slice(0,150);
      for(const doc of docs)syncAgenda(tx,ref,meter,person.id,doc.id,doc.data());
      return {indexed:docs.length,nextCursor:snap.size>150?docs.at(-1).id:null};
    }
    fail("Operação inválida.");
  };
  return db.runTransaction(transaction,readOnly?{readOnly:true}:undefined);
}
