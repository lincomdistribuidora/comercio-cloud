import { randomUUID } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { SIMULATION_PAGES, simulationSettings } from "./domain/supportSimulation.js";
import { readWorkspaceMirror } from "./supportWorkspaceMirror.js";
import { readSimulationSnapshot } from "./supportSimulation.js";

export const DIRECT_SIMULATION_MINUTES=30;
export const DIRECT_SIMULATION_ACTIONS=["simulationDirectStart","simulationDirectRead","simulationDirectProfiles","simulationDirectLoad","simulationDirectClose","simulationDirectWorkspaceProfiles","simulationDirectWorkspaceLoad"];
const validId=value=>typeof value==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const fail=(message,code="permission-denied")=>{throw new HttpsError(code,message);};
const pagesFor=settings=>SIMULATION_PAGES.filter(page=>settings.enabledModules.includes(page));

/** Internal operator laboratory. Not a support grant and not impersonation.
 * Every operation is checked against the verified platform operator and the
 * session's owner/tenant; successful reads audit only metadata in a separate
 * collection. No tenant or support ticket writes are possible here. */
export async function handleDirectSimulation(db,req,admin){
  if(!admin||!req.auth?.uid)fail("Somente a administração pode iniciar uma simulação interna.");
  const {action,tenantId,sessionId}=req.data||{}, actorUid=req.auth.uid;
  if(!DIRECT_SIMULATION_ACTIONS.includes(action)||!validId(tenantId))fail("Ação ou estabelecimento inválido.","invalid-argument");
  if(action!=="simulationDirectStart"&&!validId(sessionId))fail("Sessão inválida.","invalid-argument");
  const ref=db.collection("platformSimulationSessions").doc(action==="simulationDirectStart"?randomUUID():sessionId);
  return db.runTransaction(async tx=>{
    const now=Date.now();
    let session;
    if(action!=="simulationDirectStart"){
      session=(await tx.get(ref)).data();
      if(!session||session.actorUid!==actorUid||session.tenantId!==tenantId)fail("Sessão de simulação não pertence a este operador ou estabelecimento.");
      if(action==="simulationDirectClose"){
        if(session.status==="active")tx.update(ref,{status:"closed",closedAt:now});
        return {tenantId,sessionId:ref.id,closed:true};
      }
      if(session.status!=="active"||!validId(session.aliasKey)||!Number.isFinite(session.expiresAt)||session.expiresAt<=now)
        fail("A sessão de simulação expirou ou foi encerrada.","failed-precondition");
    }
    const tenant=db.doc("tenants/"+tenantId),realSettings=(await tx.get(tenant)).data();
    if(!realSettings||realSettings.archived)fail("Estabelecimento indisponível.","not-found");
    if(!validId(realSettings.ownerUid))fail("Proprietário do estabelecimento não identificado.","failed-precondition");
    const owner=(await tx.get(tenant.collection("members").doc(realSettings.ownerUid))).data();
    if(owner?.active!==true||owner.role!=="owner")fail("O proprietário precisa ter vínculo ativo.","failed-precondition");
    const pages=pagesFor(simulationSettings(realSettings,null,now));
    if(action==="simulationDirectStart"){
      const expiresAt=now+DIRECT_SIMULATION_MINUTES*60000;
      tx.create(ref,{actorUid,tenantId,status:"active",startedAt:now,expiresAt,aliasKey:randomUUID(),mode:"internal"});
      return {sessionId:ref.id,tenantId,pages,expiresAt,serverNow:now};
    }
    const meta={sessionId:ref.id,tenantId,pages,expiresAt:session.expiresAt,serverNow:now};
    if(action==="simulationDirectRead")return meta;
    if(action==="simulationDirectWorkspaceProfiles"||action==="simulationDirectWorkspaceLoad"){
      const result=await readWorkspaceMirror({tx,tenant,settings:realSettings,session,now,profileUid:req.data.profileUid,profilesOnly:action==="simulationDirectWorkspaceProfiles"});
      tx.create(ref.collection("events").doc(randomUUID()),{actorUid,tenantId,action,at:now});
      return {...result,...meta};
    }
    if(!pages.includes(req.data.page))fail("Módulo não habilitado para simulação.");
    const data={action:action==="simulationDirectProfiles"?"assistSimulationProfiles":"assistSimulationLoad",
      page:req.data.page,profileUid:req.data.profileUid,dataset:req.data.dataset};
    const result=await readSimulationSnapshot({tx,tenant,realSettings,data,now,expiresAt:session.expiresAt,directKey:session.aliasKey});
    // Alias key remains server-only. No copy, personal name or record payload in audit.
    tx.create(ref.collection("events").doc(randomUUID()),{actorUid,tenantId,action,page:data.page,
      ...(data.page==="transport"&&action==="simulationDirectLoad"?{dataset:result.dataset}:{}),at:now});
    return {...result,...meta};
  });
}
