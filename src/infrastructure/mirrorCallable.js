import { httpsCallable as firebaseCallable } from "firebase/functions";
import { isMirror, mirrorSnapshot, mirrorData } from "./mirrorSession.js";
import { cashBalances } from "../../functions/src/domain/cashRegister.js";
import { cashBusinessDate, cashDateRange } from "../../functions/src/domain/cashPolicy.js";
import { cashEmployeeReport } from "../../functions/src/domain/cashEmployeeReport.js";
import { paymentChoices } from "../../functions/src/domain/paymentPrices.js";
import { DEFAULT_SCALE_CONFIG } from "../../functions/src/domain/transportScaleRules.js";
import { DEFAULT_OPER_CONFIG } from "../../functions/src/domain/transportOperationalRules.js";

const unsupported=()=>{throw Error("Esta operação ainda não é reproduzida no espelho. Nenhuma solicitação foi enviada ao serviço real.");};
const clone=value=>structuredClone(value);
const saveRow=(rows,record,id=record.id||crypto.randomUUID())=>{
  const index=rows.findIndex(r=>r.id===id);
  const saved={...rows[index],...clone(record),id,updatedAt:new Date().toISOString(),version:(rows[index]?.version||0)+1};
  if(index<0)rows.unshift(saved);else rows[index]=saved;
  return saved;
};
const removeRow=(rows,id)=>{const i=rows.findIndex(r=>r.id===id);if(i>=0)rows.splice(i,1);};
function cash(p,s,data){
  if(s.cash===undefined)throw Error("Sem acesso ao caixa neste perfil.");
  const session=s.cash,labels=Object.fromEntries(paymentChoices([],data.settings).map(r=>[r.id,r.label]));
  Object.assign(labels,session?.labels||{});
  const methods=Object.keys(labels);
  const inRange=r=>{const date=cashBusinessDate(r.closedAt||r.date);return date>=p.from&&date<=p.to;};
  const history=s.cashHistory||=[];
  if(p.operation==="report"){
    cashDateRange(p.from,p.to);
    return {rows:cashEmployeeReport(data.sales,[...history,...(session?.status==="open"?[session]:[])],p.from,p.to,cashBusinessDate).map(r=>({...r,name:data.employees.find(e=>e.uid===r.uid)?.name||r.uid})),labels};
  }
  if(p.operation==="history"){
    cashDateRange(p.from,p.to);
    const rows=history.filter(inRange).sort((a,b)=>String(b.closedAt).localeCompare(String(a.closedAt))),summary={};
    for(const r of rows)for(const id of Object.keys(r.counted||{})){const t=summary[id]||={label:r.labels?.[id]||id,expected:0,counted:0,difference:0};t.expected+=r.balances?.[id]?.expected||0;t.counted+=r.counted[id]||0;t.difference+=r.difference?.[id]||0;}
    return {history:rows.slice(((p.page||1)-1)*20,(p.page||1)*20),summary,total:rows.length,pages:Math.max(1,Math.ceil(rows.length/20))};
  }
  if(p.operation==="open"){
    if(session?.status==="open")throw Error("Já existe um caixa aberto.");
    s.cash={sessionId:p.requestId,status:"open",openedAt:new Date().toISOString(),businessDate:cashBusinessDate(),openedBy:mirrorSnapshot().user.uid,opening:clone(p.opening),labels,movements:[]};
    return {ok:true};
  }
  const entries=session?.status==="open"?data.entries.filter(r=>new Date(r.createdAt||r.date)>=new Date(session.openedAt)&&cashBusinessDate(r.createdAt||r.date)===session.businessDate):[];
  const balances=session?.status==="open"?cashBalances(session.opening,entries,session.movements||[]):{};
  for(const id of methods)balances[id]||={opening:0,income:0,expense:0,deposits:0,withdrawals:0,expected:0};
  if(p.operation==="inspect")return {session,labels,balances,methods};
  if(!session||session.sessionId!==p.sessionId||session.status!=="open")throw Error("O caixa mudou. Atualize a conferência.");
  if(p.operation==="move"){
    if(session.businessDate!==cashBusinessDate()||!methods.includes(p.method)||!Number.isSafeInteger(p.amount)||p.amount<=0||!["deposit","withdrawal"].includes(p.kind)||(p.kind==="withdrawal"&&p.amount>balances[p.method].expected))throw Error("Movimentação inválida.");
    session.movements.push({id:p.requestId,kind:p.kind,method:p.method,amount:p.amount,note:p.note,date:new Date().toISOString(),actorUid:mirrorSnapshot().user.uid});return {ok:true};
  }
  if(p.operation==="close"){
    if(methods.some(id=>!Number.isSafeInteger(p.counted?.[id])||p.expected?.[id]!==balances[id].expected))throw Error("Confira os valores do caixa.");
    s.cash={...session,status:"closed",closedAt:new Date().toISOString(),closedBy:mirrorSnapshot().user.uid,balances,labels,counted:clone(p.counted),difference:Object.fromEntries(methods.map(id=>[id,p.counted[id]-balances[id].expected])),note:p.note||""};history.unshift(s.cash);return {ok:true};
  }
  return unsupported();
}
function transport(p,s){
  const r=s.transport;if(!r)return unsupported();
  const config=(name,defaults)=>r[name]?.[0]||clone(defaults);
  const a=p.action;
  if(a==="list")return {records:r,sharedLines:s.sharedLines||[],employeeCursor:""};
  if(a==="listEmployeesPage")return {rows:r.employees||[],nextCursor:""};
  if(a==="listItineraries")return {rows:(r.itineraries||[]).filter(x=>!p.lineCode||String(x.lineCode).includes(p.lineCode)),nextCursor:""};
  if(a==="listWorkRules")return {rows:r.workRules||[]};
  if(a==="saveWorkRule"&&r.workRules)return saveRow(r.workRules,p.record,p.id);
  if(a==="operGetConfig")return {record:config("operationalConfiguration",DEFAULT_OPER_CONFIG)};
  if(a==="scaleGetConfig")return {record:config("scaleConfiguration",DEFAULT_SCALE_CONFIG)};
  if(a==="scaleListModels")return {rows:r.scaleModels||[],nextCursor:""};
  if(a==="scaleModelContext"){
    const model=r.scaleModels?.find(x=>x.id===p.modelId);if(!model)throw Error("Modelo não encontrado.");
    return {model,config:config("scaleConfiguration",DEFAULT_SCALE_CONFIG),workRule:r.workRules?.find(x=>x.id===model.workRuleId)||null};
  }
  if(a==="scaleListRecords")return {rows:s.scaleRecords?.[p.modelId]?.[p.kind]||[],nextCursor:""};
  if(a==="save"&&Object.hasOwn(r,p.kind))return {ok:true,id:saveRow(r[p.kind],p.record,p.id).id,warnings:[]};
  if(a==="delete"&&Object.hasOwn(r,p.kind)){removeRow(r[p.kind],p.id);return {ok:true};}
  if(a==="scaleSaveConfig"&&r.scaleConfiguration){saveRow(r.scaleConfiguration,p.record,"config");return {ok:true};}
  if(a==="operSaveConfig"&&r.operationalConfiguration){saveRow(r.operationalConfiguration,p.record,"config");return {ok:true};}
  if(a==="scaleSaveModel"&&r.scaleModels){const saved=saveRow(r.scaleModels,p.record||p.model,p.id);return {ok:true,id:saved.id};}
  if(a==="scaleSaveRecord"&&r.scaleModels?.some(x=>x.id===p.modelId)&&["tables","duties","extras","assignments"].includes(p.kind)){
    const rows=((s.scaleRecords||={})[p.modelId]||={})[p.kind]||=[];return {ok:true,id:saveRow(rows,p.record,p.id).id,issues:[]};
  }
  return unsupported();
}
async function local(name,p){
  const snapshot=mirrorSnapshot(),s=snapshot.special,data=mirrorData(),a=p.action,owner=snapshot.membership.member.role==="owner";
  if(p.tenantId&&p.tenantId!==snapshot.membership.id)throw Error("Estabelecimento fora da cópia.");
  if(name==="cashRegister")return cash(p,s,data);
  if(name==="qualityManagement"&&Object.hasOwn(s,"quality")){
    if(a==="save")s.quality=clone(p.profile);
    else if(a!=="get")return unsupported();
    return {profile:s.quality};
  }
  if(name==="recruitment"&&s.recruitment){
    const r=s.recruitment;r.jobs||=[];r.settings||={};
    if(a==="read")return r;
    if(a==="saveSettings"){r.settings=clone(p.settings);return r;}
    if(a==="saveJob"){saveRow(r.jobs,p.job,p.jobId);return r;}
    if(a==="deleteJob"){removeRow(r.jobs,p.jobId);return r;}
    const apps=(s.applications||={})[p.jobId]||=[];
    if(a==="applications")return {applications:apps,nextCursor:null};
    if(a==="status"){const item=apps.find(x=>x.id===p.applicationId);if(item)item.status=p.status;return {ok:true};}
    if(a==="delete"||a==="deleteApplication"){removeRow(apps,p.applicationId);return {ok:true};}
  }
  if(name==="storeCommunication"&&s.channels){
    if(a==="list")return {threads:[...(owner?data.employees.filter(e=>e.active!==false).map(e=>({id:"direct_"+e.uid,name:"Direto · "+e.name})):[]),...s.channels.map(c=>({...c,id:c.id.startsWith("channel_")?c.id:"channel_"+c.id}))],employees:data.employees,owner};
    if(a==="saveChannel"&&owner){saveRow(s.channels,{name:p.name,employeeUids:p.employeeUids},p.channelId?.replace(/^channel_/,""));return {ok:true};}
    const messages=(s.messages||={})[p.threadId]||=[];
    if(a==="read")return {messages};
    if(a==="send"){messages.push({id:crypto.randomUUID(),body:p.body,senderUid:snapshot.user.uid,senderName:snapshot.user.name,createdAt:new Date().toISOString()});return {ok:true};}
  }
  if(name==="transportManagement")return transport(p,s);
  if(name==="transportCommunications"&&s.transport){
    if(a==="list")return {messages:s.transportMessages||[]};
    if(a==="send"){(s.transportMessages||=[]).unshift({...clone(p),id:crypto.randomUUID(),createdAt:new Date().toISOString()});return {ok:true};}
  }
  if(name==="personalPreferences"){
    if(a==="save")s.preferences=clone(p.preferences);
    else if(a==="clear")s.preferences={};
    else if(a!=="get"&&a!=="read")return unsupported();
    return s.preferences||{};
  }
  return unsupported();
}
/** Preserve real callable behavior everywhere outside the isolated workspace. */
export function httpsCallable(functions,name,options){
  if(!isMirror)return firebaseCallable(functions,name,options);
  return async(payload={})=>({data:clone(await local(name,payload))});
}
