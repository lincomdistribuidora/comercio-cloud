import test from "node:test";
import assert from "node:assert/strict";
import { INDUSTRIES, MODULES, normalizeIndustries, normalizeModules, modulesForIndustries, modulesAvailableForIndustries, normalizeModulesForIndustries, filterPermissionsForIndustries, filterPermissionsForModules, transportModulesForCustomerType, websiteSuggestions, effectiveModulesForSettings, cashModuleEnabled } from "../src/domain/industryCatalog.js";

test("catálogo lista os segmentos acordados", () => {
  for (const id of ["distributor", "restaurant", "snack_bar", "tobacco_shop", "independent_seller", "real_estate", "real_estate_agent", "construction_company"])
    assert.equal(INDUSTRIES.find((item) => item.id === id)?.active, true);
});

test("segmentos em desenvolvimento não podem ser selecionados", () => {
  assert.deepEqual(normalizeIndustries(["distributor", "barbershop", "clinic"]), ["distributor", "barbershop"]);
  assert.equal(INDUSTRIES.find((item) => item.id === "barbershop")?.active, true);
  assert.equal(INDUSTRIES.find((item) => item.id === "clinic")?.active, false);
});

test("módulos recomendados combinam segmentos sem duplicação", () => {
  const selected = modulesForIndustries(["distributor", "restaurant"]);
  assert.equal(new Set(selected).size, selected.length);
  assert.ok(selected.includes("sales") && selected.includes("menus"));
  assert.equal(selected.includes("quality"), false, "qualidade não deve ser ativada automaticamente");
});

test("módulos especializados permanecem indisponíveis", () => {
  assert.equal(MODULES.find((item) => item.id === "cash_register")?.active, false);
  assert.deepEqual(normalizeModules(["sales", "cash_sessions", "cash_register"]), ["sales", "cash_sessions"]);
});

test("textos sugeridos usam nome e segmento", () => {
  const copy = websiteSuggestions("Empada da Ana", ["independent_seller"]);
  assert.match(copy.headline, /Empada da Ana/);
  assert.match(copy.description, /Vendedor independente/i);
  assert.match(copy.message, /Empada da Ana/);
});

test("imobiliária e corretor recebem somente módulos da operação imobiliária", () => {
  const selected = modulesForIndustries(["real_estate", "real_estate_agent"]);
  assert.deepEqual(selected, ["customers", "team", "finance", "reports", "website", "property_management", "communication", "cash_sessions", "expenses"]);
  for (const commerceModule of ["products", "sales", "stock", "suppliers", "menus", "employee_vouchers"])
    assert.equal(selected.includes(commerceModule), false);
});

test("estoque é opcional para corretor e não vem ativado por padrão", () => {
  assert.equal(modulesForIndustries(["real_estate_agent"]).includes("stock"), false);
  assert.ok(modulesAvailableForIndustries(["real_estate_agent"]).some((item) => item.id === "stock"));
  assert.equal(modulesAvailableForIndustries(["real_estate"]).some((item) => item.id === "stock"), false);
  assert.ok(normalizeModulesForIndustries(["customers", "property_management", "stock"], ["real_estate_agent"]).includes("stock"));
  assert.equal(normalizeModulesForIndustries(undefined, ["real_estate_agent"]).includes("stock"), false);
});

test("construtora recebe módulos comerciais, estoque e gestão de imóveis", () => {
  const selected = modulesForIndustries(["construction_company"]);
  for (const id of ["products", "sales", "stock", "suppliers", "property_management"])
    assert.ok(selected.includes(id), `Esperava módulo ${id}`);
});

test("qualidade pode ser ativada ou desativada individualmente por empresa", () => {
  assert.equal(normalizeModulesForIndustries(["products", "sales"], ["distributor"]).includes("quality"), false);
  assert.equal(normalizeModulesForIndustries(["products", "sales", "quality"], ["distributor"]).includes("quality"), true);
  assert.equal(normalizeModulesForIndustries(undefined, ["real_estate"]).includes("quality"), false);
});

test("módulos antigos incompatíveis são removidos na leitura e configuração", () => {
  assert.deepEqual(
    normalizeModulesForIndustries(["products", "sales", "stock", "menus", "customers", "property_management"], ["real_estate"]),
    ["customers", "property_management"],
  );
});

test("permissões de equipe respeitam os módulos do segmento", () => {
  assert.deepEqual(
    filterPermissionsForIndustries(["sales.create", "stock.adjust", "properties.manage", "finance.manage"], ["real_estate"]),
    ["properties.manage", "finance.manage"],
  );
});

test("vales continuam habilitados por compatibilidade nos segmentos comerciais antigos", () => {
  assert.ok(normalizeModulesForIndustries(["products", "team"], ["distributor"]).includes("employee_vouchers"));
  assert.equal(normalizeModulesForIndustries(["products", "team"], ["real_estate"]).includes("employee_vouchers"), false);
});

test("permissões de funcionários respeitam módulos efetivamente selecionados", () => {
  assert.deepEqual(
    filterPermissionsForModules(["properties.manage", "finance.manage", "employees.manage"], ["property_management"]),
    ["properties.manage"],
  );
});


test("módulo base de transporte coletivo acompanha cada perfil de cliente", () => {
  for (const type of ["authority", "union", "operator"]) {
    assert.ok(transportModulesForCustomerType(type).includes("transport"), `Perfil ${type} deve incluir o módulo obrigatório transport`);
  }
  assert.ok(modulesForIndustries(["public_transport"]).includes("transport"));
  assert.ok(modulesAvailableForIndustries(["public_transport"]).some((item) => item.id === "transport"));
});

test("RH e recrutamento possui segmento próprio e módulo opcional em qualquer segmento", () => {
  assert.ok(normalizeIndustries(["human_resources"]).includes("human_resources"));
  assert.deepEqual(modulesForIndustries(["human_resources"]),["recruitment","website","team","communication"]);
  for (const industry of INDUSTRIES.filter(item=>item.active)) {
    assert.ok(modulesAvailableForIndustries([industry.id]).some(module=>module.id==="recruitment"));
    assert.deepEqual(normalizeModulesForIndustries(["recruitment"],[industry.id]),["recruitment"]);
  }
  assert.equal(modulesForIndustries(["distributor"]).includes("recruitment"),false);
  assert.deepEqual(filterPermissionsForModules(["recruitment.manage","sales.create"],["recruitment"]),["recruitment.manage"]);
});

test("empresas antigas preservam módulos implícitos, versão 2 mantém escolhas explícitas", () => {
  const legacy = {sectors:["distributor"],enabledModules:["stock","finance","team"],moduleSelectionVersion:1};
  const previous = effectiveModulesForSettings(legacy);
  for (const id of ["stock","finance","team","cash_sessions","expenses","purchases","communication"]) assert.ok(previous.includes(id), id);
  const explicit = {...legacy,moduleSelectionVersion:2};
  assert.deepEqual(effectiveModulesForSettings(explicit), ["stock","finance","team"]);
  assert.equal(cashModuleEnabled(legacy), true);
  assert.equal(cashModuleEnabled(explicit), false);
});
test("caixa e despesas independentes, compras dependem de estoque", () => {
  for (const industry of INDUSTRIES.filter(i=>i.active)) {
    const available = modulesAvailableForIndustries([industry.id]).map(m=>m.id);
    for (const id of ["finance","cash_sessions","expenses","communication"]) assert.ok(available.includes(id), industry.id+":"+id);
    const settings = {sectors:[industry.id],enabledModules:["cash_sessions"],moduleSelectionVersion:2};
    assert.equal(cashModuleEnabled(settings),true);
    assert.ok(!effectiveModulesForSettings(settings).includes("finance"));
  }
  assert.deepEqual(normalizeModulesForIndustries(["purchases"], ["distributor"], true), ["purchases","stock"]);
});
