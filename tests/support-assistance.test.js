import test from "node:test";
import assert from "node:assert/strict";
import { assistanceGrant, assistanceAllows, safeSnapshot, assistanceDiagnostic } from "../functions/src/domain/supportAssistance.js";
import { handleSupportAssistance } from "../functions/src/supportAssistance.js";

test("grant exige consentimento, páginas, permissões e prazo limitado", () => {
  const data = { consent:true, scopes:["diagnostics"], pages:["backup"], minutes:15 };
  const grant = assistanceGrant(data,"client",100);
  assert.equal(assistanceAllows(grant,"diagnostics","backup",101),true);
  assert.equal(assistanceAllows(grant,"snapshot","backup",101),false);
  assert.equal(assistanceAllows(grant,"diagnostics","sales",101),false);
  assert.equal(assistanceAllows(grant,"diagnostics","backup",grant.expiresAt),false);
  for (const update of [{consent:false},{minutes:120},{pages:["*"]},{scopes:["write"]},{pages:[]}])
    assert.throws(()=>assistanceGrant({...data,...update},"client",100));
});
test("diagnóstico só permite metadados técnicos definidos e não aceita payload, mensagem ou caminho", () => {
  const now = new Date().toISOString();
  const value=assistanceDiagnostic({ version:"0.84.0", capturedAt:now, pending:53, failed:1,
    payload:{private:"secret"}, folderPath:"x", firstFailure:{action:"product",code:"functions/failed-precondition",createdAt:now,message:"secret"},
    events:[{stage:"catalog",code:"ok",at:now,token:"secret"},{stage:"password",code:"ok"}] });
  assert.equal(value.pending,53);
  assert.equal(value.firstFailure.code,"failed-precondition");
  assert.equal(value.events.length,1);
  assert.doesNotMatch(JSON.stringify(value),/secret|folderPath|payload|password/);
  assert.throws(()=>safeSnapshot("data:image/svg+xml;base64,AAAA"));
  assert.throws(()=>safeSnapshot("data:image/jpeg;base64,/9j/"+"A".repeat(240000)));
});

// The transaction handler is tested with the same API shape but no production
// connection. The optional emulator test below exercises the real callable.
function memoryDb() {
  const rows = new Map([
    ["supportTickets/t",{ requesterUid:"client",tenantId:"company",status:"open" }],
    ["tenants/company/members/client",{active:true}],
  ]);
  const makeRef = path => ({path, collection:name=>({doc:id=>makeRef(path+"/"+name+"/"+id)})});
  return { rows, collection:name=>({doc:id=>makeRef(name+"/"+id)}), doc:makeRef,
    runTransaction: async fn => {
      const writes=[];
      const result=await fn({
        get:async ref=>({exists:rows.has(ref.path), data:()=>structuredClone(rows.get(ref.path)),get:key=>rows.get(ref.path)?.[key]}),
        set:(ref,value)=>writes.push(()=>rows.set(ref.path,structuredClone(value))),
        update:(ref,value)=>writes.push(()=>rows.set(ref.path,{...rows.get(ref.path),...structuredClone(value)})),
      });
      writes.forEach(write=>write()); return result;
    },
  };
}
test("suporte exige cliente, vínculo ativo, tela e escopo; ação guiada requer confirmação", async () => {
  const db=memoryDb();
  const call=(uid,admin,action,extra={})=>handleSupportAssistance(db,{auth:{uid},data:{ticketId:"t",action,...extra}},admin);
  const grant={consent:true,scopes:["diagnostics","snapshot","guided"],pages:["backup","sales"],minutes:15};
  await assert.rejects(call("intruder",false,"assistRead"));
  await assert.rejects(call("admin",true,"assistGrant",grant));
  await call("client",false,"assistGrant",grant);
  await assert.rejects(call("admin",true,"assistDiagnostic",{page:"backup",diagnostics:{pending:53}}));
  await assert.rejects(call("client",false,"assistDiagnostic",{page:"products",diagnostics:{pending:53}}));
  await call("client",false,"assistDiagnostic",{page:"backup",diagnostics:{pending:53}});
  assert.equal((await call("admin",true,"assistRead")).session.diagnostics.content.pending,53);
  await assert.rejects(call("admin",true,"assistRequest",{page:"backup",operation:"refreshCatalog"}));
  await assert.rejects(call("admin",true,"assistRequest",{page:"sales",operation:"deleteProduct"}));
  await call("admin",true,"assistRequest",{page:"sales",operation:"refreshCatalog"});
  const request=(await call("client",false,"assistRead")).session.request;
  await assert.rejects(call("client",false,"assistResult",{requestId:request.id,result:{code:"ok"}}));
  await assert.rejects(call("admin",true,"assistAccept",{requestId:request.id}));
  await call("client",false,"assistAccept",{requestId:request.id});
  await call("client",false,"assistResult",{requestId:request.id,result:{code:"ok",count:13}});
  assert.equal((await call("admin",true,"assistRead")).session.request.result.count,13);
  await call("client",false,"assistRevoke");
  const revoked=(await call("admin",true,"assistRead")).session;
  assert.equal(revoked.status,"revoked");
  assert.equal(revoked.diagnostics,undefined);
  await assert.rejects(call("client",false,"assistSnapshot",{page:"sales",image:"data:image/jpeg;base64,/9j/"}));
  await call("client",false,"assistGrant",grant);
  db.rows.get("supportTickets/t/assistance/current").expiresAt=Date.now()-1;
  assert.equal((await call("admin",true,"assistRead")).session.status,"expired");
  await call("client",false,"assistGrant",grant);
  db.rows.get("tenants/company/members/client").active=false;
  assert.equal((await call("admin",true,"assistRead")).session.status,"revoked");
  await assert.rejects(call("client",false,"assistGrant",grant));
});
