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

import { workspaceInstallUrl, workspaceInstallRequested, devInstallScope, matchingInstallPrompt, takeInstallPrompt, isDevInstallWorker } from "../src/domain/workspaceInstall.js";

test("pedido de instalação abre janela dedicada sem alterar o start_url do PWA", () => {
  const url = new URL("http://localhost:5173" + workspaceInstallUrl("adm", "play", store));
  assert.equal(workspaceInstallRequested(url, "adm", "play"), true);
  assert.equal(workspaceInstallRequested(url, "seller", "play"), false);
  assert.equal(workspaceInstallRequested(url, "adm", "other"), false);
  assert.equal(devInstallScope(url), "/adm/");
  assert.equal(devInstallScope(new URL("http://127.0.0.1:5173" + workspaceInstallUrl("seller", "play", store))), "/vendedor/");
  assert.equal(devInstallScope(new URL("https://example.com" + workspaceInstallUrl("adm", "play", store))), "");
  assert.equal(devInstallScope(new URL("http://localhost:5173/#/app")), "");
  assert.equal(isDevInstallWorker({scriptURL:"http://localhost:5173/workspace-install-dev-sw.js"}), true);
  assert.equal(isDevInstallWorker({scriptURL:"http://localhost:5173/sw.js"}), false);
  assert.equal(workspaceInstallUrl("adm", "../invalid", store), "");
});

test("prompt nativo é vinculado ao manifesto correto e consumido uma única vez", () => {
  const manifest = workspaceManifestUrl("adm", "play", "Play Bebidas", store);
  const other = workspaceManifestUrl("seller", "play", "Play Bebidas", store);
  const prompt = { prompt() {} };
  const host = { __orbitaInstallPrompt: prompt, __orbitaInstallPromptManifest: manifest };
  assert.equal(matchingInstallPrompt(host, other), null);
  assert.equal(takeInstallPrompt(host, other), null);
  assert.equal(matchingInstallPrompt(host, manifest), prompt);
  assert.equal(takeInstallPrompt(host, manifest), prompt);
  assert.equal(takeInstallPrompt(host, manifest), null);
});
