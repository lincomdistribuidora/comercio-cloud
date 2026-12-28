import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { isPlatformOperator } from "./domain/platformOperator.js";
import { EMPTY_PREFERENCES, validatePersonalPreferences, aggregatePreferences } from "./domain/personalPreferences.js";

export const personalPreferences = onCall({region:"southamerica-east1"}, async req => {
  if (!req.auth?.uid) throw new HttpsError("unauthenticated","Entre na sua conta.");
  if (req.auth.token.orbitaEmployee === true) throw new HttpsError("permission-denied","Utilize sua conta pessoal.");
  const collection = getFirestore().collection("userPersonalPreferences");
  const ref = collection.doc(req.auth.uid);
  const action = req.data?.action;
  if (action === "get") {
    const snap = await ref.get();
    const {birthDate="",gender="",colors=[],consent=false} = snap.data() || EMPTY_PREFERENCES;
    return {birthDate,gender,colors,consent};
  }
  if (action === "clear") { await ref.delete(); return EMPTY_PREFERENCES; }
  if (action === "save") {
    let values;
    try { values = validatePersonalPreferences(req.data?.preferences); }
    catch (error) { throw new HttpsError("invalid-argument", error.message); }
    if (!values.consent) await ref.delete();
    else await ref.set({...values, updatedAt:FieldValue.serverTimestamp()});
    return values;
  }
  if (action === "summary") {
    if (!isPlatformOperator(req.auth.token)) throw new HttpsError("permission-denied","Acesso exclusivo da administração da plataforma.");
    const snap = await collection.limit(5001).get();
    return {...aggregatePreferences(snap.docs.slice(0,5000).map(doc => doc.data())), truncated:snap.size > 5000};
  }
  throw new HttpsError("invalid-argument","Ação inválida.");
});
