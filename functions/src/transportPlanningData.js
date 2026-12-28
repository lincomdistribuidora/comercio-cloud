import { HttpsError } from "firebase-functions/v2/https";
import { FieldPath, FieldValue, getFirestore } from "firebase-admin/firestore";
import { digest, prepareItinerary, itineraryDecision, prepareWorkRule, prepareImportedEmployee } from "./domain/transportPlanningRules.js";

const ACTIONS = new Set(["importItineraries", "listItineraries", "getItineraryGeometry", "listWorkRules", "saveWorkRule", "importEmployees", "listEmployeesPage"]);
export const isTransportPlanningDataAction = (action) => ACTIONS.has(action);
function fail(message, code = "invalid-argument") { throw new HttpsError(code, message); }
function prepare(fn, value) {
  try { return fn(value); } catch (error) { fail(error.message); }
}
function cursor(value) {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) fail("Cursor inválido.");
  return value;
}
function filter(value) {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || value.length > 80 || /\p{Cc}/u.test(value)) fail("Filtro inválido.");
  return value.trim();
}
function requirePermission(condition) {
  if (!condition) fail("Seu perfil não tem permissão para esta operação.", "permission-denied");
}
const recordsFor = (ref, kind) => ref.collection("transportData").doc(kind).collection("records");
async function page(query, after, size) {
  let q = query.orderBy(FieldPath.documentId());
  if (after) q = q.startAfter(after);
  const docs = (await q.limit(size + 1).get()).docs;
  const rows = docs.slice(0,size);
  return { rows: rows.map(doc => ({ ...doc.data(), id: doc.id })), nextCursor: docs.length > size ? rows.at(-1).id : "" };
}
export async function handleTransportPlanningData({ action, data, tenantRef, uid, member, enabledModules, hasPermission, db = getFirestore() }) {
  const canPlan = enabledModules.has("transport_planning") && hasPermission("transport.plan");
  const canAdmin = enabledModules.has("transport_traffic_admin") && hasPermission("transport.admin");
  const canStaff = enabledModules.has("transport_staff") && (hasPermission("transport.staff") || hasPermission("employees.manage"));
  // Do not let self-service portals retrieve the employee directory or private rules.
  requirePermission(!["driver","collector"].includes(member.role));
  if (action === "listEmployeesPage") {
    const canRead = canStaff ||
      (enabledModules.has("transport_scheduling") && hasPermission("transport.shifts")) ||
      (enabledModules.has("transport_traffic_ops") && hasPermission("transport.operations")) ||
      (enabledModules.has("transport_workpoints") && hasPermission("transport.attendance"));
    requirePermission(canRead);
    return page(recordsFor(tenantRef,"employees"), cursor(data.cursor), 250);
  }
  if (action === "listItineraries") {
    requirePermission(canPlan);
    let query = recordsFor(tenantRef,"pontualItineraries");
    const lineCode = filter(data.lineCode);
    if (lineCode) query = query.where("lineCode","==",lineCode);
    return page(query, cursor(data.cursor), 50);
  }
  if (action === "getItineraryGeometry") {
    requirePermission(canPlan);
    if (typeof data.geometryId !== "string" || !/^[a-f0-9]{64}$/.test(data.geometryId)) fail("Geometria inválida.");
    const doc = await tenantRef.collection("transportRouteGeometries").doc(data.geometryId).get();
    if (!doc.exists) fail("Trajeto não encontrado.", "not-found");
    return { coordinates: String(doc.data()?.coordinates || "").split(" ").filter(Boolean) };
  }
  if (action === "importItineraries") {
    requirePermission(canPlan);
    if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 15 || JSON.stringify(data.rows).length > 2000000) fail("Envie até 15 itinerários por lote (máximo 2 MB).");
    const entries = data.rows.map(row => prepare(prepareItinerary,row));
    if (new Set(entries.map(e => e.id)).size !== entries.length) fail("Vigência repetida no lote.");
    const versions = recordsFor(tenantRef,"pontualItineraries");
    const geometries = tenantRef.collection("transportRouteGeometries");
    return db.runTransaction(async tx => {
      const versionRefs = entries.map(entry => versions.doc(entry.id));
      const geoRefs = [...new Set(entries.map(entry => entry.geometryId))].map(id => geometries.doc(id));
      const [vs, gs] = await Promise.all([Promise.all(versionRefs.map(ref=>tx.get(ref))), Promise.all(geoRefs.map(ref=>tx.get(ref)))]);
      const found = new Set(gs.filter(s => s.exists).map(s => s.id));
      const result = { created: 0, closed: 0, skipped: 0, conflicts: [], newGeometries: 0 };
      for (let i=0;i<entries.length;i++) {
        const entry=entries[i], before=vs[i].exists ? vs[i].data() : null;
        const decision=itineraryDecision(before,entry.metadata);
        if (decision === "conflict") { result.conflicts.push({ lineCode:entry.metadata.lineCode, itineraryCode:entry.metadata.itineraryCode, startDate:entry.metadata.startDate }); continue; }
        if (decision === "skip") { result.skipped++; continue; }
        if (!found.has(entry.geometryId)) {
          tx.create(geometries.doc(entry.geometryId), { coordinates:entry.coords, coordinateCount:entry.metadata.coordinateCount, createdAt:FieldValue.serverTimestamp() });
          found.add(entry.geometryId); result.newGeometries++;
        }
        if (decision === "create") {
          tx.create(versionRefs[i], { ...entry.metadata, createdAt:FieldValue.serverTimestamp(), createdBy:uid });
          result.created++;
        } else {
          tx.update(versionRefs[i], { endDate:entry.metadata.endDate, openEnd:false, updatedAt:FieldValue.serverTimestamp(), updatedBy:uid });
          result.closed++;
        }
      }
      return result;
    });
  }
  if (action === "listWorkRules") {
    requirePermission(canAdmin);
    const docs = await recordsFor(tenantRef,"workRules").orderBy(FieldPath.documentId(),"desc").limit(100).get();
    return { rows:docs.docs.map(doc => ({ ...doc.data(), id:doc.id })) };
  }
  if (action === "saveWorkRule") {
    requirePermission(canAdmin);
    const record=prepare(prepareWorkRule,data.record), ref=recordsFor(tenantRef,"workRules").doc(record.effectiveDate);
    return db.runTransaction(async tx => {
      const snap=await tx.get(ref), version=snap.exists ? Number(snap.data()?.version) || 1 : 0;
      if (snap.exists && Object.keys(record).every(key => snap.data()?.[key] === record[key])) return { ok:true, version };
      if (snap.exists) tx.create(ref.collection("history").doc(String(version)), {...snap.data(), replacedAt:FieldValue.serverTimestamp(), replacedBy:uid});
      tx.set(ref,{...record,version:version+1,updatedAt:FieldValue.serverTimestamp(),updatedBy:uid});
      return {ok:true,version:version+1};
    });
  }
  if (action === "importEmployees") {
    requirePermission(canStaff);
    if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 40 || JSON.stringify(data.rows).length > 200000) fail("Envie até 40 colaboradores por lote.");
    const entries=data.rows.map(row=>prepare(prepareImportedEmployee,row));
    if(new Set(entries.map(e=>e.employeeCode)).size!==entries.length)fail("Matrículas repetidas no lote.");
    const collection=recordsFor(tenantRef,"employees");
    return db.runTransaction(async tx=>{
      const refs=entries.map(e=>collection.doc("mat_"+digest(e.employeeCode)));
      const [matches, targets]=await Promise.all([Promise.all(entries.map(e=>tx.get(collection.where("employeeCode","==",e.employeeCode).limit(2)))),Promise.all(refs.map(ref=>tx.get(ref)))]);
      const result={created:0,updated:0,skipped:0,conflicts:[]};
      for(let i=0;i<entries.length;i++){
        const entry=entries[i], docs=matches[i].docs;
        if(docs.length>1 || (targets[i].exists&&targets[i].data()?.employeeCode!==entry.employeeCode)){result.conflicts.push(entry.employeeCode);continue;}
        const existing=docs[0] || (targets[i].exists ? targets[i] : null);
        if(existing){
          if(Object.keys(entry).every(k=>existing.data()?.[k]===entry[k])){result.skipped++;continue;}
          tx.set(existing.ref,{...entry,updatedBy:uid,updatedAt:FieldValue.serverTimestamp()},{merge:true});result.updated++;
        }else{
          tx.create(refs[i],{active:true,...entry,createdBy:uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp(),version:1});result.created++;
        }
      }
      return result;
    });
  }
  fail("Ação inválida.");
}
