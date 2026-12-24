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

import { sellerPageAllowed, sellerCollectionAllowed, sellerRecord, sellerSettings } from "../functions/src/domain/sellerWorkspaceAccess.js";
test("vendedor acessa vendas e dados necessários sem acesso administrativo", () => {
  const seller = {role:"seller",permissions:["sales.create"]};
  assert.equal(sellerPageAllowed(seller,"sales"),true);
  for (const page of ["team","finance","products","stock","backup","settings"])
    assert.equal(sellerPageAllowed(seller,page),false);
  assert.equal(sellerCollectionAllowed(seller,"products"),true);
  assert.equal(sellerCollectionAllowed(seller,"entries"),false);
  assert.equal(sellerPageAllowed({...seller,permissions:["sales.create","stock.adjust"]},"stock"),false);
});

test("comunicação disponível ao vendedor sem liberar cadastros", () => {
  const seller = {role:"seller",permissions:["sales.create"]};
  assert.equal(sellerPageAllowed(seller,"communication"),true);
  assert.equal(sellerPageAllowed(seller,"products"),false);
  assert.equal(sellerCollectionAllowed(seller,"tables"),true);
  assert.equal(sellerPageAllowed({role:"seller",permissions:[]},"sales"),false);
});

test("catálogo do vendedor omite custo e fornecedores", () => {
  const row = sellerRecord({role:"seller"}, "products", {name:"Coca",price:600,stock:12,minStock:3,cost:300,supplierOffers:["private"]}, "p");
  assert.deepEqual(row, {name:"Coca",price:600,stock:12,minStock:3,id:"p"});
});


test("vendedor recebe a referência da logo sem dados administrativos", () => {
  const settings = {name:"Playbebidas",logoId:"logo-id",billing:{secret:true},publicSite:{enabled:false}};
  assert.deepEqual(sellerSettings({role:"seller"},settings), {name:"Playbebidas",logoId:"logo-id"});
  assert.equal(sellerSettings({role:"owner"},settings),settings);
});

test("convite de WhatsApp exige funcionário ativo, telefone e senha configurada; não divulga segredo", async () => {
  const {employeeInvitationUrl, employeeLoginEmail, employeeWhatsAppInvitation} = await import("../src/domain/employeeAccess.js");
  const path = "/conta-a/loja-a/login", origin = "https://orbita.example";
  const employee = {name:"Pessoa",email:"seller+test@example.com",phone:"(27) 99999-9999",active:true,storePasswordEnabled:true,password:"NUNCA-VAZAR"};
  const link = employeeInvitationUrl(path,employee.email,origin);
  assert.equal(employeeLoginEmail(new URL(link)),employee.email);
  assert.equal(employeeLoginEmail(new URL(origin + "/#/home?email=someone@example.com")),"");
  const whatsapp = new URL(employeeWhatsAppInvitation(employee,path,origin,"Loja A"));
  assert.equal(whatsapp.pathname,"/5527999999999");
  assert.ok(whatsapp.searchParams.get("text").includes(link));
  assert.ok(!whatsapp.searchParams.get("text").includes(employee.password));
  assert.equal(employeeWhatsAppInvitation({...employee,active:false},path,origin,"Loja A"),"");
  assert.equal(employeeWhatsAppInvitation({...employee,storePasswordEnabled:false},path,origin,"Loja A"),"");
  assert.equal(employeeWhatsAppInvitation({...employee,phone:""},path,origin,"Loja A"),"");
  assert.equal(employeeInvitationUrl("https://malicious.example",employee.email,origin),"");
});
