import test from "node:test";
import assert from "node:assert/strict";
import { employeeLoginPath, employeeLoginUrl, employeePathFromLocation, requestedMembership } from "../src/domain/employeeAccess.js";

const path = "/conta-c12f5c54f3be/loja-rvdyge7nzjauapfarqgn/login";
test("gera link de login compatível com hospedagem estática", () => {
  assert.equal(employeeLoginUrl(path), "/#" + path);
  assert.equal(employeePathFromLocation({ pathname: "/", hash: "#" + path }), path);
  assert.equal(employeePathFromLocation({ pathname: path, hash: "" }), path);
});
test("rejeita caminhos externos e seleciona somente associação autorizada", () => {
  assert.equal(employeeLoginPath("https://example.com" + path), "");
  assert.equal(employeeLoginUrl("//example.com"), "");
  assert.equal(requestedMembership([{id:"a",loginPath:"/a/b/login"},{id:"b",loginPath:path}],path)?.id,"b");
  assert.equal(requestedMembership([{id:"a",loginPath:"/a/b/login"}],path), undefined);
});

import { sellerPageAllowed, sellerCollectionAllowed } from "../functions/src/domain/sellerWorkspaceAccess.js";
test("vendedor acessa vendas e dados necessários sem acesso administrativo", () => {
  const seller = {role:"seller",permissions:["sales.create"]};
  assert.equal(sellerPageAllowed(seller,"sales"),true);
  for (const page of ["team","finance","products","stock","backup","settings"])
    assert.equal(sellerPageAllowed(seller,page),false);
  assert.equal(sellerCollectionAllowed(seller,"products"),true);
  assert.equal(sellerCollectionAllowed(seller,"entries"),false);
  assert.equal(sellerPageAllowed({...seller,permissions:["sales.create","stock.adjust"]},"stock"),true);
});
