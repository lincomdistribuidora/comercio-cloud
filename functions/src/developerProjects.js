import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { validateDeveloperProject, publicDeveloperProject } from "./domain/developerProject.js";
import { collaborationProfiles } from "./domain/collaborationProfiles.js";

export const developerProjects = onCall({region:"southamerica-east1"}, async request => {
  const db = getFirestore(), collection = db.collection("developerProjects");
  const action = request.data?.action;
  if (action === "directory") {
    const snapshot = await collection.where("published","==",true).limit(100).get();
    const owners = [...new Set(snapshot.docs.map(doc=>doc.get("ownerUid")).filter(Boolean))];
    const profiles = owners.length ? await db.getAll(...owners.map(uid=>db.collection("developerContributors").doc(uid))) : [];
    const active = new Set(profiles.filter(doc=>doc.get("status")==="active").map(doc=>doc.id));
    return {projects:snapshot.docs.filter(doc=>active.has(doc.get("ownerUid")) && doc.get("kind")==="template" && doc.get("rightsConfirmed")===true).map(doc=>publicDeveloperProject(doc.id,doc.data()))};
  }
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated","Entre na sua conta.");
  if (request.auth.token.orbitaEmployee === true) throw new HttpsError("permission-denied","Acesso restrito à loja.");
  const partnerRef = db.collection("partners").doc(uid), devRef = db.collection("developerContributors").doc(uid);
  const [partner, developer] = await Promise.all([partnerRef.get(),devRef.get()]);
  if (!partner.exists || !collaborationProfiles(partner.get("profiles"),developer.data()).developer)
    throw new HttpsError("permission-denied","Ative o perfil de desenvolvedor.");
  if (action === "list") {
    const result = await collection.where("ownerUid","==",uid).limit(100).get();
    return {projects:result.docs.map(doc=>{ const {ownerUid:_ownerUid,createdAt:_createdAt,updatedAt:_updatedAt,...project}=doc.data(); return {...project,id:doc.id}; })};
  }
  if (action !== "save") throw new HttpsError("invalid-argument","Operação inválida.");
  let project;
  try { project = validateDeveloperProject(request.data?.project); }
  catch (cause) { throw new HttpsError("invalid-argument",cause.message); }
  const id = request.data?.id;
  if (id && (typeof id !== "string" || !/^[A-Za-z0-9]{20}$/.test(id))) throw new HttpsError("invalid-argument","Projeto inválido.");
  const ref = id ? collection.doc(id) : collection.doc();
  return db.runTransaction(async tx=>{
    const [current, dev, collaboration] = await Promise.all([tx.get(ref),tx.get(devRef),tx.get(partnerRef)]);
    if (!collaboration.exists || !collaborationProfiles(collaboration.get("profiles"),dev.data()).developer) throw new HttpsError("permission-denied","Ative o perfil DEV.");
    if (id && (!current.exists || current.get("ownerUid")!==uid)) throw new HttpsError("not-found","Projeto não encontrado.");
    if (project.published && dev.get("status")!=="active") throw new HttpsError("permission-denied","A publicação exige perfil DEV aprovado.");
    tx.set(ref,{...project,ownerUid:uid,createdAt:current.get("createdAt")||FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
    return {project:{...project,id:ref.id}};
  });
});
