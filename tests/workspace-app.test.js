import test from "node:test";
import assert from "node:assert/strict";
import { workspaceAppMemberships, workspaceAppRequest, workspaceAppUrl, workspaceManifestUrl } from "../src/domain/workspaceApp.js";
import "../public/workspace-manifest.js";

const store = "/conta-loja/loja-play/login";
const rows = [{ id: "play", member: { role: "owner" } }, { id: "other", member: { role: "owner" } }, { id: "play", member: { role: "seller" } }];
test("os atalhos restringem a empresa e o perfil autenticado, inclusive ao trocar de conta", () => {
  const adm = workspaceAppRequest(new URL("https://example.com" + workspaceAppUrl("adm", "play", store)));
  const seller = workspaceAppRequest(new URL("https://example.com" + workspaceAppUrl("seller", "play", store)));
  assert.deepEqual(workspaceAppMemberships(rows, adm), [rows[0]]);
  assert.deepEqual(workspaceAppMemberships(rows, seller), [rows[2]]);
  assert.deepEqual(workspaceAppMemberships([rows[1]], adm), []);
  assert.deepEqual(workspaceAppMemberships([rows[0]], seller), []);
  assert.equal(workspaceAppRequest(new URL("https://example.com/?tenant=play")), null);
  assert.equal(workspaceAppUrl("seller", "../invalid", store), "");
});
test("os manifestos têm nome, identidade e início distintos por empresa e perfil", () => {
  const manifest = (role, tenant, name) => globalThis.orbitaWorkspaceManifest(new URL("https://example.com" + workspaceManifestUrl(role, tenant, name, store)).searchParams);
  const adm = manifest("adm", "play", "Play Bebidas"), seller = manifest("seller", "play", "Play Bebidas");
  assert.equal(adm.name, "Órbita ADM - Play Bebidas");
  assert.equal(seller.name, "Órbita VENDAS - Play Bebidas");
  assert.notEqual(adm.id, seller.id);
  assert.notEqual(adm.id, manifest("adm", "other", "Play Bebidas").id);
  assert.equal(adm.id, manifest("adm", "play", "Novo nome").id);
  assert.equal(new URL(seller.start_url, "https://example.com").searchParams.get("store"), store);
  assert.equal(workspaceAppRequest(new URL(seller.start_url, "https://example.com")).tenant, "play");
  assert.equal(globalThis.orbitaWorkspaceManifest(new URLSearchParams("role=admin&tenant=play&name=x")), null);
});
