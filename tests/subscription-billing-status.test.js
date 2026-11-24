import test from "node:test";
import assert from "node:assert/strict";
import { subscriptionBillingStatus } from "../functions/src/domain/subscriptionBillingStatus.js";
test("plano gratuito não recebe situação de inadimplência",()=>assert.deepEqual(subscriptionBillingStatus({plan:"free"}),{status:"free",daysOverdue:null}));
test("plano pago sem vencimento fica sem cobrança configurada",()=>assert.equal(subscriptionBillingStatus({plan:"basic"}).status,"unconfigured"));
test("vencimento futuro permanece ativo",()=>assert.equal(subscriptionBillingStatus({plan:"basic",dueAt:new Date("2099-01-01")}).status,"active"));
test("cliente inadimplente permanece pendente antes dos três meses",()=>assert.equal(subscriptionBillingStatus({plan:"basic",dueAt:new Date(Date.now()-31*86400000)}).status,"pending"));
test("cancelamento do cliente é identificado separadamente",()=>assert.equal(subscriptionBillingStatus({plan:"basic",billing:{canceledByCustomer:true}}).status,"canceled_by_customer"));
