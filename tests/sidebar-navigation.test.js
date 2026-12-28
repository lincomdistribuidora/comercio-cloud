import test from "node:test";
import assert from "node:assert/strict";
import { groupSidebarPages, sidebarTranslations } from "../src/domain/sidebarNavigation.js";
const pages = ids => ids.map(id=>[id, Symbol(id)]);
test("separa operação e configuração sem adicionar páginas nem mudar ícones", ()=>{
  const input=pages(["businesses","overview","myProfile","products","sales","vouchers","legacyExport","backup","usage","settings","appearance"]);
  const groups=groupSidebarPages(input);
  assert.deepEqual(groups.map(g=>g.id),["workspace","operation","management"]);
  assert.deepEqual(groups[1].pages.map(p=>p[0]),["products","sales","vouchers"]);
  assert.deepEqual(groups[2].pages.map(p=>p[0]),["legacyExport","backup","usage","settings","appearance"]);
  assert.deepEqual(groups.flatMap(g=>g.pages),input);
});
test("perfis com acesso restrito mantêm apenas páginas fornecidas e não mostram grupos vazios", ()=>{
  const input=pages(["transport","backup"]);
  const groups=groupSidebarPages(input);
  assert.deepEqual(groups.map(g=>g.id),["operation","management"]);
  assert.deepEqual(groups.flatMap(g=>g.pages),input);
  assert.deepEqual(groupSidebarPages([]),[]);
});
test("admin e sócio agrupam todas as páginas, inclusive futuras, exatamente uma vez", ()=>{
  for (const [profile,ids] of [
    ["platform",["platform","platformEstablishments","platformSuggestions","platformDevelopers","platformTransport","platformPlans","platformBilling","platformUsage","platformPayments","platformNotifications","platformAgenda","platformStudio","businesses","myProfile","platformProfiles","future"]],
    ["partner",["overview","referrals","modules","catalog","package","alerts","earnings","contact","payout","appearance","personal","developer","collaboration","sales","future"]],
  ]) {
    const input=pages(ids), grouped=groupSidebarPages(input,profile);
    assert.deepEqual(new Set(grouped.flatMap(g=>g.pages)),new Set(input));
    assert.equal(grouped.flatMap(g=>g.pages).length,input.length);
  }
});
test("todos os rótulos novos estão disponíveis em português, inglês e japonês", ()=>{
  const keys=(value,prefix="")=>Object.entries(value).flatMap(([k,v])=>v && typeof v==="object"?keys(v,prefix+k+"."):[prefix+k]).sort();
  const expected=keys(sidebarTranslations["pt-BR"]);
  for(const lang of ["pt-BR","en","ja"]){
    assert.deepEqual(keys(sidebarTranslations[lang]),expected,lang);
    assert.ok(sidebarTranslations[lang].groups.management);
    assert.ok(sidebarTranslations[lang].adminOverview.status.active);
    assert.equal(sidebarTranslations[lang].adminOverview.columns.length,6);
  }
});
