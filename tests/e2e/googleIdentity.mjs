// Shared only by browser tests and their dedicated Vite build.
export const googleFixtureKey = "orbita-e2e-google-account";

export function emulatorGoogleIdentity({ mode, origin, projectId, apiKey, emulator, providerId, account }) {
  if (mode !== "e2e" ||
    origin !== "http://127.0.0.1:4178" ||
    projectId !== "demo-orbita-e2e" || apiKey !== "fake-e2e-key" ||
    !emulator || !["127.0.0.1", "localhost"].includes(emulator.host) || emulator.port !== 9099 ||
    providerId !== "google.com") {
    throw new Error("Auth E2E: ambiente Google emulado obrigatório.");
  }
  if (!account || !/^e2e_[a-z]+$/.test(account.uid) ||
    typeof account.email !== "string" || !account.email.includes("@") ||
    typeof account.name !== "string" || !account.name) {
    throw new Error("Auth E2E: conta de teste ausente ou inválida.");
  }
  return JSON.stringify({
    sub: "google-" + account.uid,
    email: account.email,
    email_verified: true,
    name: account.name,
  });
}
