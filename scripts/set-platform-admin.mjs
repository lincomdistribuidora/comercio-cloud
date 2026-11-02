import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
/** Script administrativo: execute na pasta functions com credenciais Google externas ao projeto. */
initializeApp({ credential: applicationDefault() });
const uid = process.argv[2];
if (!uid) throw new Error("Informe o UID: node set-platform-admin.mjs UID");
const user = await getAuth().getUser(uid);
await getAuth().setCustomUserClaims(uid, {
  ...user.customClaims,
  platformAdmin: true,
});
console.log("Claim atribuída. Saia e entre novamente no aplicativo.");
