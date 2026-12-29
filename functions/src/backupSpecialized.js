import { HttpsError } from "firebase-functions/v2/https";
import { FieldPath, Timestamp, GeoPoint, DocumentReference } from "firebase-admin/firestore";
import { SPECIALIZED_BACKUP_GROUPS, TRANSPORT_BACKUP_KINDS, specializedGroupFor } from "./domain/backupCoverage.js";

const MAX_ROWS=20000, MAX_BYTES=5*1024*1024;
const fail=message=>{throw new HttpsError("failed-precondition",message);};
// Callable/JSON must preserve PDFs and Firestore scalar types without lossy conversion.
export function portableBackupValue(value) {
  if(value instanceof Timestamp) return { $orbitaType:"timestamp", seconds:value.seconds, nanoseconds:value.nanoseconds };
  if(Buffer.isBuffer(value) || value instanceof Uint8Array) return { $orbitaType:"bytes", base64:Buffer.from(value).toString("base64") };
  if(value instanceof GeoPoint) return { $orbitaType:"geoPoint", latitude:value.latitude,longitude:value.longitude };
  if(value instanceof DocumentReference) return { $orbitaType:"reference",path:value.path };
  if(value instanceof Date) return { $orbitaType:"timestamp",seconds:Math.floor(value.getTime()/1000),nanoseconds:(value.getTime()%1000)*1000000 };
  if(Array.isArray(value)) return value.map(portableBackupValue);
  if(value && typeof value==="object") return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,portableBackupValue(item)]));
  if(typeof value==="number" && !Number.isFinite(value)) fail("Número não finito no backup especializado.");
  return value;
}
// Called only after tenantData authorizes the current owner. Each group is a
// bounded read, independent of enabled modules, including disabled-module history.
export async function exportSpecializedGroup(tenant, group, meter) {
  if(!SPECIALIZED_BACKUP_GROUPS.includes(group)) throw new HttpsError("invalid-argument","Grupo de backup inválido.");
  const rows=[], dir=tenant.path+"/";
  let bytes=0, inspected=0;
  function checkBudget() {
    if(inspected>MAX_ROWS || rows.length>MAX_ROWS || bytes>MAX_BYTES)
      fail("O grupo "+group+" excede o limite de 20.000 registros ou 5 MB. Nenhum backup parcial foi gerado.");
  }
  function add(doc) {
    if(!doc.exists) return;
    if(!doc.ref.path.startsWith(dir)) fail("Registro fora da empresa.");
    const path=doc.ref.path.slice(dir.length);
    if(specializedGroupFor(path)!==group) fail("Registro fora da cobertura do backup.");
    const row={path,data:portableBackupValue(doc.data())};
    bytes+=Buffer.byteLength(JSON.stringify(row)); rows.push(row); checkBudget();
  }
  async function doc(ref) {
    const snap=await ref.get(); meter.firestoreReads++; inspected++; checkBudget(); add(snap);
  }
  async function collection(ref, children) {
    let after;
    do {
      let q=ref.orderBy(FieldPath.documentId()).limit(100);
      if(after) q=q.startAfter(after);
      const result=await q.get();
      meter.firestoreReads+=Math.max(1,result.size); inspected+=result.size; checkBudget();
      for(const d of result.docs) {
        add(d);
        if(children) await children(d.ref);
      }
      after=result.size===100?result.docs.at(-1).id:null;
    } while(after);
  }
  // Firestore may have subcollections below missing parent documents (jobs,
  // communication threads). listDocuments explicitly includes these references.
  async function parents(ref, visit) {
    const refs=await ref.listDocuments();
    inspected+=refs.length; meter.firestoreReads+=Math.max(1,refs.length); checkBudget();
    for(const r of refs) await visit(r);
  }
  if(group==="recruitment") {
    const root=tenant.collection("private").doc("recruitment");
    await doc(root);
    for(const name of ["settings","attendance","agenda","developmentMetrics"]) await collection(root.collection(name));
    await collection(root.collection("people"), p=>collection(p.collection("development")));
    await parents(root.collection("jobs"), j=>collection(j.collection("applications"), a=>collection(a.collection("resume"))));
  } else if(group==="transport") {
    await collection(tenant.collection("transportRouteGeometries"));
    for(const kind of TRANSPORT_BACKUP_KINDS) {
      const history=r=>collection(r.collection("history"));
      const children=kind==="scaleModels" ? async model=>{
        for(const name of ["tables","duties","staff"]) await collection(model.collection(name),history);
        await history(model);
      } : ["workRules","scaleConfiguration","operationalConfiguration","operationEvents","videoRequests","legalCases"].includes(kind)?history:undefined;
      await collection(tenant.collection("transportData").doc(kind).collection("records"),children);
    }
  } else if(group==="quality") {
    await doc(tenant.collection("quality").doc("managementSystem"));
  } else {
    await collection(tenant.collection("communicationChannels"));
    await parents(tenant.collection("communicationThreads"), t=>collection(t.collection("messages")));
  }
  return {group,records:rows,readAt:new Date().toISOString()};
}
