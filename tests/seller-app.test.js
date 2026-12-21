import test from "node:test";
import assert from "node:assert/strict";
import { isSellerAppPath, sellerAppUrl, sellerMediaUrl, sellerAppOrigin } from "../src/domain/sellerApp.js";

test("aplicativo de vendas tem caminho próprio e aceita apenas login de loja", () => {
  assert.equal(isSellerAppPath("/vendedor/"), true);
  assert.equal(isSellerAppPath("/vendedor-extra/"), false);
  assert.equal(sellerAppUrl("/conta-abc/loja-123/login"), "/vendedor/#/conta-abc/loja-123/login");
  assert.equal(sellerAppUrl("https://example.com"), "/vendedor/");
  assert.equal(sellerMediaUrl("tenant", "logo", "/vendedor/"), "/__orbita-media/tenant/logo?session=seller");
  assert.equal(sellerMediaUrl("tenant", "logo", "/"), "/__orbita-media/tenant/logo");
});

test("instalação local usa origem distinta e aceita origem HTTPS configurada", () => {
  assert.equal(sellerAppOrigin({hostname:"localhost",origin:"http://localhost:5173"}), "http://127.0.0.1:5173");
  assert.equal(sellerAppOrigin({hostname:"127.0.0.1",origin:"http://127.0.0.1:5173"}), "http://localhost:5173");
  assert.equal(sellerAppOrigin({hostname:"example.com",origin:"https://example.com"}, "https://vendas.example.com"), "https://vendas.example.com");
  assert.equal(sellerAppOrigin({hostname:"example.com",origin:"https://example.com"}, "https://evil.example/path"), "https://example.com");
});
