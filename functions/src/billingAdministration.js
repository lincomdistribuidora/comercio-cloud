import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { billingLifecycleStatus, normalizeBillingCancellation, usageCostCents } from "./domain/billingLifecycle.js";
const REGION="southamerica-east1";
const fail=(code,message)=>{throw new HttpsError(code,message);};
const asDate=v=>v?.toDate?v.toDate():v?.seconds?new Date(v.seconds*1000):v?new Date(v):null;
export async function runBillingCycle(db=getFirestore(),now=new Date()){
 const snapshot=await db.collection("tenants").limit(500).get(); let evaluated=0,pending=0,canceled=0;
 const writes=[];
 for(const doc of snapshot.docs){
  const data=doc.data(),billing=data.billing||data.subscription||{};
  if((data.plan||"free")==="free"&&billing.trialType!=="partner_test")continue;
  const state=billingLifecycleStatus(billing,now.getTime()); evaluated++;
  if(state.status==="pending")pending++;
  if(state.status==="canceled"&&billing.status!=="canceled"){
   canceled++;
   writes.push({ref:doc.ref,data:{billing:{...billing,status:"canceled",cancelReason:state.cancelReason,canceledAt:FieldValue.serverTimestamp(),accessDisabledAt:FieldValue.serverTimestamp(),renewalsEnabled:false},billingStatus:"canceled",accessStatus:"disabled",sponsorVisibility:"inactive",updatedAt:FieldValue.serverTimestamp()}});
   writes.push({ref:db.collection("partnerReferrals").doc(doc.id),data:{status:"inactive_unpaid",inactiveReason:state.cancelReason,updatedAt:FieldValue.serverTimestamp()}});
  }else if(state.status==="pending"&&billing.status!=="pending"){
   writes.push({ref:doc.ref,data:{billing:{...billing,status:"pending",daysOverdue:state.daysOverdue,cancelAt:state.cancelAt||null},billingStatus:"pending",updatedAt:FieldValue.serverTimestamp()}});
  }else if(state.status==="active"&&billing.status==="pending"){
   writes.push({ref:doc.ref,data:{billing:{...billing,status:"active",daysOverdue:0,cancelAt:FieldValue.delete()},billingStatus:"active",accessStatus:"active",updatedAt:FieldValue.serverTimestamp()}});
  }
 }
 for(let i=0;i<writes.length;i+=450){const batch=db.batch();for(const w of writes.slice(i,i+450))batch.set(w.ref,w.data,{merge:true});await batch.commit();}
 return {evaluated,pending,canceled,processedAt:now.toISOString()};
}
export const billingCycle=onSchedule({schedule:"0 2 1 * *",timeZone:"America/Sao_Paulo",region:REGION,retryCount:3},async()=>{const result=await runBillingCycle();console.info("billingCycle completed",result);});
export const billingAdministration=onCall({region:REGION},async req=>{
 if(!req.auth)fail("unauthenticated","Entre na sua conta.");
 const admin=isPlatformOperator(req.auth.token),db=getFirestore(),action=req.data?.action;
 if(action==="cancel"){
  const tid=req.data?.tenantId;if(typeof tid!=="string"||!tid||tid.includes("/"))fail("invalid-argument","Estabelecimento inválido.");
  const ref=db.doc("tenants/"+tid),[tenant,member]=await Promise.all([ref.get(),ref.collection("members").doc(req.auth.uid).get()]);
  if(!tenant.exists)fail("not-found","Estabelecimento não encontrado.");
  if(!admin&&!(member.data()?.active===true&&member.data()?.role==="owner"))fail("permission-denied","Somente o proprietário pode cancelar o serviço.");
  const billing=tenant.get("billing")||tenant.get("subscription")||{},paidThrough=asDate(billing.dueAt);
  const cancellation=normalizeBillingCancellation({requestedAt:new Date().toISOString(),paidThrough:paidThrough?.toISOString()||null,actorUid:req.auth.uid});
  await ref.set({billing:{...billing,...cancellation,requestedAt:FieldValue.serverTimestamp()},billingStatus:"canceled_by_customer",sponsorVisibility:"inactive",updatedAt:FieldValue.serverTimestamp()},{merge:true});
  await db.collection("partnerReferrals").doc(tid).set({status:"canceled_by_customer",canceledAt:FieldValue.serverTimestamp()},{merge:true});
  return {canceled:true,status:"canceled_by_customer",accessUntil:cancellation.accessUntil};
 }
 if(!admin)fail("permission-denied","Acesso exclusivo do administrador da plataforma.");
 if(action==="run_cycle")return runBillingCycle(db,new Date(req.data?.now||Date.now()));
 if(action==="create_test_partner"){
  const email=typeof req.data?.email==="string"?req.data.email.trim().toLowerCase():"";
  if(!email||email.length>254)fail("invalid-argument","Informe o e-mail do parceiro.");
  const user=await getAuth().getUserByEmail(email).catch(()=>null);if(!user)fail("not-found","Crie primeiro o usuário e confirme o e-mail.");
  await db.collection("partners").doc(user.uid).set({type:"internal_test",code:"TESTE-"+user.uid.slice(0,8).toUpperCase(),contact:{name:"Teste",phone:""},testTrial:{amountCents:100,status:"pending_payment",startsAt:null,expiresAt:null,graceDays:3},status:"pending_payment",createdBy:req.auth.uid,createdAt:FieldValue.serverTimestamp()},{merge:true});
  return {created:true,partnerUid:user.uid,status:"pending_payment",amountCents:100,message:"O prazo de 1 dia começa somente após confirmação do pagamento de R$ 1,00."};
 }
 if(action==="get"){
  const [pricing,partners]=await Promise.all([db.doc("platformSettings/modulePricing").get(),db.collection("partners").where("type","==","internal_test").limit(100).get()]);
  return {modulePricing:pricing.data()||{modules:{},allModulesOpen:true},testPartners:partners.docs.map(d=>({uid:d.id,...d.data()}))};
 }
 if(action==="save_module_pricing"){
  const modules=req.data?.modules;if(!modules||typeof modules!=="object"||Array.isArray(modules)||Object.keys(modules).length>100)fail("invalid-argument","Catálogo de módulos inválido.");
  const safe={};for(const [id,item] of Object.entries(modules)){if(!/^[a-z][a-z0-9_]{1,50}$/.test(id)||!item||!Number.isSafeInteger(item.monthlyCents)||item.monthlyCents<0||item.monthlyCents>10000000||typeof item.enabled!=="boolean")fail("invalid-argument","Confira os preços e a disponibilidade dos módulos.");safe[id]={monthlyCents:item.monthlyCents,enabled:item.enabled};}
  await db.doc("platformSettings/modulePricing").set({modules:safe,allModulesOpen:true,updatedBy:req.auth.uid,updatedAt:FieldValue.serverTimestamp()},{merge:true});return {saved:true,modules:safe};
 }
 if(action==="usage_cost"){
  const tid=req.data?.tenantId,month=req.data?.month||new Date().toISOString().slice(0,7);if(typeof tid!=="string"||tid.includes("/")||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail("invalid-argument","Empresa ou competência inválida.");
  const [usage,rates]=await Promise.all([db.doc("tenants/"+tid+"/usageMonths/"+month).get(),db.doc("platformSettings/usagePricing").get()]);
  const totals=usage.data()||{},configured=rates.data()?.rates||{};return {tenantId:tid,month,totals,estimatedCostCents:usageCostCents(totals,configured),rates:configured,partial:true,note:"Estimativa operacional; não substitui a fatura do Google Cloud nem a conciliação do provedor."};
 }
 fail("invalid-argument","Ação administrativa desconhecida.");
});
