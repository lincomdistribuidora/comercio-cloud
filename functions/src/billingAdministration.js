import {getFirestore,FieldValue} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import {onCall,HttpsError} from "firebase-functions/v2/https";
import {onSchedule} from "firebase-functions/v2/scheduler";
import {isPlatformOperator} from "./domain/platformOperator.js";
import {billingLifecycleStatus,normalizeBillingCancellation,usageCostCents} from "./domain/billingLifecycle.js";
const REGION="southamerica-east1",fail=(code,message)=>{throw new HttpsError(code,message);};
const asDate=v=>v?.toDate?v.toDate():v?.seconds?new Date(v.seconds*1000):v?new Date(v):null;
export async function runTestPartnerTrialCycle(db=getFirestore(),now=new Date()){
 const tests=await db.collection("partners").where("type","==","internal_test").limit(500).get();let canceled=0;
 for(const partner of tests.docs){
  const data=partner.data(),trial=data.testTrial||{};if(trial.status!=="active"||!trial.expiresAt)continue;
  const state=billingLifecycleStatus({trialType:"partner_test",trialExpiresAt:trial.expiresAt},now.getTime());
  if(state.status==="canceled"&&data.status!=="inactive_unpaid"){
   const batch=db.batch();batch.set(partner.ref,{status:"inactive_unpaid",testTrial:{...trial,status:"expired",cancelReason:"test_trial_expired",canceledAt:FieldValue.serverTimestamp()},updatedAt:FieldValue.serverTimestamp()},{merge:true});
   if(data.code)batch.set(db.collection("partnerInvites").doc(data.code),{status:"inactive_unpaid",updatedAt:FieldValue.serverTimestamp()},{merge:true});await batch.commit();canceled++;
  }
 }
 return {evaluated:tests.size,canceled,processedAt:now.toISOString()};
}
export const partnerTestTrialCycle=onSchedule({schedule:"0 3 * * *",timeZone:"America/Sao_Paulo",region:REGION,retryCount:3},async()=>{console.info("partnerTestTrialCycle completed",await runTestPartnerTrialCycle());});
export async function runBillingCycle(db=getFirestore(),now=new Date()){
 const previousMonthDate=new Date(now.getTime()-86400000),previousMonth=previousMonthDate.toISOString().slice(0,7);
 const pricingSnap=await db.doc("platformSettings/usagePricing").get(),rates=pricingSnap.data()?.rates||{};
 const pricedFields=["functionCalls","firestoreReads","firestoreWrites","metaCalls","responseBytes"];
 const pricingComplete=pricedFields.every(field=>Number.isSafeInteger(rates[field])&&rates[field]>=0);
 let evaluated=0,pending=0,canceled=0,cursor=null;const canceledOwners=new Set();
 do{
  let query=db.collection("tenants").orderBy("__name__").limit(400);if(cursor)query=query.startAfter(cursor);
  const snapshot=await query.get();if(snapshot.empty)break;const writes=[];
  for(const doc of snapshot.docs){
   const data=doc.data(),billing=data.billing||data.subscription||{};
   const usageSnap=await doc.ref.collection("usageMonths").doc(previousMonth).get();
   if(usageSnap.exists){const totals=usageSnap.data()||{};writes.push({ref:doc.ref.collection("usageAssessments").doc(previousMonth),data:{month:previousMonth,totals,rates,estimatedCostCents:pricingComplete?usageCostCents(totals,rates):null,status:pricingComplete?"pending_review":"pending_pricing",assessedAt:FieldValue.serverTimestamp(),source:"monthly_automatic_assessment",partial:true}});}
   if((data.plan||"free")==="free"&&billing.trialType!=="partner_test")continue;
   const state=billingLifecycleStatus(billing,now.getTime());evaluated++;if(state.status==="pending")pending++;
   if(state.status==="canceled"&&billing.status!=="canceled"){
    const ownerUid=data.ownerUid||"";
    if(!ownerUid||!canceledOwners.has(ownerUid)){
     if(ownerUid)canceledOwners.add(ownerUid);
     const accountDocs=ownerUid?await db.collection("tenants").where("ownerUid","==",ownerUid).get():{docs:[doc]};
     for(const accountDoc of accountDocs.docs){
      const accountBilling=accountDoc.data().billing||accountDoc.data().subscription||{};
      writes.push({ref:accountDoc.ref,data:{billing:{...accountBilling,status:"canceled",cancelReason:state.cancelReason,canceledAt:FieldValue.serverTimestamp(),accessDisabledAt:FieldValue.serverTimestamp(),renewalsEnabled:false},billingStatus:"canceled",accessStatus:"disabled",sponsorVisibility:"inactive",updatedAt:FieldValue.serverTimestamp()}});
      writes.push({ref:db.collection("partnerReferrals").doc(accountDoc.id),data:{status:"inactive_unpaid",inactiveReason:state.cancelReason,updatedAt:FieldValue.serverTimestamp()}});
     }
     canceled++;
    }
   }else if(state.status==="pending"&&billing.status!=="pending")writes.push({ref:doc.ref,data:{billing:{...billing,status:"pending",daysOverdue:state.daysOverdue,cancelAt:state.cancelAt||null},billingStatus:"pending",updatedAt:FieldValue.serverTimestamp()}});
   else if(state.status==="active"&&billing.status==="pending")writes.push({ref:doc.ref,data:{billing:{...billing,status:"active",daysOverdue:0,cancelAt:FieldValue.delete()},billingStatus:"active",accessStatus:"active",updatedAt:FieldValue.serverTimestamp()}});
  }
  for(let i=0;i<writes.length;i+=450){const batch=db.batch();for(const item of writes.slice(i,i+450))batch.set(item.ref,item.data,{merge:true});await batch.commit();}
  cursor=snapshot.docs[snapshot.docs.length-1];if(snapshot.size<400)break;
 }while(true);
 const tests=await db.collection("partners").where("type","==","internal_test").limit(500).get();
 for(const partner of tests.docs){
  const data=partner.data(),trial=data.testTrial||{};if(trial.status!=="active"||!trial.expiresAt)continue;
  const state=billingLifecycleStatus({trialType:"partner_test",trialExpiresAt:trial.expiresAt},now.getTime());
  if(state.status==="canceled"&&data.status!=="inactive_unpaid"){
   const batch=db.batch();batch.set(partner.ref,{status:"inactive_unpaid",testTrial:{...trial,status:"expired",cancelReason:"test_trial_expired",canceledAt:FieldValue.serverTimestamp()},updatedAt:FieldValue.serverTimestamp()},{merge:true});
   if(data.code)batch.set(db.collection("partnerInvites").doc(data.code),{status:"inactive_unpaid",updatedAt:FieldValue.serverTimestamp()},{merge:true});await batch.commit();canceled++;
  }
 }
 return {evaluated,pending,canceled,processedAt:now.toISOString()};
}
export const billingCycle=onSchedule({schedule:"0 2 1 * *",timeZone:"America/Sao_Paulo",region:REGION,retryCount:3},async()=>{console.info("billingCycle completed",await runBillingCycle());});
export const billingAdministration=onCall({region:REGION},async req=>{
 if(!req.auth)fail("unauthenticated","Entre na sua conta.");const admin=isPlatformOperator(req.auth.token),db=getFirestore(),action=req.data?.action;
 if(action==="cancel"){
  const tid=req.data?.tenantId;if(typeof tid!=="string"||!tid||tid.includes("/"))fail("invalid-argument","Estabelecimento inválido.");
  const ref=db.doc("tenants/"+tid),[tenant,member]=await Promise.all([ref.get(),ref.collection("members").doc(req.auth.uid).get()]);
  if(!tenant.exists)fail("not-found","Estabelecimento não encontrado.");
  if(!admin&&!(member.data()?.active===true&&member.data()?.role==="owner"))fail("permission-denied","Somente o proprietário pode cancelar o serviço.");
  const billing=tenant.get("billing")||tenant.get("subscription")||{},paidThrough=asDate(billing.paidThrough||billing.currentPeriodEnd||billing.dueAt);
  const cancellation=normalizeBillingCancellation({requestedAt:new Date().toISOString(),paidThrough:paidThrough?.toISOString()||null,actorUid:req.auth.uid});
  const ownerUid=tenant.get("ownerUid")||"";
  const accountDocs=ownerUid?await db.collection("tenants").where("ownerUid","==",ownerUid).get():{docs:[tenant]};
  for(let i=0;i<accountDocs.docs.length;i+=400){
   const batch=db.batch();
   for(const accountDoc of accountDocs.docs.slice(i,i+400)){
    const accountBilling=accountDoc.data().billing||accountDoc.data().subscription||{};
    batch.set(accountDoc.ref,{billing:{...accountBilling,...cancellation,requestedAt:FieldValue.serverTimestamp()},billingStatus:"canceled_by_customer",sponsorVisibility:"inactive",updatedAt:FieldValue.serverTimestamp()},{merge:true});
    batch.set(db.collection("partnerReferrals").doc(accountDoc.id),{status:"canceled_by_customer",canceledAt:FieldValue.serverTimestamp()},{merge:true});
   }
   await batch.commit();
  }
  return {canceled:true,status:"canceled_by_customer",affectedEstablishments:accountDocs.docs.length,accessUntil:cancellation.accessUntil};
 }
 if(!admin)fail("permission-denied","Acesso exclusivo do administrador da plataforma.");
 if(action==="run_cycle")return runBillingCycle(db,new Date(req.data?.now||Date.now()));
 if(action==="simulate_test_payment"){
  if(process.env.FUNCTIONS_EMULATOR!=="true")fail("failed-precondition","A simulação de pagamento só funciona no Firebase Emulator.");
  const uid=req.data?.partnerUid;if(typeof uid!=="string"||!uid||uid.includes("/"))fail("invalid-argument","Parceiro inválido.");
  const ref=db.collection("partners").doc(uid),snap=await ref.get();if(!snap.exists||snap.get("type")!=="internal_test")fail("not-found","Parceiro de teste não encontrado.");
  const startedAt=new Date(),expiresAt=new Date(startedAt.getTime()+86400000);
  await ref.set({status:"active",testTrial:{amountCents:100,status:"active",startsAt:startedAt,expiresAt,graceDays:3,simulatedInEmulator:true},updatedAt:FieldValue.serverTimestamp()},{merge:true});
  const code=snap.get("code");if(code)await db.collection("partnerInvites").doc(code).set({status:"active"},{merge:true});
  return {activated:true,startsAt:startedAt.toISOString(),expiresAt:expiresAt.toISOString(),simulated:true};
 }
 if(action==="create_test_partner"){
  const email=typeof req.data?.email==="string"?req.data.email.trim().toLowerCase():"";if(!email||email.length>254)fail("invalid-argument","Informe o e-mail do parceiro.");
  const user=await getAuth().getUserByEmail(email).catch(()=>null);if(!user)fail("not-found","Crie primeiro o usuário e confirme o e-mail.");
  const code=db.collection("partnerInvites").doc().id;
  await Promise.all([
   db.collection("partners").doc(user.uid).set({type:"internal_test",code,contact:{name:"Teste",phone:""},testTrial:{amountCents:100,status:"pending_payment",startsAt:null,expiresAt:null,graceDays:3},status:"pending_payment",createdBy:req.auth.uid,createdAt:FieldValue.serverTimestamp()},{merge:true}),
   db.collection("partnerInvites").doc(code).set({uid:user.uid,contact:{name:"Teste",phone:""},status:"pending_payment",createdAt:FieldValue.serverTimestamp()},{merge:true})
  ]);
  return {created:true,partnerUid:user.uid,status:"pending_payment",amountCents:100,message:"O prazo de 1 dia começa somente após confirmação do pagamento de R$ 1,00."};
 }
 if(action==="get"){
  const [pricing,partners,limits]=await Promise.all([db.doc("platformSettings/modulePricing").get(),db.collection("partners").where("type","==","internal_test").limit(100).get(),db.doc("platformSettings/accountLimits").get()]);
  return {modulePricing:pricing.data()||{modules:{},allModulesOpen:true},accountLimits:limits.data()||{maxEstablishments:1000},testPartners:partners.docs.map(d=>({uid:d.id,status:d.get("status")||"pending_payment",contact:d.get("contact")||{},testTrial:d.get("testTrial")||{}}))};
 }
 if(action==="save_account_limits"){
  const maxEstablishments=req.data?.maxEstablishments;
  if(!Number.isSafeInteger(maxEstablishments)||maxEstablishments<1||maxEstablishments>10000)fail("invalid-argument","O limite deve ficar entre 1 e 10.000 estabelecimentos por conta.");
  await db.doc("platformSettings/accountLimits").set({maxEstablishments,updatedBy:req.auth.uid,updatedAt:FieldValue.serverTimestamp()},{merge:true});
  return {saved:true,maxEstablishments};
 }
 if(action==="save_module_pricing"){
  const modules=req.data?.modules;if(!modules||typeof modules!=="object"||Array.isArray(modules)||Object.keys(modules).length>100)fail("invalid-argument","Catálogo de módulos inválido.");
  const safe={};for(const [id,item] of Object.entries(modules)){if(!/^[a-z][a-z0-9_]{1,50}$/.test(id)||!item||!Number.isSafeInteger(item.monthlyCents)||item.monthlyCents<0||item.monthlyCents>10000000||typeof item.enabled!=="boolean")fail("invalid-argument","Confira os preços e a disponibilidade dos módulos.");safe[id]={monthlyCents:item.monthlyCents,enabled:item.enabled};}
  await db.doc("platformSettings/modulePricing").set({modules:safe,allModulesOpen:true,updatedBy:req.auth.uid,updatedAt:FieldValue.serverTimestamp()},{merge:true});return {saved:true,modules:safe};
 }
 if(action==="assess_usage"||action==="usage_cost"){
  const tid=req.data?.tenantId,month=req.data?.month||new Date().toISOString().slice(0,7);if(typeof tid!=="string"||!tid||tid.includes("/")||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail("invalid-argument","Empresa ou competência inválida.");
  const tenant=db.doc("tenants/"+tid),[tenantSnap,usage,rates]=await Promise.all([tenant.get(),db.doc("tenants/"+tid+"/usageMonths/"+month).get(),db.doc("platformSettings/usagePricing").get()]);
  if(!tenantSnap.exists)fail("not-found","Empresa não encontrada.");const totals=usage.data()||{},configured=rates.data()?.rates||{},pricedFields=["functionCalls","firestoreReads","firestoreWrites","metaCalls","responseBytes"],pricingComplete=pricedFields.every(field=>Number.isSafeInteger(configured[field])&&configured[field]>=0),estimatedCostCents=pricingComplete?usageCostCents(totals,configured):null;
  if(action==="assess_usage"){const status=pricingComplete?"pending_review":"pending_pricing";await tenant.collection("usageAssessments").doc(month).set({month,totals,rates:configured,estimatedCostCents,status,assessedBy:req.auth.uid,assessedAt:FieldValue.serverTimestamp(),source:"instrumented_usage",partial:true},{merge:true});return {saved:true,month,estimatedCostCents,status,partial:true};}
  return {tenantId:tid,month,totals,estimatedCostCents,rates:configured,pricingComplete,partial:true,note:"Estimativa operacional; não substitui a fatura do Google Cloud nem a conciliação do provedor."};
 }
 fail("invalid-argument","Ação administrativa desconhecida.");
});
