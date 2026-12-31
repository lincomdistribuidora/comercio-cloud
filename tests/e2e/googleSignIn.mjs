import { GoogleAuthProvider, signInWithCredential, getIdTokenResult, signOut } from "firebase/auth";
import { emulatorGoogleIdentity, googleFixtureKey } from "./googleIdentity.mjs";

// This module is aliased only in the E2E build. Never add it to normal app
// imports or replace Firebase authorization with local storage.
export async function signInGoogle(auth, provider) {
  const account = JSON.parse(sessionStorage.getItem(googleFixtureKey) || "null");
  sessionStorage.removeItem(googleFixtureKey);
  const token = emulatorGoogleIdentity({
    mode: import.meta.env.MODE,
    origin: location.origin,
    projectId: auth.app.options.projectId,
    apiKey: auth.app.options.apiKey,
    emulator: auth.emulatorConfig,
    providerId: provider.providerId,
    account,
  });
  const result = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
  const claims = await getIdTokenResult(result.user);
  if (result.user.uid !== account.uid || claims.signInProvider !== "google.com") {
    await signOut(auth);
    throw new Error("Auth E2E: UID ou provedor Google inesperado.");
  }
  return result;
}
