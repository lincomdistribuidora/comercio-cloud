import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { ACTIVE_TICKET } from "./domain/supportAssistance.js";

const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const fail = (message,code="permission-denied") => { throw new HttpsError(code,message); };
const requestId = (tenantId,ownerUid) => "sim_"+createHash("sha256").update(JSON.stringify([tenantId,ownerUid])).digest("hex");
function ticketSummary(doc,tenantId,ownerUid) {
  const row=doc.data();
  if(!row || row.tenantId!==tenantId || row.requesterUid!==ownerUid)return null;
  return {id:doc.id, tenantId, requesterUid:ownerUid, number:row.number||doc.id,
    title:typeof row.title==="string"?row.title.slice(0,120):"",status:row.status,
    simulationRequest:row.simulationRequest===true};
}
/** Diretório de suporte por ID: não concede associação, não copia dados do
 * tenant, nem autentica como outro usuário. A solicitação grava só chamado. */
export async function handleSimulationOffice(db,req,admin) {
  if(!admin || !req.auth?.uid)fail("Somente a administração pode consultar clientes para simulação.");
  const {action,tenantId}=req.data||{}, actorUid=req.auth.uid;
  if(!validId(tenantId))fail("Informe o ID exato do estabelecimento.","invalid-argument");
  if(!["simulationLookup","simulationRequest"].includes(action))fail("Ação inválida.","invalid-argument");
  return db.runTransaction(async tx=>{
    const tenant=await tx.get(db.doc("tenants/"+tenantId)), settings=tenant.data();
    if(!settings||settings.archived===true)fail("Estabelecimento não encontrado ou arquivado.","not-found");
    const ownerUid=settings.ownerUid;
    if(!validId(ownerUid))fail("Proprietário do estabelecimento não identificado.","failed-precondition");
    const owner=await tx.get(db.doc("tenants/"+tenantId+"/members/"+ownerUid));
    if(owner.data()?.active!==true||owner.data()?.role!=="owner")fail("O proprietário precisa ter vínculo ativo.","failed-precondition");
    const company={id:tenantId,name:typeof settings.name==="string"?settings.name.slice(0,200):"",own:ownerUid===actorUid};
    if(company.own){
      if(action==="simulationRequest")fail("Use suas empresas de teste para a própria organização.","failed-precondition");
      return {company,tickets:[],limited:false};
    }
    const ref=db.collection("supportTickets").doc(requestId(tenantId,ownerUid));
    const dedicated=await tx.get(ref);
    const existing=ticketSummary(dedicated,tenantId,ownerUid);
    if(dedicated.exists&&(!existing||!existing.simulationRequest))fail("Solicitação de simulação incompatível.","failed-precondition");
    if(action==="simulationLookup"){
      // Exact tenant filter before the bounded list. Dedicated request never
      // depends on being among the first 50 support documents.
      const result=await tx.get(db.collection("supportTickets").where("tenantId","==",tenantId).where("requesterUid","==",ownerUid).limit(50));
      const tickets=new Map();
      for(const doc of result.docs){
        const ticket=ticketSummary(doc,tenantId,ownerUid);
        if(ticket&&ACTIVE_TICKET.includes(ticket.status))tickets.set(ticket.id,ticket);
      }
      if(existing)tickets.set(existing.id,existing);
      return {company,tickets:[...tickets.values()],limited:result.size===50};
    }
    const reason=typeof req.data.reason==="string"?req.data.reason.trim():"";
    if(!reason||reason.length>500)fail("Informe o motivo da solicitação (até 500 caracteres).","invalid-argument");
    if(existing&&ACTIVE_TICKET.includes(existing.status))return {company,ticket:existing,created:false};
    // The owner is the recipient of a support request, NOT the author.
    // Never create a grant; only the owner can authorize it.
    const now=new Date().toISOString(), number=existing?.number||"SUP-"+ref.id.slice(-8).toUpperCase();
    const description="A administração solicita sua autorização temporária para reproduzir este atendimento em uma cópia de simulação, sem alterar a empresa. Abra Suporte assistido e selecione somente as telas que deseja compartilhar. Você pode recusar ou revogar a qualquer momento. Motivo: "+reason;
    const previous=dedicated.data()||{};
    const message={id:ref.id+"-"+Date.now(),actorUid,actorName:"Administração Órbita",body:description,createdAt:now};
    const history={status:"waiting_user",actorUid,createdAt:now,note:"Solicitação de autorização de simulação pela administração"};
    const record={number,tenantId,requesterUid:ownerUid,requesterEmail:typeof settings.ownerEmail==="string"?settings.ownerEmail:"",
      requesterRoles:["cliente"],simulationRequest:true,requestedBy:actorUid,type:"existing_issue",category:"Suporte assistido",priority:"normal",
      title:"Solicitação de autorização para simulação",description,status:"waiting_user",
      messages:[...(Array.isArray(previous.messages)?previous.messages:[]),message],
      history:[...(Array.isArray(previous.history)?previous.history:[]),history],
      updatedAt:FieldValue.serverTimestamp(),...(!existing?{createdAt:FieldValue.serverTimestamp()}: {})};
    if(existing){
      tx.delete(ref.collection("assistance").doc("current"));
      tx.set(ref,record,{merge:true});
    }else tx.create(ref,record);
    return {company,ticket:{id:ref.id,tenantId,requesterUid:ownerUid,number,title:record.title,status:record.status,simulationRequest:true},created:true};
  });
}
