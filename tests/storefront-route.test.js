import { test } from "node:test";
import assert from "node:assert/strict";
import { storefrontRoute, storefrontSectionUrl } from "../src/domain/storefront.js";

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

test("gera links de seção mantendo a rota pública dentro do hash", () => {
  for (const section of ["imoveis", "noticias", "contato"]) {
    assert.equal(
      storefrontSectionUrl(base, section),
      "/#/conta-c12f5c54f3be/loja-fmxezqpesxqv7fin5nyi/home?section=" + section,
    );
  }
});

test("rejeita rota ou seção inválida ao gerar link interno", () => {
  assert.throws(() => storefrontSectionUrl("/", "imoveis"), /inválida/);
  assert.throws(() => storefrontSectionUrl(base, "../admin"), /inválida/);
});

test("reconhece a vitrine quando a URL inclui uma seção na query do hash", () => {
  assert.equal(
    storefrontRoute({
      pathname: "/",
      hash: "#/conta-c12f5c54f3be/loja-fmxezqpesxqv7fin5nyi/home?section=imoveis",
    }),
    base,
  );
});
