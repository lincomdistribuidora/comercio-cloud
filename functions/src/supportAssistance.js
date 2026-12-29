import { readSupportSimulation } from "./supportSimulation.js";
import { randomUUID } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { activeAssistance, assistanceAllows, assistanceGrant, assistanceDiagnostic, assistanceResult, safeSnapshot, ACTIVE_TICKET } from "./domain/supportAssistance.js";

const fail = (message, code = "permission-denied") => { throw new HttpsError(code, message); };
const invalid = fn => { try { return fn(); } catch (error) { fail(error.message, "invalid-argument"); } };
export async function handleSupportAssistance(db, req, admin) {
  const data = req.data, uid = req.auth.uid, action = data.action;
  if (typeof data.ticketId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(data.ticketId))
    fail("Chamado inválido.", "invalid-argument");
  const ticketRef = db.collection("supportTickets").doc(data.ticketId);
  const sessionRef = ticketRef.collection("assistance").doc("current");
  return db.runTransaction(async tx => {
    const ticketSnap = await tx.get(ticketRef);
    if (!ticketSnap.exists) fail("Chamado não encontrado.", "not-found");
    const ticket = ticketSnap.data(), requester = ticket.requesterUid === uid;
    if (!requester && !admin) fail("Sem acesso a este chamado.");
    const sessionSnap = await tx.get(sessionRef);
    let session = sessionSnap.data() || null;
    const now = Date.now(), open = ACTIVE_TICKET.includes(ticket.status);
    // Revalidar o vínculo do solicitante até para a leitura pelo suporte.
    const member = ticket.tenantId ? await tx.get(db.doc(`tenants/${ticket.tenantId}/members/${ticket.requesterUid}`)) : null;
    const tenantForSimulation = ticket.tenantId && (session?.scopes?.includes("simulation") || (action==="assistGrant" && Array.isArray(data.scopes) && data.scopes.includes("simulation"))) ? await tx.get(db.doc("tenants/"+ticket.tenantId)) : null;
    const eligible = open && member?.get("active") === true && (!tenantForSimulation || (tenantForSimulation.exists && !tenantForSimulation.data()?.archived));
    const validSimulationOwner = !session?.scopes?.includes("simulation") || member?.get("role") === "owner";
    const audit = (event, page = null) => [...(session?.audit || []), { event, actorUid:uid, at:now, ...(page ? { page } : {}) }].slice(-80);
    const end = status => ({ status, grantedAt:session?.grantedAt || null, expiresAt:session?.expiresAt || null, audit:audit(status) });
    if (action === "assistRead") {
      if (session?.status === "active" && (!eligible || !validSimulationOwner || !activeAssistance(session, now))) {
        session = end(eligible && validSimulationOwner ? "expired" : "revoked");
        tx.set(sessionRef, session);
      }
      if (admin && !requester && activeAssistance(session, now) &&
          (session.lastViewerUid !== uid || now - (session.lastViewedAt || 0) >= 120000)) {
        const patch = { lastViewerUid:uid, lastViewedAt:now, audit:audit("viewed") };
        tx.update(sessionRef, patch);
        session = { ...session, ...patch };
      }
      return { session:eligible || session?.status !== "active" ? session : null };
    }
    if (action === "assistRevoke") {
      if (!requester) fail("Somente o solicitante pode revogar a autorização.");
      if (session) tx.set(sessionRef, end("revoked"));
      return { saved:true };
    }
    if (!eligible) fail("O chamado precisa estar aberto e vinculado a uma empresa com acesso ativo.");
    if (action === "assistGrant") {
      if (!requester) fail("Somente o solicitante pode autorizar o suporte.");
      const grant = invalid(() => assistanceGrant(data, uid, now));
      if (grant.scopes.includes("simulation") && member?.get("role") !== "owner") fail("Somente o proprietário pode autorizar a simulação.");
      tx.set(sessionRef, { ...grant, audit:audit("granted") });
      return { saved:true };
    }
    if (!activeAssistance(session, now)) fail("A autorização não está ativa.", "failed-precondition");
    if (action === "assistSimulationProfiles" || action === "assistSimulationLoad") {
      const result = await readSupportSimulation({db, tx, ticket, member:member.data(), session, data, now, admin, requester});
      tx.update(sessionRef, { audit:audit(action === "assistSimulationLoad" ? "simulationLoaded" : "simulationProfiles",data.page) });
      return result;
    }
    const page = data.page;
    if (action === "assistDiagnostic" || action === "assistSnapshot") {
      if (!requester) fail("Somente o cliente pode enviar dados.");
      const scope = action === "assistDiagnostic" ? "diagnostics" : "snapshot";
      if (!assistanceAllows(session, scope, page, now)) fail("Esta tela ou permissão não foi autorizada.");
      const content = action === "assistDiagnostic" ? assistanceDiagnostic(data.diagnostics) : invalid(() => safeSnapshot(data.image));
      tx.update(sessionRef, { [scope]:{ page, at:now, content }, audit:audit(scope,page) });
      return { saved:true };
    }
    if (action === "assistRequest") {
      if (!admin || requester) fail("Somente o suporte pode solicitar ações.");
      if (!assistanceAllows(session, "guided", page, now) || !["sales","products"].includes(page) || data.operation !== "refreshCatalog")
        fail("Ação ou tela não autorizada.");
      if (["pending","accepted"].includes(session.request?.status)) fail("Já existe uma solicitação em andamento.", "failed-precondition");
      tx.update(sessionRef, { request:{ id:randomUUID(), operation:"refreshCatalog", page, status:"pending", at:now }, audit:audit("requested",page) });
      return { saved:true };
    }
    const request = session.request;
    if (!requester || !request || data.requestId !== request.id || !assistanceAllows(session, "guided", request.page, now))
      fail("Solicitação inválida ou não autorizada.");
    if (action === "assistAccept" || action === "assistDecline") {
      if (request.status !== "pending") fail("Solicitação já respondida.", "failed-precondition");
      const status = action === "assistAccept" ? "accepted" : "declined";
      tx.update(sessionRef, { request:{ ...request, status, respondedAt:now }, audit:audit(status,request.page) });
      return { request:{ ...request, status } };
    }
    if (action === "assistResult") {
      if (request.status !== "accepted") fail("A solicitação não foi aceita.", "failed-precondition");
      tx.update(sessionRef, { request:{ ...request, status:"completed", result:assistanceResult(data.result), completedAt:now },
        audit:audit("completed",request.page) });
      return { saved:true };
    }
    fail("Ação de suporte desconhecida.", "invalid-argument");
  });
}
