import test from "node:test";
import assert from "node:assert/strict";
import { effectiveTenantForMode } from "../src/domain/workspaceMode.js";
import { INDUSTRIES,MODULES,modulesForIndustries,reconcileIndustryModules,normalizeModulesForIndustries,transportProfileForName,transportModulesForCustomerType } from "../src/domain/industryCatalog.js";
import { QUOTE_DEPARTMENTS,createQuoteSelection,quoteSelectionForModules,calculateQuote } from "../src/domain/quoteCatalog.js";

test("administrador entra na administração com ou sem empresa; só simula vínculos próprios",()=>{
  const admin={uid:"admin",platformAdmin:true};
  const members=[{id:"owner",member:{role:"owner"}},{id:"staff",member:{role:"manager"}}];
  assert.equal(effectiveTenantForMode(admin,[],"",""),"");
  assert.equal(effectiveTenantForMode(admin,members,"owner",""),"");
  assert.equal(effectiveTenantForMode(admin,members,"owner","admin"),"owner");
  assert.equal(effectiveTenantForMode(admin,members,"staff","admin"),"");
  assert.equal(effectiveTenantForMode(admin,members,"owner","other"),"");
  assert.equal(effectiveTenantForMode({uid:"client"},members,"owner",""),"owner");
});
test("seleção mantém decisões explícitas e não perde padrões de RH",()=>{
  assert.deepEqual(reconcileIndustryModules([],["human_resources"],[]),modulesForIndustries(["human_resources"]));
  const selected=["products","team"];
  const next=reconcileIndustryModules(["distributor"],["distributor","restaurant"],selected);
  assert.deepEqual(next,selected);
  assert.equal(normalizeModulesForIndustries(selected,["distributor"],true).includes("employee_vouchers"),false);
  assert.equal(normalizeModulesForIndustries(selected,["distributor"]).includes("employee_vouchers"),true);
});
test("nome da organização tem fonte única",()=>{
  assert.equal(transportProfileForName({customerType:"operator",organizationName:"Playbebidas"},"Santa Paula").organizationName,"Santa Paula");
  assert.equal(transportProfileForName({organizationName:"Playbebidas"},"").organizationName,"");
});
test("cada módulo ativo possui páginas no catálogo, exceto o acesso-base não faturável",()=>{
  const ids=new Set(QUOTE_DEPARTMENTS.flatMap(d=>d.modules.filter(m=>m.pages.length).map(m=>m.id)));
  for (const m of MODULES.filter(m=>m.active && m.id!=="transport")) assert.ok(ids.has(m.id),m.id);
  for(const industry of INDUSTRIES.filter(i=>i.active)) assert.ok(calculateQuote(createQuoteSelection(industry.id)).pageCount>0,industry.id);
  assert.equal(calculateQuote(quoteSelectionForModules(["transport"])).pageCount,0);
});
test("estimativa de transporte respeita módulos e tarifa por página/componente",()=>{
  const union=calculateQuote(quoteSelectionForModules(transportModulesForCustomerType("union")));
  const operator=calculateQuote(quoteSelectionForModules(transportModulesForCustomerType("operator")));
  assert.ok(operator.pageCount>union.pageCount);
  const scale=quoteSelectionForModules(["transport","transport_scheduling"]);
  for (const p of Object.values(scale.transport_scheduling.pages)) p.items={};
  const result=calculateQuote(scale,{pagePriceCents:200,itemPriceCents:3});
  assert.equal(result.pageCount,2);
  assert.ok(result.itemCount>0);
  assert.equal(result.monthlyCents,result.pageCount*200+result.itemCount*3);
});
