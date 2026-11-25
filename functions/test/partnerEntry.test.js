import test from "node:test";
import assert from "node:assert/strict";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { accountEntry, partnerReport, partnerPublicCatalog } from "../src/index.js";

test("entrada identifica cadastro sem criar usuário e limita tentativas", async () => {
  const db = getFirestore(), auth = getAuth();
  const original = {collection:db.collection, runTransaction:db.runTransaction, getUserByEmail:auth.getUserByEmail};
  let saved = {}, queried = [];
  db.collection = name => {assert.equal(name,"authEntryLimits"); return {doc:key => {assert.match(key,/^[a-f0-9]{64}$/); return {};}};};
  db.runTransaction = fn => fn({get:async()=>({get:key=>saved[key]}),set:(_ref,data)=>{saved=data;}});
  auth.getUserByEmail = async email => {queried.push(email); if(email === "new@example.com") throw {code:"auth/user-not-found"}; if(email === "error@example.com") throw Error("backend unavailable"); return {uid:"existing"};};
  const request = email => ({data:{email},rawRequest:{ip:"127.0.0.1"}});
  try {
    assert.deepEqual(await accountEntry.run(request(" EXISTING@example.com ")), {exists:true});
    assert.deepEqual(await accountEntry.run(request("new@example.com")), {exists:false});
    await assert.rejects(accountEntry.run(request("error@example.com")), {code:"unavailable"});
    await assert.rejects(accountEntry.run(request("invalid")), {code:"invalid-argument"});
    assert.equal(queried[0],"existing@example.com");
    saved.count=20;
    await assert.rejects(accountEntry.run(request("new@example.com")), {code:"resource-exhausted"});
  } finally {Object.assign(db,{collection:original.collection,runTransaction:original.runTransaction}); auth.getUserByEmail=original.getUserByEmail;}
});

test("relatório usa UID autenticado e rejeita visitante ou excesso de registros", async () => {
  await assert.rejects(partnerReport.run({data:{}}), {code:"unauthenticated"});
  const db=getFirestore(), original=db.collection;
  let size=1;
  db.collection = name => name === "partners" ? {doc:uid=>{
    assert.equal(uid,"partner-a"); return {get:async()=>({exists:true,get:()=>null})};
  }} : {where:(field,op,uid)=>{
    assert.equal(field,"partnerUid"); assert.equal(op,"=="); assert.equal(uid,"partner-a");
    return {limit:n=>{assert.equal(n,501);return {get:async()=>({size,docs:[{id:"shop-a",get:field=>field==="status"?"pending":null}]})};}};
  }};
  try {
    const report = await partnerReport.run({auth:{uid:"partner-a"},data:{uid:"partner-b"}});
    assert.equal(report.referrals[0].id,"shop-a");
    assert.equal(report.financialStatus,"not-integrated");
    size=501;
    await assert.rejects(partnerReport.run({auth:{uid:"partner-a"}}),{code:"resource-exhausted"});
  } finally {db.collection=original;}
});


test("catálogo público retorna somente conteúdo publicado do parceiro", async () => {
  const db = getFirestore(), original = db.collection;
  const code = "ABCDEFGHIJKLMNOPQRST";
  let published = true;\n  let showPhone = false;
  db.collection = name => {
    if (name === "partnerInvites") return {doc:key => {
      assert.equal(key, code);
      return {get:async()=>({exists:true,get:field=>field==="uid" ? "partner-a" : null})};
    }};
    if (name === "partners") return {doc:uid => {
      assert.equal(uid,"partner-a");
      return {get:async()=>({exists:true,get:field => field==="catalog"
        ? {published,headline:"Conheça a Órbita",description:"Soluções para sua empresa",items:["sales"],showPhone}
        : field==="contact" ? {name:"Parceiro Teste",phone:"+5527999999999"} : null})};
    }};
    throw new Error("Coleção inesperada: " + name);
  };
  try {
    const result = await partnerPublicCatalog.run({data:{code}});
    assert.equal(result.name,"Parceiro Teste");
    assert.equal(result.headline,"Conheça a Órbita");
    assert.deepEqual(result.items,["sales"]);\n    assert.equal(result.phone,"");\n    showPhone = true;\n    const withPhone = await partnerPublicCatalog.run({data:{code}});\n    assert.equal(withPhone.phone,"+5527999999999");
    published = false;
    await assert.rejects(partnerPublicCatalog.run({data:{code}}),{code:"not-found"});
  } finally { db.collection = original; }
});
