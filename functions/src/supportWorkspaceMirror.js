import { createHmac } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { effectiveModulesForSettings } from "./domain/industryCatalog.js";
import { tenantSectors } from "./domain/tenantSectors.js";
import { sellerRecord, sellerSettings, sellerCollectionAllowed } from "./domain/sellerWorkspaceAccess.js";
import { canViewSale } from "./domain/saleAccess.js";
import { cashRequired, cashAvailability } from "./domain/cashPolicy.js";

const MAX_ROWS=5000, MAX_BYTES=8*1024*1024;
const fail=(message,code="resource-exhausted")=>{throw new HttpsError(code,message);};
const alias=(key,value)=>"mirror_"+createHmac("sha256",key).update(String(value)).digest("hex").slice(0,24);
const allowed=(member,permission)=>member.role==="owner"||member.permissions?.includes(permission);
const publicKeys=new Set(["publicSite","website","storefront"]);
// The snapshot is operational, not an account export. Never return credentials,
// private authentication/integration material, binary files or personal identifiers.
const secret=/password|credential|secret|token|privateKey|apiKey|voiceProfile|voiceConsent|resume|bankAccount|pixKey|accessKey|refreshKey|authorization|signature|documentFile|attachment|mediaId|storagePath|photoId|imageId|logoId/i;
const privateField=/(email|phone|cpf|birthDate|dateOfBirth|address|contact|whatsapp|username|telephone|mobile|salary|personalData)$|^(rg|document|notes|employeeName|customerName|sellerName|actorName|ownerName|brokerName)$/i;
export function mirrorSanitize(value,key,ids,publicData=false){
  if(value==null||typeof value==="boolean"||typeof value==="number")return value;
  if(typeof value==="string")return ids.get(value)||value;
  if(value instanceof Date)return value.toISOString();
  if(typeof value?.toDate==="function")return value.toDate().toISOString();
  if(Buffer.isBuffer(value)||ArrayBuffer.isView(value))return null;
  if(Array.isArray(value))return value.map(v=>mirrorSanitize(v,key,ids,publicData));
  if(typeof value!=="object")return null;
  return Object.fromEntries(Object.entries(value).filter(([k])=>!secret.test(k)&&(publicData||!privateField.test(k))&&!["__proto__","constructor","prototype"].includes(k)).map(([k,v])=>[k,mirrorSanitize(v,key,ids,publicData||publicKeys.has(k))]));
}
async function rows(tx,ref){
  const result=await tx.get(ref.limit(MAX_ROWS+1));
  if(result.size>MAX_ROWS)fail("A cópia completa excede 5.000 registros em um cadastro. Nenhuma cópia parcial foi aberta.");
  return result.docs.map(d=>({...d.data(),id:d.id}));
}
export function mirrorCollectionNames(settings,member){
  const enabled=new Set(effectiveModulesForSettings(settings)),has=(...ids)=>ids.some(id=>enabled.has(id));
  const names=[];
  if(has("products","stock","sales"))names.push("products");
  if(has("sales"))names.push("sales");
  if(settings.tablesEnabled===true&&has("sales"))names.push("tables");
  if(has("stock"))names.push("movements");
  if(has("customers"))names.push("customers");
  if(has("suppliers"))names.push("suppliers");
  if(member.role==="owner")names.push("audit");
  if(has("team","transport_staff")&&(allowed(member,"employees.manage")||allowed(member,"transport.staff")))names.push("employees");
  if(has("property_management")&&allowed(member,"properties.manage"))names.push("properties");
  if(has("employee_vouchers")&&(member.role==="owner"||member.voucherEnabled||member.voucherHistoryEnabled))names.push("employeeLedger");
  if(has("finance","expenses")&&allowed(member,"finance.manage"))names.push("entries","customerLedger","suppliers");
  if(has("services"))names.push("serviceVisits");
  if(has("loyalty"))names.push("loyaltyVisits");
  if(has("appointments"))names.push("appointments");
  if(has("purchases")&&allowed(member,"stock.adjust"))names.push("receipts");
  if(has("menus")&&allowed(member,"website.manage"))names.push("menus");
  return [...new Set(names)].filter(name=>sellerCollectionAllowed(member,name));
}
const profile=(row,key,i)=>({uid:alias(key,row.id),role:row.role,permissions:Array.isArray(row.permissions)?row.permissions:[],simulationIndex:i+1,name:"Perfil "+(i+1),active:true,voucherEnabled:row.voucherEnabled===true,voucherHistoryEnabled:row.voucherHistoryEnabled===true});

export async function readWorkspaceMirror({tx,tenant,settings,session,profileUid,now,profilesOnly}){
  const members=(await rows(tx,tenant.collection("members"))).filter(m=>m.active===true);
  members.sort((a,b)=>(b.role==="owner")-(a.role==="owner")||a.id.localeCompare(b.id));
  const key=session.aliasKey;
  const profiles=members.map((m,i)=>profile(m,key,i));
  if(profilesOnly)return {profiles};
  const index=profiles.findIndex(p=>p.uid===profileUid);
  if(index<0)fail("Perfil ativo não encontrado.","permission-denied");
  const real=members[index], member=profiles[index], owner=profiles.find(p=>p.role==="owner");
  if(!owner)fail("Proprietário indisponível.","failed-precondition");
  const ids=new Map(members.map(m=>[m.id,alias(key,m.id)]));
  ids.set(tenant.id,alias(key,tenant.id));ids.set(settings.ownerUid,owner.uid);
  const tid=ids.get(tenant.id), enabled=effectiveModulesForSettings(settings);
  const ownerRole=real.role==="owner";
  const copySettings=mirrorSanitize(sellerSettings(real,{...settings,sectors:tenantSectors(settings),enabledModules:enabled,moduleSelectionVersion:2,cashRegisterRequired:cashRequired(settings)}),key,ids);
  const names=mirrorCollectionNames(settings,real);
  const data=Object.fromEntries(await Promise.all(names.map(async name=>{
    let query=tenant.collection(name);
    if((name==="properties"&&!ownerRole)||(name==="customers"&&real.role==="broker"))query=query.where("brokerUid","==",real.id);
    if(name==="employeeLedger"&&!ownerRole)query=query.where("employeeUid","==",real.id);
    const records=await rows(tx,query);
    return [name,records.filter(r=>name!=="sales"||canViewSale(real,settings,r,real.id)).map(r=>{
      const safe=mirrorSanitize(sellerRecord(real,name,r,r.id),key,ids);
      if(name==="employees"){safe.uid=ids.get(r.uid||r.id)||alias(key,r.uid||r.id);safe.id=ids.get(r.id)||safe.uid;safe.name="Colaborador "+safe.uid.slice(-6);safe.email=safe.uid+"@example.invalid";}
      if(name==="audit")return Object.fromEntries(Object.entries(safe).filter(([key])=>["id","action","date","createdAt","actorUid","uid","entityId","targetId","kind"].includes(key)));
      if(name==="customers")safe.name="Cliente "+alias(key,r.id).slice(-6);
      return safe;
    })];
  })));
  const special={};
  const has=id=>enabled.includes(id);
  if(has("cash_sessions")||has("sales")){
    const cash=(await tx.get(tenant.collection("cashRegister").doc("current"))).data();
    copySettings.cashRegisterStatus={...cashAvailability(cash,new Date(now)),policyVersion:settings.cashPolicyVersion||0};
    if(allowed(real,"finance.manage")){
      special.cash=mirrorSanitize(cash||null,key,ids);
      special.cashHistory=mirrorSanitize(await rows(tx,tenant.collection("cashRegisterHistory")),key,ids);
    }
  }
  if(has("quality")&&ownerRole)special.quality=mirrorSanitize((await tx.get(tenant.collection("quality").doc("managementSystem"))).data()||null,key,ids);
  if(has("recruitment")&&allowed(real,"recruitment.manage")){
    const ref=tenant.collection("private").doc("recruitment");
    const raw=(await tx.get(ref)).data()||{};
    special.recruitment=mirrorSanitize(raw,key,ids);
    special.applications={};
    for(const job of raw.jobs||[]){
      const apps=await rows(tx,ref.collection("jobs").doc(job.id).collection("applications"));
      special.applications[job.id]=mirrorSanitize(apps.map(a=>({...a,name:"Candidato "+alias(key,a.id).slice(-6)})),key,ids);
    }
  }
  if(has("communication")){
    const channels=await rows(tx,tenant.collection("communicationChannels"));
    const employeeId=real.storeAccessUid||real.id;
    special.channels=mirrorSanitize(channels.filter(c=>ownerRole||c.employeeUids?.includes(employeeId)),key,ids);
    // Message bodies are private correspondence; the channel configuration is mirrored.
  }
  if(has("transport")){
    const hasAny=(...modules)=>modules.some(has);
    const permit=(...permissions)=>permissions.some(p=>allowed(real,p));
    const readable={
      departments:has("transport_traffic_admin")&&permit("transport.admin"),
      lines:hasAny("transport_planning","transport_scheduling","transport_traffic_ops","transport_driver_portal","transport_collector_portal")&&permit("transport.plan","transport.shifts","transport.operations"),
      dayTypes:hasAny("transport_planning","transport_scheduling")&&permit("transport.plan","transport.shifts"),
      lineVersions:has("transport_planning")&&permit("transport.plan"),
      vehicleTypes:hasAny("transport_fleet","transport_scheduling","transport_traffic_ops")&&permit("transport.fleet","transport.shifts","transport.operations"),
      vehicles:hasAny("transport_fleet","transport_scheduling","transport_traffic_ops","maintenance")&&permit("transport.fleet","transport.shifts","transport.operations","transport.maintenance"),
      employees:permit("transport.staff","employees.manage","transport.shifts","transport.operations","transport.attendance"),
      shifts:permit("transport.shifts","transport.operations","transport.attendance"),
      operations:permit("transport.operations"),attendance:permit("transport.attendance"),
      settings:permit("transport.admin","transport.operations"),
      scaleModels:has("transport_scheduling")&&permit("transport.shifts"),
      scaleConfiguration:has("transport_scheduling")&&permit("transport.shifts"),
      workRules:hasAny("transport_planning","transport_scheduling")&&permit("transport.plan","transport.shifts"),
      itineraries:has("transport_planning")&&permit("transport.plan"),
      operationalConfiguration:permit("transport.admin","transport.operations"),
    };
    const records={};
    const self=["driver","collector"].includes(real.role);
    const root=kind=>tenant.collection("transportData").doc(kind).collection("records");
    let ownIds=[];
    if(self&&readable.employees&&real.email){
      const own=await rows(tx,root("employees").where("email","==",real.email));ownIds=own.map(x=>x.id);records.employees=own;
    }
    for(const kind of Object.keys(readable).filter(k=>readable[k])){
      if(self&&["employees","shifts","attendance","operations"].includes(kind)){
        if(kind==="shifts"||kind==="attendance")records[kind]=(await Promise.all(ownIds.map(id=>rows(tx,root(kind).where("employeeId","==",id))))).flat();
        continue;
      }
      records[kind]=await rows(tx,root(kind));
    }
    for(const row of records.employees||[]){row.name="Colaborador "+alias(key,row.id).slice(-6);}
    for(const row of records.shifts||[])if(row.employeeName)row.employeeName="Colaborador";
    special.transport=mirrorSanitize(records,key,ids);
    special.scaleRecords={};
    for(const model of records.scaleModels||[]){
      const ref=root("scaleModels").doc(model.id);
      special.scaleRecords[model.id]=mirrorSanitize(Object.fromEntries(await Promise.all(["tables","duties","extras","assignments"].map(async kind=>[kind,await rows(tx,ref.collection(kind))]))),key,ids);
    }
  }
  if(ownerRole)data.usage=mirrorSanitize((await tx.get(tenant.collection("metrics").doc("usage"))).data()||{},key,ids);
  data.settings=copySettings;
  data.revision=Number(settings.workspaceRevision)||0;
  const plan=settings.plan||settings.billing?.plan||settings.subscription?.plan||"free";
  const membership={id:tid,name:settings.name,plan,member,companyId:tid, parentTenantId:null,
    accountSlug:settings.accountSlug||"conta-simulada",storeSlug:settings.storeSlug||"loja-simulada"};
  const result={format:"orbita-workspace-mirror-v1",capturedAt:now,revision:data.revision,user:{uid:member.uid,name:member.name,email:"",platformAdmin:false,orbitaEmployee:member.role!=="owner"},membership,owner,data,special};
  if(Buffer.byteLength(JSON.stringify(result))>MAX_BYTES)fail("A cópia completa excede 8 MB. Nenhuma cópia parcial foi aberta.");
  return result;
}
