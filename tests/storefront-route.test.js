import { test } from "node:test";
import assert from "node:assert/strict";
import { storefrontRoute } from "../src/domain/storefront.js";

const base = "/conta-c12f5c54f3be/loja-fmxezqpesxqv7fin5nyi/home";

test("mantém a rota da vitrine quando o hash aponta para seções internas", () => {
  for (const section of ["imoveis", "noticias", "contato"]) {
    assert.equal(storefrontRoute({ pathname: base, hash: "#" + section }), base);
  }
});

test("mantém a rota da vitrine sem hash", () => {
  assert.equal(storefrontRoute({ pathname: base, hash: "" }), base);
});

test("mantém compatibilidade com rota antiga armazenada no hash", () => {
  assert.equal(
    storefrontRoute({
      pathname: "/",
      hash: "#/conta-c12f5c54f3be/loja-fmxezqpesxqv7fin5nyi/home",
    }),
    base,
  );
});

test("não trata hashes de seção como rotas públicas isoladas", () => {
  assert.equal(storefrontRoute({ pathname: "/", hash: "#imoveis" }), null);
});
