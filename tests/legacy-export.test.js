import { test } from "node:test";
import assert from "node:assert/strict";
import {
  legacyExportEnabled,
  legacyExportMenuVisible,
  legacyExportConfig,
  collectLegacyExport,
  legacyExportError,
} from "../src/domain/legacyExport.js";
const env = {
  DEV: true,
  VITE_ENABLE_LEGACY_EXPORT: "true",
  VITE_DATA_ADAPTER: "demo",
  VITE_LEGACY_FIREBASE_PROJECT_ID: "distribuidora-play-boy",
  VITE_LEGACY_FIREBASE_API_KEY: "web-config-test",
};
test("exportador pode ser habilitado em produção, mantendo sessão de origem separada", () => {
  assert.equal(legacyExportEnabled(env, "localhost"), true);
  assert.equal(legacyExportEnabled(env, "comercio-cloud.onrender.com"), true);
  assert.equal(legacyExportConfig(env, "comercio-cloud.onrender.com").projectId, "distribuidora-play-boy");
  for (const [config, host] of [
    [{ ...env, VITE_ENABLE_LEGACY_EXPORT: "false" }, "localhost"],
    [{ ...env, VITE_ENABLE_LEGACY_EXPORT: "false" }, "comercio-cloud.onrender.com"],
  ])
    assert.equal(legacyExportEnabled(config, host), false);
  assert.equal(legacyExportEnabled({ ...env, VITE_DATA_ADAPTER: "firebase" }, "localhost"), true);
  assert.equal(
    legacyExportConfig(env, "localhost").projectId,
    "distribuidora-play-boy",
  );
  assert.throws(
    () =>
      legacyExportConfig(
        { ...env, VITE_LEGACY_FIREBASE_PROJECT_ID: "comercio-cloud" },
        "localhost",
      ),
    /origem/,
  );
});
test("pagina produtos, clientes e vendas preservando relações e formato do importador", async () => {
  const calls = [],
    progress = [];
  const result = await collectLegacyExport(
    async (name, cursor) => {
      calls.push([name, cursor]);
      return cursor
        ? { rows: [{ id: name + "2" }], nextCursor: null }
        : { rows: [{ id: name + "1" }], nextCursor: "next" };
    },
    { onProgress: (p) => progress.push(p) },
  );
  assert.equal(result.format, "orbita-legacy-v1");
  assert.equal(result.sourceProjectId, "distribuidora-play-boy");
  assert.equal(result.produtos.length, 2);
  assert.equal(result.clientes.length, 2);
  assert.equal(result.vendas.length, 2);
  assert.equal(calls.length, 6);
  assert.equal(progress.at(-1).count, 2);
});
test("falha, cancelamento, ID repetido ou limite bloqueiam exportação inteira", async () => {
  await assert.rejects(
    () =>
      collectLegacyExport(async (name) => {
        if (name === "clientes") throw { code: "permission-denied" };
        return { rows: [{ id: "p" }], nextCursor: null };
      }),
    (e) => e.code === "permission-denied",
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      collectLegacyExport(async () => ({ rows: [], nextCursor: null }), {
        signal: controller.signal,
      }),
    /cancelada/,
  );
  await assert.rejects(
    () =>
      collectLegacyExport(async () => ({
        rows: [{ id: "x" }, { id: "x" }],
        nextCursor: null,
      })),
    /IDs repetidos/,
  );
  await assert.rejects(
    () =>
      collectLegacyExport(
        async () => ({ rows: [{ id: "1" }, { id: "2" }], nextCursor: null }),
        { maxRows: 1 },
      ),
    /excede/,
  );
});
test("erro não sugere abrir regras nem expõe detalhes de autenticação", () => {
  assert.match(
    legacyExportError({ code: "permission-denied", message: "token secreto" }),
    /não serão alteradas/,
  );
  assert.ok(
    !legacyExportError({
      code: "auth/wrong-password",
      message: "senha secreta",
    }).includes("secreta"),
  );
});

test("ID real prevalece e id embutido é preservado sem alterar o documento de origem", async () => {
  const { legacyDocument } = await import("../src/domain/legacyExport.js");
  const source = { id: "id-embutido", nome: "Teste" };
  const result = legacyDocument("id-real", source);
  assert.equal(result.id, "id-real");
  assert.equal(result.legacyEmbeddedId, "id-embutido");
  assert.equal(source.id, "id-embutido");
});

test("menu do exportador fica oculto mesmo com exportação técnica ativa", () => {
  assert.equal(legacyExportMenuVisible(env, "localhost"), false);
  assert.equal(
    legacyExportMenuVisible(
      { ...env, VITE_SHOW_LEGACY_EXPORT_MENU: "true" },
      "localhost",
    ),
    true,
  );
  assert.equal(
    legacyExportMenuVisible(
      { ...env, VITE_SHOW_LEGACY_EXPORT_MENU: "true" },
      "comercio-cloud.onrender.com",
    ),
    true,
  );
  assert.equal(
    legacyExportMenuVisible(
      { ...env, VITE_SHOW_LEGACY_EXPORT_MENU: "true", VITE_ENABLE_LEGACY_EXPORT: "false" },
      "comercio-cloud.onrender.com",
    ),
    false,
  );
});
