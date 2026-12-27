import { createHash, randomUUID } from "node:crypto";
import { validRecruitmentId } from "./domain/recruitment.js";
import { maskCpf, normalizeCpf, validateDevelopmentEvent, validatePerson } from "./domain/peopleDevelopment.js";

export const PEOPLE_ACTIONS = Object.freeze([
  "peopleList","personFind","personGet","personSave","personDelete","developmentList","developmentSave","developmentDelete",
]);
const pageSize = 25;
const personKey = (tenantId, cpf) => createHash("sha256").update(tenantId + ":people:" + cpf).digest("hex");
const publicDirectoryEntry = (doc) => {
  const { name, cpf, role, department, status, admissionDate } = doc.data();
  return { id:doc.id, name, cpfMasked:maskCpf(cpf), role, department, status, admissionDate };
};
const record = snap => ({ ...snap.data(), id:snap.id });

/** Somente chamado após autenticação; autorização é novamente lida dentro de
 * cada transação, antes dos dados privados. Nada é copiado para o workspace. */
export async function handlePeopleDevelopment(db, params, context) {
  const { tenantId, uid, ref, meter, fail, authorize } = context;
  const { action } = params;
  const people = ref.collection("people");
  const id = (value) => validRecruitmentId(value) ? value : fail("Identificador inválido.");
  const validation = (fn) => {
    try { return fn(); } catch (error) { return fail(error.message); }
  };
  const get = async (tx, doc) => {
    const snap = await tx.get(doc);
    meter.firestoreReads += Math.max(1,snap.size || 0);
    return snap;
  };
  const requirePerson = snap => {
    if (!snap.exists) fail("Ficha do colaborador não encontrada.", "not-found");
    return record(snap);
  };
  const listPage = async (tx, collection, field, project) => {
    let query = collection.orderBy(field,"desc").limit(pageSize+1);
    if (params.cursor) {
      const cursor = await get(tx,collection.doc(id(params.cursor)));
      if (!cursor.exists) fail("Atualize a lista antes de continuar.", "failed-precondition");
      query = query.startAfter(cursor);
    }
    const snap = await get(tx,query);
    return { rows:snap.docs.slice(0,pageSize).map(project), nextCursor:snap.size > pageSize ? snap.docs[pageSize-1].id : null };
  };
  return db.runTransaction(async tx => {
    await authorize(tx);
    if (action === "peopleList") return listPage(tx,people,"createdAt",publicDirectoryEntry);
    if (action === "personFind") {
      const cpf = validation(()=>normalizeCpf(params.cpf));
      const snap = await get(tx,people.doc(personKey(tenantId,cpf)));
      return { person:snap.exists ? record(snap) : null };
    }
    if (action === "personSave") {
      const value = validation(()=>validatePerson(params.person));
      const key = personKey(tenantId,value.cpf);
      const editing = Boolean(params.personId);
      if (editing && id(params.personId) !== key) fail("O CPF identifica a ficha e não pode ser alterado. Corrija o cadastro antes de inserir histórico.");
      const personRef = people.doc(key), prior = await get(tx,personRef);
      if (editing && !prior.exists) fail("Ficha não encontrada.", "not-found");
      if (!editing && prior.exists) fail("Este CPF já possui ficha nesta empresa. Consulte a ficha existente.", "already-exists");
      if (editing && params.source) fail("A origem de uma ficha não pode ser alterada.");
      let source = prior.data()?.source || { type:"manual" };
      let appRef = null;
      if (!editing && params.source) {
        const jobId = id(params.source.jobId), applicationId = id(params.source.applicationId);
        appRef = ref.collection("jobs").doc(jobId).collection("applications").doc(applicationId);
        const app = await get(tx,appRef);
        if (!app.exists || app.data().status !== "accepted") fail("A candidatura precisa estar na etapa Selecionada.", "failed-precondition");
        if (app.data().personId) fail("Esta candidatura já foi vinculada a uma ficha.", "already-exists");
        source = { type:"recruitment", jobId, applicationId, jobTitle:app.data().jobTitle || "" };
      }
      const now = new Date().toISOString();
      const person = { ...value, source, createdAt:prior.data()?.createdAt || now, createdBy:prior.data()?.createdBy || uid,
        updatedAt:now, updatedBy:uid };
      if (editing) tx.set(personRef,person); else tx.create(personRef,person);
      meter.firestoreWrites++;
      if (appRef) {
        tx.update(appRef,{personId:key, hiredAt:now});
        meter.firestoreWrites++;
      }
      return { person:{...person,id:key} };
    }
    const personRef = people.doc(id(params.personId));
    const person = requirePerson(await get(tx,personRef));
    if (action === "personGet") return {person};
    const history = personRef.collection("development");
    if (action === "developmentList") return listPage(tx,history,"date",record);
    if (action === "personDelete") {
      // Não deixa subcoleções órfãs. A exclusão dos registros existentes é explícita.
      const rows = await get(tx,history.limit(1));
      if (!rows.empty) fail("Exclua os registros de desenvolvimento antes de excluir a ficha.", "failed-precondition");
      let appRef = null, app = null;
      if (person.source?.type === "recruitment") {
        appRef = ref.collection("jobs").doc(id(person.source.jobId)).collection("applications").doc(id(person.source.applicationId));
        app = await get(tx,appRef);
      }
      if (app?.exists && app.data().personId === person.id) {
        tx.update(appRef,{personId:null,hiredAt:null});
        meter.firestoreWrites++;
      }
      tx.delete(personRef); meter.firestoreWrites++;
      return {ok:true};
    }
    if (!["developmentSave","developmentDelete"].includes(action)) fail("Operação inválida.");
    const eventRef = history.doc(params.eventId ? id(params.eventId) : randomUUID());
    const prior = params.eventId ? await get(tx,eventRef) : null;
    if (params.eventId && !prior.exists) fail("Registro não encontrado.", "not-found");
    if (action === "developmentDelete") {
      if (!params.eventId) fail("Identificador do registro obrigatório.");
      tx.delete(eventRef); meter.firestoreWrites++;
      return {ok:true};
    }
    const event = validation(()=>validateDevelopmentEvent(params.event));
    const now = new Date().toISOString();
    const saved = {...event, createdAt:prior?.data()?.createdAt || now, createdBy:prior?.data()?.createdBy || uid, updatedAt:now, updatedBy:uid};
    if (prior?.exists) tx.set(eventRef,saved); else tx.create(eventRef,saved);
    meter.firestoreWrites++;
    return { event:{...saved,id:eventRef.id} };
  });
}
