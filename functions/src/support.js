import { randomUUID } from "node:crypto";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { classifyAccountRoles } from "./domain/accountRoles.js";

const statuses = ["open", "in_progress", "waiting_user", "resolved", "closed"];
const types = ["existing_issue", "new_module"];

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
    const snapshot = await (admin
      ? db.collection("supportTickets").limit(300).get()
      : db.collection("supportTickets").where("requesterUid", "==", uid).limit(100).get());
    const rows = await Promise.all(snapshot.docs.map(async doc => {
      const row = {id:doc.id, ...doc.data()};
      if (admin && Array.isArray(row.attachments)) {
        row.attachments = await Promise.all(row.attachments.map(async file => {
          try {
            const [signedUrl] = await getStorage().bucket().file(file.storagePath).getSignedUrl({
              action:"read", expires:Date.now() + 15 * 60 * 1000,
            });
            return {...file, signedUrl};
          } catch { return {...file, signedUrl:null}; }
        }));
      }
      return row;
    }));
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
    const name = clean(req.data?.name, 180);
    const size = req.data?.size;
    const type = req.data?.type;
    if (!Number.isSafeInteger(size) || size < 1 || size > 20 * 1024 * 1024)
      fail("O anexo deve ter até 20 MB.");
    if (!["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(type))
      fail("Tipo de arquivo não permitido.");
    const ref = db.collection("supportTickets").doc(ticketId);
    const snapshot = await ref.get();
    if (!snapshot.exists) fail("Chamado não encontrado.", "not-found");
    if (!admin && snapshot.get("requesterUid") !== uid) fail("Você não pode anexar arquivos a este chamado.", "permission-denied");
    if (!storagePath.startsWith("support/" + snapshot.get("requesterUid") + "/" + ticketId + "/"))
      fail("Caminho de anexo inválido.", "permission-denied");
    const file = getStorage().bucket().file(storagePath);
    const [metadata] = await file.getMetadata().catch(() => [null]);
    if (!metadata || Number(metadata.size) !== size || metadata.contentType !== type)
      fail("O arquivo enviado não corresponde aos metadados informados.", "failed-precondition");
    const attachments = snapshot.get("attachments") || [];
    if (attachments.length >= 10) fail("Este chamado atingiu o limite de 10 anexos.", "resource-exhausted");
    await ref.update({
      attachments:FieldValue.arrayUnion({name, size, type, storagePath}),
      updatedAt:FieldValue.serverTimestamp(),
    });
    return {saved:true};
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
    await ref.update({
      status,
      priority:req.data?.priority && ["low","normal","high","urgent"].includes(req.data.priority) ? req.data.priority : snapshot.get("priority"),
      history:FieldValue.arrayUnion({status, note, actorUid:uid, createdAt:new Date().toISOString()}),
      updatedAt:FieldValue.serverTimestamp(),
    });
    return {saved:true};
  }

  fail("Ação de suporte desconhecida.");
});

