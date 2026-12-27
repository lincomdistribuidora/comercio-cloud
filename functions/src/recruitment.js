import { createHash, randomUUID } from "node:crypto";
import { handlePeopleDevelopment, PEOPLE_ACTIONS } from "./peopleDevelopment.js";
import { canManagePeopleDevelopment } from "./domain/peopleDevelopment.js";
import { HttpsError } from "firebase-functions/v2/https";
import { billingLifecycleStatus } from "./domain/billingLifecycle.js";
import { publicPath, routeKey } from "./workspace.js";
import { APPLICATION_STATUSES, MAX_RECRUITMENT_JOBS, MAX_RESUME_BYTES, RESUME_CHUNK_BYTES,
  canManageRecruitment, defaultRecruitmentSettings, jobIsOpen, publicRecruitmentEnabled,
  recruitmentDate, validRecruitmentId, validateRecruitmentApplication, validateRecruitmentJob,
  validateRecruitmentSettings } from "./domain/recruitment.js";

const fail = (message, code = "invalid-argument") => { throw new HttpsError(code, message); };
const hash = value => createHash("sha256").update(value).digest("hex");
const documentId = value => validRecruitmentId(value) ? value : fail("Identificador inválido.");
const configRef = (db, tid) => db.doc("tenants/" + tid + "/private/recruitment");
const applicationCollection = (ref, jobId) => ref.collection("jobs").doc(documentId(jobId)).collection("applications");
const fromConfig = snap => ({ settings: { ...defaultRecruitmentSettings(), ...snap.data()?.settings }, jobs: snap.data()?.jobs || [] });
const state = tenant => billingLifecycleStatus(tenant.billing || tenant.subscription || {}).status;
function accessAllowed(tenant) {
  if (!tenant || tenant.archived) return false;
  const status = state(tenant);
  const billing = tenant.billing || tenant.subscription || {};
  const until = billing.accessUntil?.toDate ? billing.accessUntil.toDate() : new Date(billing.accessUntil || 0);
  return status !== "canceled" && (status !== "canceled_by_customer" || until.getTime() >= Date.now());
}
function validation(fn) {
  try { return fn(); } catch (error) { if (error instanceof HttpsError) throw error; fail(error.message); }
}
function resumeBuffer(value) {
  if (!value) return null;
  if (typeof value !== "string" || value.length > 4 * Math.ceil(MAX_RESUME_BYTES / 3) ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) fail("Envie um PDF de até 2 MB.");
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > MAX_RESUME_BYTES || bytes.subarray(0,5).toString("ascii") !== "%PDF-") fail("Selecione um arquivo PDF válido de até 2 MB.");
  return bytes;
}
function writeConfiguration(tx, ref, config, meter) {
  if (Buffer.byteLength(JSON.stringify(config)) > 650_000) fail("Limite de dados das vagas atingido. Reduza os textos ou encerre e exclua vagas antigas.");
  tx.set(ref, config);
  meter.firestoreWrites++;
}
async function readOwner(db, req, meter) {
  const uid = req.auth?.uid, tid = documentId(req.data?.tenantId);
  if (!uid) fail("Entre na sua conta.", "unauthenticated");
  const tenant = db.doc("tenants/" + tid), member = tenant.collection("members").doc(uid);
  const [ts, ms] = await Promise.all([tenant.get(), member.get()]);
  meter.firestoreReads += 2;
  if (!accessAllowed(ts.data()) || !canManageRecruitment(ts.data(), ms.data())) fail("Sem acesso ao recrutamento desta empresa.", "permission-denied");
  meter.authorized = true; meter.tenantId = tid; meter.uid = uid;
  return { tid, tenant, member, ref: configRef(db, tid), peopleAccess: canManagePeopleDevelopment(ts.data(), ms.data()) };
}
async function publicApply(db, req, meter) {
  const p = req.data || {}, path = p.path;
  if (typeof path !== "string" || !/^\/[a-z0-9-]{1,60}\/[a-z0-9-]{1,60}\/home$/.test(path)) fail("Site indisponível.", "not-found");
  const route = await db.doc("publicStoreRoutes/" + routeKey(path)).get();
  meter.firestoreReads++;
  if (!route.exists) fail("Site indisponível.", "not-found");
  const tid = documentId(route.data().tenantId);
  const tenant = db.doc("tenants/" + tid), ref = configRef(db, tid), jobId = documentId(p.jobId);
  const bytes = resumeBuffer(p.resumePdf);
  const now = Date.now(), day = recruitmentDate(now);
  const ip = hash(tid + ":" + day + ":" + String(req.rawRequest?.ip || "unknown")).slice(0,40);
  const rate = ref.collection("limits").doc(day);
  return db.runTransaction(async tx => {
    const [ts, cs] = await Promise.all([tx.get(tenant), tx.get(ref)]);
    meter.firestoreReads += 2;
    const settings = ts.data(), config = fromConfig(cs), job = config.jobs.find(item => item.id === jobId);
    if (!accessAllowed(settings) || !publicRecruitmentEnabled(settings) || publicPath(tid, settings) !== path ||
        !job || !jobIsOpen(job, now)) fail("Esta vaga não está disponível.", "not-found");
    const applicant = validation(() => validateRecruitmentApplication(p.application, job, config.settings, Boolean(bytes)));
    const app = applicationCollection(ref, jobId).doc(hash(applicant.email));
    const [prior, limit] = await Promise.all([tx.get(app), tx.get(rate)]);
    meter.firestoreReads += 2;
    // Resposta idempotente: não divulga a existência de candidatura de outro candidato.
    if (prior.exists) return { ok:true };
    const quota = limit.data() || { total:0, byIp:{} };
    const byIp = quota.byIp || {};
    if ((quota.total || 0) >= 200 || (byIp[ip] || 0) >= 12) fail("Limite de candidaturas atingido. Tente novamente amanhã.", "resource-exhausted");
    const chunks = bytes ? Math.ceil(bytes.length / RESUME_CHUNK_BYTES) : 0;
    // PDF privado em pequenos documentos separados: não vai ao workspace/cache,
    // não é lido na listagem e é gravado atomicamente com a candidatura.
    tx.create(app, { ...applicant, jobId, jobTitle:job.title, status:"new", createdAt:new Date(now).toISOString(),
      resumeChunks:chunks, resumeSize:bytes?.length || 0 });
    for (let i=0;i<chunks;i++) {
      tx.create(app.collection("resume").doc(String(i)), { bytes:bytes.subarray(i*RESUME_CHUNK_BYTES,(i+1)*RESUME_CHUNK_BYTES) });
    }
    tx.set(rate, { total:(quota.total || 0)+1, byIp:{ ...byIp, [ip]:(byIp[ip] || 0)+1 } });
    meter.firestoreWrites += 2+chunks;
    meter.authorized = true; meter.tenantId = tid; meter.uid = null;
    return { ok:true };
  });
}
export async function handleRecruitment(db, req, meter) {
  const p = req.data || {}, action = p.action;
  if (action === "apply") return publicApply(db, req, meter);
  const { tenant, member, ref, tid, peopleAccess } = await readOwner(db, req, meter);
  if (PEOPLE_ACTIONS.includes(action)) {
    return handlePeopleDevelopment(db, p, {
      tenantId:tid, uid:req.auth.uid, ref, meter, fail,
      authorize:async tx => {
        const [ts, ms] = await Promise.all([tx.get(tenant), tx.get(member)]);
        meter.firestoreReads += 2;
        if (!accessAllowed(ts.data()) || !canManagePeopleDevelopment(ts.data(), ms.data()))
          fail("Sem permissão para desenvolvimento de pessoas.", "permission-denied");
      },
    });
  }
  if (action === "read") {
    const snap = await ref.get(); meter.firestoreReads++;
    return fromConfig(snap);
  }
  if (["saveSettings","saveJob","deleteJob"].includes(action)) {
    return db.runTransaction(async tx => {
      const [ts, ms, cs] = await Promise.all([tx.get(tenant), tx.get(member), tx.get(ref)]);
      meter.firestoreReads += 3;
      if (!accessAllowed(ts.data()) || !canManageRecruitment(ts.data(), ms.data())) fail("Sem acesso ao recrutamento.", "permission-denied");
      const config = fromConfig(cs);
      if (action === "saveSettings") {
        const next = validation(() => validateRecruitmentSettings(p.settings));
        // Um e-mail global não pode ser removido se uma vaga aberta ainda depender dele.
        for (const job of config.jobs) if (job.status === "open") validation(() => validateRecruitmentJob(job, next));
        config.settings = next;
      } else if (action === "saveJob") {
        const jobId = p.jobId ? documentId(p.jobId) : randomUUID();
        const existing = config.jobs.find(job => job.id === jobId);
        if (p.jobId && !existing) fail("Vaga não encontrada.", "not-found");
        if (!existing && config.jobs.length >= MAX_RECRUITMENT_JOBS) fail("Limite de 50 vagas cadastradas. Exclua vagas sem candidaturas.");
        const job = validation(() => validateRecruitmentJob(p.job, config.settings));
        const saved = { ...job, id:jobId, createdAt:existing?.createdAt || new Date().toISOString(), updatedAt:new Date().toISOString() };
        config.jobs = existing ? config.jobs.map(item => item.id === jobId ? saved : item) : [saved,...config.jobs];
      } else {
        const jobId = documentId(p.jobId);
        const existing = config.jobs.find(job => job.id === jobId);
        if (!existing || existing.status === "open") fail("Encerre a vaga antes de excluir.");
        const apps = await tx.get(applicationCollection(ref, jobId).limit(1));
        meter.firestoreReads += Math.max(1,apps.size);
        if (!apps.empty) fail("A vaga possui candidaturas. Exclua os dados dos candidatos antes de remover a vaga.", "failed-precondition");
        config.jobs = config.jobs.filter(j => j.id !== jobId);
      }
      writeConfiguration(tx, ref, config, meter);
      return config;
    });
  }
  const jobId = documentId(p.jobId);
  const config = fromConfig(await ref.get()); meter.firestoreReads++;
  if (!config.jobs.some(job => job.id === jobId)) fail("Vaga não encontrada.", "not-found");
  const apps = applicationCollection(ref, jobId);
  if (action === "applications") {
    let query = apps.orderBy("createdAt","desc").limit(51);
    if (p.cursor) {
      const cursor = await apps.doc(documentId(p.cursor)).get(); meter.firestoreReads++;
      if (!cursor.exists) fail("Atualize a lista de candidaturas.", "failed-precondition");
      query = query.startAfter(cursor);
    }
    const snap = await query.get(); meter.firestoreReads += Math.max(1,snap.size);
    return { applications:snap.docs.slice(0,50).map(doc => {
      const { personId, ...data } = doc.data();
      return { id:doc.id, ...data, hasPerson:Boolean(personId), ...(peopleAccess && personId ? {personId} : {}) };
    }), nextCursor:snap.size > 50 ? snap.docs[49].id : null };
  }
  const app = apps.doc(documentId(p.applicationId));
  if (action === "download") {
    const snapshot = await app.get(); meter.firestoreReads++;
    if (!snapshot.exists || !(snapshot.data().resumeChunks > 0 && snapshot.data().resumeChunks <= 3)) fail("Currículo não encontrado.", "not-found");
    const docs = await Promise.all(Array.from({ length:snapshot.data().resumeChunks },(_,i) => app.collection("resume").doc(String(i)).get()));
    meter.firestoreReads += docs.length;
    if (docs.some(doc => !doc.exists)) fail("Currículo indisponível.", "not-found");
    return { pdf:Buffer.concat(docs.map(doc => Buffer.from(doc.data().bytes))).toString("base64") };
  }
  if (!["status","deleteApplication"].includes(action)) fail("Operação inválida.");
  return db.runTransaction(async tx => {
    const [ts, ms, snap] = await Promise.all([tx.get(tenant), tx.get(member), tx.get(app)]);
    meter.firestoreReads += 3;
    if (!accessAllowed(ts.data()) || !canManageRecruitment(ts.data(), ms.data())) fail("Sem acesso ao recrutamento.", "permission-denied");
    if (!snap.exists) fail("Candidatura não encontrada.", "not-found");
    if (action === "status") {
      if (!APPLICATION_STATUSES.includes(p.status)) fail("Situação inválida.");
      if (snap.data().personId && p.status !== "accepted") fail("A candidatura já originou uma ficha de colaborador.", "failed-precondition");
      tx.update(app, { status:p.status, updatedAt:new Date().toISOString() });
      meter.firestoreWrites++;
    } else {
      for (let i=0;i<Math.min(3,snap.data().resumeChunks || 0);i++) {
        tx.delete(app.collection("resume").doc(String(i))); meter.firestoreWrites++;
      }
      tx.delete(app); meter.firestoreWrites++;
    }
    return { ok:true };
  });
}
