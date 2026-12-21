import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldPath } from "firebase-admin/firestore";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { isPlatformOperator } from "./domain/platformOperator.js";
import {
  AGENDA_ZONE, DAY_MS, MIN_LEAD_MS, SLOT_MS, MAX_DAYS, localMinute,
  parseLocalMinute, validateRequest, agendaText, agendaSubject, agendaReply, defaultAgendaRange, shiftAgendaDay,
} from "./domain/platformAgenda.js";

const hash = value => createHash("sha256").update(value).digest("hex");
const fail = (code, message) => { throw new HttpsError(code, message); };
const requestCollection = db => db.collection("platformAgendaRequests");
const publicCollection = db => db.collection("platformAgendaPublic");
const slotRef = (db, ms) => db.collection("platformAgendaSlots").doc(String(ms));
const publicCache = new Map();
const CACHE_MS = 5000;
const publicRecord = (id, data) => ({
  id, name: data.name, subject: agendaSubject(data.subject), message: data.message, startAt: data.startAt, status: data.status,
});
const occupiesSlot = data => data.status === "pending" || data.status === "approved";
const adminRecord = doc => {
  const { receiptHash: _receipt, ...data } = doc.data();
  return { ...data, id: doc.id };
};
function cursorQuery(query, cursor) {
  if (!cursor) return query;
  if (!Number.isSafeInteger(cursor.time) || typeof cursor.id !== "string" || !/^[A-Za-z0-9]{20}$/.test(cursor.id))
    fail("invalid-argument", "Página inválida.");
  return query.startAfter(cursor.time, cursor.id);
}
function pageResult(docs, field, project) {
  const more = docs.length > 10;
  const page = docs.slice(0, 10);
  const last = page.at(-1);
  return { items: page.map(project), next: more ? { time: last.get(field), id: last.id } : null };
}

/** Agenda pública por callable. Coleções privadas são acessadas apenas pelo Admin SDK. */
export const platformAgenda = onCall({ region: "southamerica-east1", maxInstances: 2 }, async req => {
  const input = req.data && typeof req.data === "object" ? req.data : {};
  const db = getFirestore();
  const now = Date.now();
  if (input.action === "availability") {
    const day = agendaText(input.day, 10);
    const start = parseLocalMinute(day + "T00:00");
    if (start === null || start + DAY_MS <= now || start > now + MAX_DAYS * DAY_MS)
      fail("invalid-argument", "Escolha uma data nos próximos 90 dias.");
    const times = [];
    // Percorre instantes e filtra pela data civil, inclusive em mudanças de fuso.
    for (let ms = start; ms < start + 26 * 3600000; ms += SLOT_MS) {
      const local = localMinute(ms);
      if (local.slice(0, 10) !== day) break;
      if (ms >= now + MIN_LEAD_MS && ms <= now + MAX_DAYS * DAY_MS) times.push({ ms, local });
    }
    // Inclui solicitações anteriores à criação dos documentos de reserva.
    const existing = await requestCollection(db).where("startAt", ">=", start)
      .where("startAt", "<", start + 26 * 3600000).get();
    const occupied = new Set(existing.docs.map(d => d.data()).filter(occupiesSlot).map(d => d.startAt));
    return { now, zone: AGENDA_ZONE, slots: times.filter(t => !occupied.has(t.ms)).map(t => t.local) };
  }
  if (input.action === "create") {
    const result = validateRequest(input, now);
    if (result.error) fail("invalid-argument", result.error);
    const value = result.value;
    const ref = requestCollection(db).doc();
    const receipt = randomBytes(32).toString("hex");
    // Limite por origem e janela de 15 minutos, sem armazenar o IP.
    const ip = req.rawRequest.ip || "unknown";
    const bucket = Math.floor(now / 900000);
    const rate = db.collection("platformAgendaRate").doc(hash(ip + ":" + bucket));
    await db.runTransaction(async tx => {
      const [counter, slot, previous] = await Promise.all([
        tx.get(rate), tx.get(slotRef(db, value.startAt)),
        tx.get(requestCollection(db).where("startAt", "==", value.startAt)),
      ]);
      if (slot.exists || previous.docs.some(d => occupiesSlot(d.data())))
        fail("already-exists", "Este horário já está reservado. Escolha outro.");
      const count = counter.get("count") || 0;
      if (count >= 8) fail("resource-exhausted", "Muitas solicitações. Tente novamente em 15 minutos.");
      tx.set(rate, { count: count + 1, expiresAt: new Date((bucket + 2) * 900000) });
      tx.create(slotRef(db, value.startAt), { requestId: ref.id, startAt: value.startAt });
      tx.create(ref, { ...value, status: "pending", createdAt: now, updatedAt: now, response: "", receiptHash: hash(receipt) });
      if (value.public && value.publishPending)
        tx.set(publicCollection(db).doc(ref.id), publicRecord(ref.id, { ...value, status: "pending" }));
    });
    publicCache.clear();
    return { id: ref.id, receipt, status: "pending" };
  }
  if (input.action === "receipt") {
    const id = agendaText(input.id, 20), receipt = agendaText(input.receipt, 64);
    if (!/^[A-Za-z0-9]{20}$/.test(id) || !/^[a-f0-9]{64}$/.test(receipt))
      fail("not-found", "Comprovante não encontrado.");
    const doc = await requestCollection(db).doc(id).get();
    const stored = doc.get("receiptHash");
    if (!doc.exists || typeof stored !== "string" || stored.length !== 64 ||
      !timingSafeEqual(Buffer.from(stored), Buffer.from(hash(receipt)))) fail("not-found", "Comprovante não encontrado.");
    return { status: doc.get("status"), response: doc.get("response"), startAt: doc.get("startAt") };
  }
  if (input.action === "public-list") {
    const range = defaultAgendaRange(now);
    const selected = input.from || input.to ? input : range;
    let from, to;
    {
      const a = parseLocalMinute(agendaText(selected.from, 16) + "T00:00");
      const b = parseLocalMinute(agendaText(selected.to, 16) + "T00:00");
      if (a === null || b === null || b < a || b - a > MAX_DAYS * DAY_MS ||
          a < now - MAX_DAYS * DAY_MS - DAY_MS || b > now + MAX_DAYS * DAY_MS)
        fail("invalid-argument", "Selecione um período válido de até 90 dias.");
      from = a; to = parseLocalMinute(shiftAgendaDay(selected.to, 1) + "T00:00") - 1;
    }
    const cacheKey = JSON.stringify([from, to, input.cursor?.time || null, input.cursor?.id || null]);
    const cached = publicCache.get(cacheKey);
    if (cached && now - cached.at < CACHE_MS) return cached.result;
    let q = publicCollection(db).where("startAt", ">=", from).where("startAt", "<=", to)
      .orderBy("startAt", "desc").orderBy(FieldPath.documentId(), "desc");
    q = cursorQuery(q, input.cursor).limit(11);
    const snap = await q.get();
    const result = { ...pageResult(snap.docs, "startAt", d => publicRecord(d.id, d.data())), now };
    if (publicCache.size >= 100) publicCache.delete(publicCache.keys().next().value);
    publicCache.set(cacheKey, { at: now, result });
    return result;
  }
  if (!req.auth || !isPlatformOperator(req.auth.token))
    fail("permission-denied", "Acesso exclusivo da administração da plataforma.");
  if (input.action === "admin-list") {
    let q = requestCollection(db).orderBy("createdAt", "desc").orderBy(FieldPath.documentId(), "desc");
    const snap = await cursorQuery(q, input.cursor).limit(11).get();
    return pageResult(snap.docs, "createdAt", adminRecord);
  }
  if (input.action === "decide") {
    const id = agendaText(input.id, 20), status = input.status, note = agendaText(input.note ?? input.response, 2000);
    if (!/^[A-Za-z0-9]{20}$/.test(id) || !["approved", "declined"].includes(status))
      fail("invalid-argument", "Informe a decisão.");
    let response;
    await db.runTransaction(async tx => {
      const ref = requestCollection(db).doc(id);
      const doc = await tx.get(ref);
      if (!doc.exists) fail("not-found", "Convite não encontrado.");
      const data = doc.data();
      if (data.status !== "pending") fail("failed-precondition", "Este convite já foi respondido.");
      const slot = slotRef(db, data.startAt);
      const occupied = await tx.get(slot);
      if (status === "approved") {
        if (data.startAt <= Date.now()) fail("failed-precondition", "O horário já passou.");
        if (occupied.exists && occupied.get("requestId") !== id)
          fail("already-exists", "Este horário está reservado para outro convite.");
        if (!occupied.exists) tx.create(slot, { requestId: id, startAt: data.startAt });
        if (data.public) tx.set(publicCollection(db).doc(id), publicRecord(id, { ...data, status }));
      } else if (occupied.exists && occupied.get("requestId") === id) {
        tx.delete(slot);
      }
      if (status === "declined" && data.public) tx.delete(publicCollection(db).doc(id));
      response = agendaReply(data, status, note);
      tx.update(ref, { status, response, formattedResponse: true, updatedAt: Date.now(), decidedBy: req.auth.uid });
    });
    publicCache.clear();
    return { ok: true, response };
  }
  fail("invalid-argument", "Ação inválida.");
});
