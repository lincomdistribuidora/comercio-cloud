import test from "node:test";
import assert from "node:assert/strict";
import { emulatorGoogleIdentity } from "./e2e/googleIdentity.mjs";

const config = {
  mode: "e2e", origin: "http://127.0.0.1:4178",
  projectId: "demo-orbita-e2e", apiKey: "fake-e2e-key",
  emulator: { host: "127.0.0.1", port: 9099 }, providerId: "google.com",
  account: { uid: "e2e_owner", email: "owner@example.test", name: "Owner E2E" },
};

test("credencial Google emulada corresponde ao provedor vinculado pelo seed", () => {
  assert.deepEqual(JSON.parse(emulatorGoogleIdentity(config)), {
    sub: "google-e2e_owner", email: "owner@example.test", email_verified: true, name: "Owner E2E",
  });
});

test("credenciais E2E falham fora do projeto, origem e emulador dedicados", () => {
  for (const change of [
    { mode: "production" }, { mode: "emulator" }, { origin: "https://example.test" },
    { projectId: "comercio-cloud" }, { apiKey: "production" }, { emulator: null },
    { emulator: { host: "example.test", port: 9099 } },
    { emulator: { host: "127.0.0.1", port: 8080 } }, { providerId: "password" },
    { account: null }, { account: { ...config.account, uid: "other-user" } },
  ]) assert.throws(() => emulatorGoogleIdentity({ ...config, ...change }), /Auth E2E/);
});
