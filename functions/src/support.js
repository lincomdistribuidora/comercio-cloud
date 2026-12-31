import { LEGACY_SUPPORT_TYPES, SUPPORT_FILE_TYPE, validSupportSize, validSupportName, supportChunk } from "./domain/supportAttachments.js";
import { handleSupportAssistance } from "./supportAssistance.js";
import { handleSimulationOffice } from "./supportSimulationOffice.js";
import { DIRECT_SIMULATION_ACTIONS, handleDirectSimulation } from "./supportSimulationDirect.js";
import { sanitizeSyncDiagnostics } from "./domain/supportDiagnostics.js";
import { randomUUID } from "node:crypto";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { getMessaging } from "firebase-admin/messaging";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { classifyAccountRoles } from "./domain/accountRoles.js";

const statuses = ["open", "in_progress", "waiting_user", "resolved", "closed"];
const types = ["existing_issue", "new_module"];

const supportOwnerEmail = "yuri.takeo.miyazaki@gmail.com";
function diagnosticText(value, max) {
  if (typeof value !== "string") return "";
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [redigido]")
    .replace(/github_pat_[A-Za-z0-9_]+/gi, "[token redigido]")
    .replace(/gh[pousr]_[A-Za-z0-9_]+/gi, "[token redigido]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[chave redigida]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail redigido]")
    .replace(/(password|senha|secret|token|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[redigido]")
    .slice(0, max);
}
function sanitizeDiagnostics(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("Diagnóstico inválido.");
  const errors = Array.isArray(raw.errors) ? raw.errors.slice(0, 10) : [];
  return {
    page: diagnosticText(raw.page || "desconhecida", 80),
    route: diagnosticText(raw.route || "", 200).split(/[?#]/, 1)[0],
    appVersion: diagnosticText(raw.appVersion || "", 40),
    userAgent: diagnosticText(raw.userAgent || "", 300),
    occurredAt: diagnosticText(raw.occurredAt || "", 40),
    ...(raw.sync ? { sync: sanitizeSyncDiagnostics(raw.sync) } : {}),
    errors: errors.map(item => ({
      kind: diagnosticText(item?.kind || "frontend", 40),
      message: diagnosticText(item?.message || "Erro sem mensagem", 1000),
      stack: diagnosticText(item?.stack || "", 5000),
      componentStack: diagnosticText(item?.componentStack || "", 3000),
      source: diagnosticText(item?.source || "", 300),
      line: Number.isInteger(item?.line) ? item.line : null,
      column: Number.isInteger(item?.column) ? item.column : null,
    })),
  };
}


async function notifyTicketOwner(db, ticket, title, body, ticketLink = "") {
  const requesterUid = ticket?.requesterUid;
  if (!requesterUid) return;
  try {
    const [preferences, devices] = await Promise.all([
      db.collection("notificationPreferences").doc(requesterUid).get(),
      db.collection("pushDevices").where("uid", "==", requesterUid).limit(100).get(),
    ]);
    if (preferences.get("categories")?.support === false) return;
    const rows = devices.docs.map(doc => ({ ref: doc.ref, ...doc.data() }))
      .filter(row => row.enabled === true && typeof row.token === "string" && row.token.length >= 100 && row.token.length <= 4096);
    if (!rows.length) return;
    const link = ticketLink || "/#/suporte";
    const response = await getMessaging().sendEachForMulticast({
      tokens: rows.map(row => row.token),
      notification: { title, body },
      data: { category: "support", link },
      webpush: { notification: { icon: "/orbita-icon-192.png", badge: "/orbita-icon-192.png", data: { category: "support", link } } },
    });
    const stale = [];
    response.responses.forEach((result, index) => {
      const code = result.error?.code;
      if (!result.success && ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(code))
        stale.push(rows[index].ref.delete());
    });
    await Promise.all(stale);
  } catch (error) {
    console.warn("Não foi possível enviar notificação do chamado.", { code: error?.code || "unknown" });
  }
}

function fail(message, code = "invalid-argument") {
  throw new HttpsError(code, message);
}
function clean(value, max, required = true) {
  if (typeof value !== "string" || value.length > max || (required && !value.trim()))
    fail("Confira os campos do chamado.");
  return value.trim();
}

export const supportTickets = onCall({ region: "southamerica-east1" }, async req => {
  if (!req.auth) fail("Entre na sua conta.", "unauthenticated");
  const db = getFirestore();
  const uid = req.auth.uid;
  const admin = isPlatformOperator(req.auth.token);
  const action = req.data?.action || "list";

  if (DIRECT_SIMULATION_ACTIONS.includes(action)) return handleDirectSimulation(db,req,admin);
  if (typeof action === "string" && action.startsWith("assist")) return handleSupportAssistance(db, req, admin);
  if (["simulationLookup","simulationRequest"].includes(action)) {
    const result = await handleSimulationOffice(db,req,admin);
    if (action==="simulationRequest" && result.created)
      await notifyTicketOwner(db,result.ticket,"Solicitação de autorização do Órbita","Abra o chamado para decidir se deseja autorizar uma simulação.", "/#/suporte?ticketId="+encodeURIComponent(result.ticket.id));
    return result;
  }

  if (action === "report_error") {
    const diagnostics = sanitizeDiagnostics(req.data?.diagnostics);
    const userDescription = clean(req.data?.description || "", 1500, false);
    if (!diagnostics.errors.length && !userDescription) fail("Descreva o problema para enviar o chamado.");
    const tenantId = typeof req.data?.tenantId === "string" ? req.data.tenantId : "";
    if (tenantId) {
      if (tenantId.includes("/") || tenantId.length > 128) fail("Estabelecimento inválido.");
      const member = await db.doc("tenants/" + tenantId + "/members/" + uid).get();
      if (!(member.data()?.active === true)) fail("Você não tem acesso ao estabelecimento informado.", "permission-denied");
    }
    const title = diagnostics.errors.length
      ? "Erro reportado: " + (diagnostics.page || "página não identificada")
      : "Problema reportado pelo cliente";
    const description = userDescription || "O cliente enviou um relatório técnico pelo botão de suporte da aplicação."; 
    const requesterRoles = await classifyAccountRoles(db, uid, req.auth.token);
    const ref = db.collection("supportTickets").doc();
    const number = "SUP-" + ref.id.slice(-8).toUpperCase();
    const now = new Date().toISOString();
    await ref.create({
      number, requesterUid:uid, requesterEmail:req.auth.token.email || "", requesterRoles,
      tenantId:tenantId || null, type:"existing_issue", category:"Erro da aplicação", priority:"high",
      title, description, errorReport:true, supportEmail:supportOwnerEmail, diagnostics,
      messages:[{id:ref.id + "-initial", actorUid:uid, actorName:req.auth.token.name || req.auth.token.email || "Usuário", body:description, createdAt:now}],
      history:[{status:"open", actorUid:uid, createdAt:now}],
      status:"open", createdAt:FieldValue.serverTimestamp(), updatedAt:FieldValue.serverTimestamp(),
    });
    return {id:ref.id, number, status:"open", supportEmail:supportOwnerEmail};
  }
  if (action === "create") {
    const type = req.data?.type;
    if (!types.includes(type)) fail("Tipo de solicitação inválido.");
    const title = clean(req.data?.title, 120);
    const description = clean(req.data?.description, 5000);
    const category = clean(req.data?.category, 80);
    const priority = req.data?.priority || "normal";
    if (!["low", "normal", "high", "urgent"].includes(priority)) fail("Prioridade inválida.");
    const tenantId = typeof req.data?.tenantId === "string" ? req.data.tenantId : "";
    if (tenantId) {
      if (tenantId.includes("/") || tenantId.length > 128) fail("Estabelecimento inválido.");
      const member = await db.doc(`tenants/${tenantId}/members/${uid}`).get();
      if (!(member.data()?.active === true)) fail("Você não tem acesso ao estabelecimento informado.", "permission-denied");
    }
    const requesterRoles = await classifyAccountRoles(db, uid, req.auth.token);
    const ref = db.collection("supportTickets").doc();
    const number = "SUP-" + ref.id.slice(-8).toUpperCase();
    await ref.create({
      number, requesterUid:uid, requesterEmail:req.auth.token.email || "", requesterRoles,
      tenantId:tenantId || null, type, title, description, category, priority,
      status:"open", messages:[{id:ref.id + "-initial", actorUid:uid, actorName:req.auth.token.name || req.auth.token.email || "Usuário", body:description, createdAt:new Date().toISOString()}],
      history:[{status:"open", actorUid:uid, createdAt:new Date().toISOString()}],
      createdAt:FieldValue.serverTimestamp(), updatedAt:FieldValue.serverTimestamp(),
    });
    return {id:ref.id, number, status:"open"};
  }

  if (action === "list") {
    const ticketId=req.data?.ticketId;
    let docs;
    if(ticketId!==undefined && ticketId!==""){
      if(typeof ticketId!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(ticketId))fail("Chamado inválido.");
      const ticket=await db.collection("supportTickets").doc(ticketId).get();
      if(!ticket.exists||(!admin&&ticket.data()?.requesterUid!==uid))fail("Chamado indisponível.","permission-denied");
      docs=[ticket];
    }else{
      const snapshot = await (admin
        ? db.collection("supportTickets").limit(300).get()
        : db.collection("supportTickets").where("requesterUid", "==", uid).limit(100).get());
      docs=snapshot.docs;
    }
    const rows = docs.map(doc => ({id:doc.id, ...doc.data()}));
    return {
      isAdmin: admin,
      tickets: rows.sort((a,b) => {
        const left = a.createdAt?.toMillis?.() || 0;
        const right = b.createdAt?.toMillis?.() || 0;
        return right - left;
      }),
    };
  }

  if (action === "attach") {
    const ticketId = clean(req.data?.ticketId, 128);
    const storagePath = clean(req.data?.storagePath, 500);
    const name = req.data?.name;
    const size = req.data?.size;
    const type = req.data?.type;
    if (!validSupportSize(size)) fail("O anexo deve ter até 20 MB.");
    if (!validSupportName(name)) fail("Nome de arquivo inválido.");
    if (type !== SUPPORT_FILE_TYPE && !LEGACY_SUPPORT_TYPES.includes(type)) fail("Tipo de arquivo não permitido.");
    const ref = db.collection("supportTickets").doc(ticketId);
    const snapshot = await ref.get();
    if (!snapshot.exists) fail("Chamado não encontrado.", "not-found");
    if (!admin && snapshot.get("requesterUid") !== uid) fail("Você não pode anexar arquivos a este chamado.", "permission-denied");
    if (storagePath.split("/").length !== 4 || !storagePath.startsWith("support/" + snapshot.get("requesterUid") + "/" + ticketId + "/"))
      fail("Caminho de anexo inválido.", "permission-denied");
    const file = getStorage().bucket().file(storagePath);
    const [metadata] = await file.getMetadata().catch(() => [null]);
    if (!metadata || Number(metadata.size) !== size || metadata.contentType !== type)
      fail("O arquivo enviado não corresponde aos metadados informados.", "failed-precondition");
    await db.runTransaction(async tx => {
      const current = await tx.get(ref);
      if (!current.exists || (!admin && current.get("requesterUid") !== uid))
        fail("Chamado indisponível.", "permission-denied");
      const attachments = current.get("attachments") || [];
      if (attachments.some(item => item.storagePath === storagePath)) return;
      if (attachments.length >= 10) fail("Este chamado atingiu o limite de 10 anexos.", "resource-exhausted");
      tx.update(ref, {
        attachments:FieldValue.arrayUnion({name, size, type, storagePath}),
        updatedAt:FieldValue.serverTimestamp(),
      });
    });
    return {saved:true};
  }

  // A cada bloco a sessão e o vínculo com o chamado são verificados de novo.
  // Funciona sem URL assinada, permissões signBlob ou CORS do bucket.
  if (action === "downloadAttachment") {
    const ticketId = clean(req.data?.ticketId, 128);
    const storagePath = clean(req.data?.storagePath, 500);
    const snapshot = await db.collection("supportTickets").doc(ticketId).get();
    if (!snapshot.exists || (!admin && snapshot.get("requesterUid") !== uid))
      fail("Chamado indisponível.", "permission-denied");
    const attachment = (snapshot.get("attachments") || []).find(item => item.storagePath === storagePath);
    if (!attachment || storagePath.split("/").length !== 4 || !storagePath.startsWith("support/" + snapshot.get("requesterUid") + "/" + ticketId + "/"))
      fail("Anexo indisponível.", "permission-denied");
    const bucket = getStorage().bucket();
    const [metadata] = await bucket.file(storagePath).getMetadata().catch(() => [null]);
    if (!metadata || Number(metadata.size) !== attachment.size || !validSupportSize(attachment.size))
      fail("Arquivo indisponível ou alterado.", "failed-precondition");
    const generation = String(metadata.generation || "");
    if (req.data?.offset !== 0 && req.data?.generation !== generation)
      fail("Arquivo alterado. Inicie o download novamente.", "failed-precondition");
    let range;
    try { range = supportChunk(attachment.size, req.data?.offset); }
    catch (error) { fail(error.message); }
    const [bytes] = await bucket.file(storagePath, { generation }).download({ ...range, validation:false });
    if (bytes.length !== range.end - range.start + 1) fail("Download incompleto.", "data-loss");
    return { bytes:bytes.toString("base64"), size:attachment.size, generation, next:range.end + 1 };
  }

  if (action === "reply") {
    const ticketId = clean(req.data?.ticketId, 128);
    const body = clean(req.data?.body, 3000);
    const ref = db.collection("supportTickets").doc(ticketId);
    const snapshot = await ref.get();
    if (!snapshot.exists) fail("Chamado não encontrado.", "not-found");
    if (!admin && snapshot.get("requesterUid") !== uid) fail("Você não pode responder a este chamado.", "permission-denied");
    const messages = snapshot.get("messages") || [];
    if (messages.length >= 200) fail("Este chamado atingiu o limite de mensagens.", "resource-exhausted");
    await ref.update({
      messages:FieldValue.arrayUnion({
        id:randomUUID(),
        actorUid:uid,
        actorName:req.auth.token.name || req.auth.token.email || (admin ? "Suporte Órbita" : "Usuário"),
        body,
        createdAt:new Date().toISOString(),
      }),
      updatedAt:FieldValue.serverTimestamp(),
    });
    if (admin && snapshot.get("requesterUid") !== uid)
      await notifyTicketOwner(db, snapshot.data(), "Resposta do suporte Órbita", "A equipe respondeu ao chamado " + snapshot.get("number") + ". Abra a Central de suporte para ler.");
    return {saved:true};
  }

  if (action === "reopen") {
    const ticketId = clean(req.data?.ticketId, 128);
    const ref = db.collection("supportTickets").doc(ticketId);
    const snapshot = await ref.get();
    if (!snapshot.exists) fail("Chamado não encontrado.", "not-found");
    if (!admin && snapshot.get("requesterUid") !== uid)
      fail("Você não pode reabrir este chamado.", "permission-denied");
    const currentStatus = snapshot.get("status");
    if (!["resolved", "closed"].includes(currentStatus))
      fail("Somente chamados resolvidos ou encerrados podem ser reabertos.", "failed-precondition");
    await ref.update({
      status: "open",
      history: FieldValue.arrayUnion({
        status: "open",
        note: "Chamado reaberto",
        actorUid: uid,
        createdAt: new Date().toISOString(),
      }),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {saved:true, status:"open"};
  }

  if (action === "update") {
    if (!admin) fail("Somente a administração pode atualizar chamados.", "permission-denied");
    const ticketId = clean(req.data?.ticketId, 128);
    const status = req.data?.status;
    if (!statuses.includes(status)) fail("Status inválido.");
    const note = clean(req.data?.note || "", 1000, false);
    const ref = db.collection("supportTickets").doc(ticketId);
    const snapshot = await ref.get();
    if (!snapshot.exists) fail("Chamado não encontrado.", "not-found");
    if (snapshot.get("errorReport") === true && ["resolved", "closed"].includes(status) && !note)
      fail("Registre o teste de validação antes de concluir este erro.", "failed-precondition");
    const batch = db.batch();
    batch.update(ref, {
      status,
      priority:req.data?.priority && ["low","normal","high","urgent"].includes(req.data.priority) ? req.data.priority : snapshot.get("priority"),
      history:FieldValue.arrayUnion({status, note, actorUid:uid, createdAt:new Date().toISOString()}),
      updatedAt:FieldValue.serverTimestamp(),
    });
    if (["resolved", "closed"].includes(status)) {
      // Do not retain the image, diagnostics or request after closing a ticket.
      batch.delete(ref.collection("assistance").doc("current"));
    }
    await batch.commit();
    if (snapshot.get("requesterUid") !== uid && status !== snapshot.get("status"))
      await notifyTicketOwner(db, snapshot.data(), "Atualização do suporte Órbita", "O chamado " + snapshot.get("number") + " agora está: " + status + ".");
    return {saved:true};
  }

  fail("Ação de suporte desconhecida.");
});

