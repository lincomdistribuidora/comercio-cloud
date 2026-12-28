import { effectiveModulesForSettings } from "./domain/industryCatalog.js";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";

const fail = (message, code = "permission-denied") => { throw new HttpsError(code, message); };
const id = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
const text = (value, max) => typeof value === "string" ? value.trim().slice(0,max) : "";

/** O acesso aos canais é resolvido no servidor pelo vínculo ativo da empresa. */
export const storeCommunication = onCall({ region:"southamerica-east1" }, async req => {
  const uid = req.auth?.uid;
  const { tenantId, action, threadId } = req.data || {};
  if (!uid) fail("Entre na sua conta.", "unauthenticated");
  if (!id(tenantId)) fail("Empresa inválida.", "invalid-argument");
  const db = getFirestore(), tenant = db.doc("tenants/" + tenantId);
  const [ts, ms] = await Promise.all([tenant.get(), tenant.collection("members").doc(uid).get()]);
  const member = ms.data();
  if (!ts.exists || ts.data().archived || member?.active !== true) fail("Acesso à empresa negado.");
  if (!effectiveModulesForSettings(ts.data()).includes("communication")) fail("Comunicação desativada para esta empresa.", "failed-precondition");
  const owner = member.role === "owner" && ts.data().ownerUid === uid;
  let employeeUid = uid;
  if (!owner && (member.storeAccessUid === uid || uid.startsWith("orbita_emp_"))) {
    const matches = await tenant.collection("employees").where("storeAccessUid","==",uid).limit(1).get();
    if (matches.empty || matches.docs[0].data().active !== true || matches.docs[0].data().storePasswordEnabled !== true)
      fail("Vínculo de funcionário inativo.");
    employeeUid = matches.docs[0].id;
  }
  const employees = tenant.collection("employees"), channels = tenant.collection("communicationChannels");
  const canReadChannel = channel => owner || (Array.isArray(channel?.employeeUids) && channel.employeeUids.includes(employeeUid));
  if (action === "list") {
    const channelDocs = await channels.limit(200).get();
    const result = channelDocs.docs.filter(doc => canReadChannel(doc.data())).map(doc => ({ id:"channel_"+doc.id, name:doc.data().name, employeeUids:owner ? doc.data().employeeUids : undefined }));
    if (owner) {
      const staff = await employees.limit(500).get();
      const active = staff.docs.filter(doc => doc.data().active === true).map(doc => ({uid:doc.id,name:doc.data().name || doc.id}));
      return { threads:[...active.map(e => ({id:"direct_"+e.uid,name:"Direto · "+e.name})), ...result], employees:active, owner:true };
    }
    return { threads:[{id:"direct_"+employeeUid,name:"Direto com o proprietário"}, ...result], owner:false };
  }
  if (action === "saveChannel") {
    if (!owner) fail("Somente o proprietário pode gerenciar canais.");
    const name = text(req.data.name,80), selected = req.data.employeeUids;
    if (!name || !Array.isArray(selected) || selected.length > 100 || selected.some(x => !id(x)))
      fail("Informe nome e participantes válidos.", "invalid-argument");
    const channelId = req.data.channelId || randomUUID();
    if (!id(channelId)) fail("Canal inválido.", "invalid-argument");
    const refs = [...new Set(selected)].map(uid => employees.doc(uid));
    const docs = refs.length ? await db.getAll(...refs) : [];
    if (docs.some(doc => !doc.exists || doc.data().active !== true)) fail("Participante inativo ou inexistente.", "invalid-argument");
    await channels.doc(channelId).set({name, employeeUids:[...new Set(selected)], updatedAt:FieldValue.serverTimestamp(), updatedBy:uid});
    return { ok:true };
  }
  if (!["read","send"].includes(action) || typeof threadId !== "string") fail("Operação inválida.", "invalid-argument");
  if (threadId.startsWith("direct_")) {
    const target = threadId.slice(7);
    if (!id(target) || (!owner && target !== employeeUid)) fail("Conversa indisponível.");
    const targetDoc = await employees.doc(target).get();
    if (!targetDoc.exists || targetDoc.data().active !== true) fail("Funcionário indisponível.");
  } else if (threadId.startsWith("channel_")) {
    const channelId = threadId.slice(8);
    if (!id(channelId)) fail("Canal inválido.");
    const channel = await channels.doc(channelId).get();
    if (!channel.exists || !canReadChannel(channel.data())) fail("Canal indisponível.");
  } else fail("Conversa inválida.");
  const messages = tenant.collection("communicationThreads").doc(threadId).collection("messages");
  if (action === "read") {
    const snap = await messages.orderBy("date","desc").limit(100).get();
    return { messages:snap.docs.map(doc => ({id:doc.id,...doc.data()})).reverse() };
  }
  const body = text(req.data.message,2000);
  if (!body || typeof req.data.message !== "string" || req.data.message.trim().length > 2000)
    fail("A mensagem deve ter de 1 a 2.000 caracteres.", "invalid-argument");
  await messages.add({ body, senderUid:uid, senderName:member.name || (owner ? "Proprietário" : "Funcionário"), date:new Date().toISOString() });
  return { ok:true };
});
