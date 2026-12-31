import { createRequire } from "node:module";
import assert from "node:assert/strict";

export const project = "demo-orbita-e2e";
export const tenant = "e2e_company";
export const otherTenant = "e2e_other_company";
export const ticket = "e2e_support_ticket";
export const password = "Orbita-local-e2e-only-2026!";
export const accounts = {
  admin:{uid:"e2e_admin",email:"yuri.takeo.miyazaki@gmail.com",name:"Admin E2E"},
  owner:{uid:"e2e_owner",email:"owner@example.test",name:"Proprietário E2E"},
  seller:{uid:"e2e_seller",email:"seller@example.test",name:"Vendedor E2E"},
  blocked:{uid:"e2e_blocked",email:"blocked@example.test",name:"Vendedor sem permissão"},
  developer:{uid:"e2e_developer",email:"developer@example.test",name:"Desenvolvedor E2E"},
  outsider:{uid:"e2e_outsider",email:"outsider@example.test",name:"Outra empresa"}
};
// Fail closed before importing/initializing the Admin SDK or reading data.
// Dedicated demo project, local ports, no production connection or credentials.
export function emulatorOnly() {
  assert.equal(process.env.GCLOUD_PROJECT,project,"Use npm run quality:e2e (dedicated demo project).");
  for (const [key,port] of [["FIRESTORE_EMULATOR_HOST",8080],["FIREBASE_AUTH_EMULATOR_HOST",9099]]) {
    assert.ok(["localhost:"+port,"127.0.0.1:"+port].includes(process.env[key]),key+" must be local.");
  }
}
export async function adminServices() {
  emulatorOnly();
  const require = createRequire(new URL("../../functions/package.json",import.meta.url));
  const { initializeApp,getApps } = require("firebase-admin/app");
  const { getAuth } = require("firebase-admin/auth");
  const { getFirestore } = require("firebase-admin/firestore");
  const app=getApps().find(app=>app.name==="e2e") || initializeApp({projectId:project},"e2e");
  return { auth:getAuth(app),db:getFirestore(app) };
}
export async function seed() {
  const {db,auth}=await adminServices();
  for (const row of Object.values(accounts)) {
    // Repeated filtered runs within the dedicated emulator are idempotent.
    const existing=await auth.getUser(row.uid).catch(error=>{if(error.code==="auth/user-not-found")return null;throw error;});
    const record={email:row.email,emailVerified:true,password,displayName:row.name};
    if (existing) await auth.updateUser(row.uid,record);
    else await auth.createUser({uid:row.uid,...record});
    // Populate the emulator Google account chooser with the existing UID, not a new account.
    await auth.updateUser(row.uid,{providerToLink:{providerId:"google.com",uid:"google-"+row.uid,email:row.email,displayName:row.name}});
  }
  const batch=db.batch(), now=new Date();
  const settings={name:"Distribuidora E2E",ownerUid:accounts.owner.uid,sector:"distributor",sectors:["distributor"],
    enabledModules:["products","sales","stock","team","communication"],moduleSelectionVersion:2,
    currency:"BRL",plan:"free",salePolicy:"automatic",allowNegativeStock:false,cashRegisterRequired:false,
    onboardingComplete:true,salePageSize:4,saleGroupPageSize:4,workspaceRevision:12,createdAt:now,
    accountSlug:"e2e",storeSlug:"distribuidora"};
  batch.set(db.doc("partners/"+accounts.developer.uid),{code:"e2eDeveloperCode0001",contact:{name:accounts.developer.name,phone:""},profiles:{commercial:false,developer:true},createdAt:now});
  batch.set(db.doc("tenants/"+tenant),settings);
  batch.set(db.doc("tenants/"+otherTenant),{...settings,name:"Empresa isolada",ownerUid:accounts.outsider.uid,storeSlug:"outra"});
  for (const [key,role,tid,permissions] of [
    ["owner","owner",tenant,["products.write","sales.create"]],
    ["seller","seller",tenant,["sales.create"]],
    ["blocked","seller",tenant,[]],
    ["outsider","owner",otherTenant,["products.write","sales.create"]]
  ]) {
    const row=accounts[key];
    batch.set(db.doc("users/"+row.uid+"/tenants/"+tid),{name:tid});
    batch.set(db.doc("tenants/"+tid+"/members/"+row.uid),{uid:row.uid,name:row.name,email:row.email,active:true,role,permissions});
  }
  for (let i=1;i<=24;i++) {
    const id="p"+String(i).padStart(2,"0");
    batch.set(db.doc("tenants/"+tenant+"/products/"+id),{name:"Produto "+String(i).padStart(2,"0"),sku:id,category:"Bebidas",unit:"un",packSize:1,price:600,
      cost:200,stock:i<=4?0:10,archived:i>=23,createdAt:now});
  }
  batch.set(db.doc("tenants/"+otherTenant+"/products/private"),{name:"Produto confidencial da outra empresa",price:100,stock:3});
  batch.set(db.doc("supportTickets/"+ticket),{number:"SUP-E2E",title:"Sincronização E2E",description:"Dados exclusivamente fictícios",requesterUid:accounts.owner.uid,requesterEmail:accounts.owner.email,
    tenantId:tenant,status:"open",priority:"normal",type:"existing_issue",category:"Sincronização",createdAt:now,updatedAt:now,messages:[],history:[]});
  batch.delete(db.doc("supportTickets/"+ticket+"/assistance/current"));
  await batch.commit();
}
