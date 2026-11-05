import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
const [projectId, uid] = process.argv.slice(2);
if (!projectId || !uid)
  throw Error("Uso: node scripts/platform-admin.mjs ID_PROJETO UID_USUARIO");
initializeApp({ credential: applicationDefault(), projectId });
const auth = getAuth(),
  user = await auth.getUser(uid);
await auth.setCustomUserClaims(uid, {
  ...user.customClaims,
  platformAdmin: true,
});
console.log(
  "Permissão de operador atribuída. Saia e entre novamente no Órbita.",
);
