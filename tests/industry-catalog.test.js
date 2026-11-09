import test from "node:test";
import assert from "node:assert/strict";
import { INDUSTRIES, MODULES, normalizeIndustries, normalizeModules, modulesForIndustries, normalizeModulesForIndustries, filterPermissionsForIndustries, filterPermissionsForModules, websiteSuggestions } from "../src/domain/industryCatalog.js";

test("catálogo lista os segmentos acordados", () => {
  for (const id of ["distributor", "restaurant", "snack_bar", "tobacco_shop", "independent_seller", "real_estate", "real_estate_agent"])
    assert.equal(INDUSTRIES.find((item) => item.id === id)?.active, true);
});

test("segmentos em desenvolvimento não podem ser selecionados", () => {
  assert.deepEqual(normalizeIndustries(["distributor", "barbershop", "clinic"]), ["distributor"]);
  assert.equal(INDUSTRIES.find((item) => item.id === "clinic")?.active, false);
});

test("módulos recomendados combinam segmentos sem duplicação", () => {
  const selected = modulesForIndustries(["distributor", "restaurant"]);
  assert.equal(new Set(selected).size, selected.length);
  assert.ok(selected.includes("sales") && selected.includes("menus"));
});

test("módulos especializados permanecem indisponíveis", () => {
  assert.equal(MODULES.find((item) => item.id === "cash_sessions")?.active, false);
  assert.deepEqual(normalizeModules(["sales", "cash_sessions"]), ["sales"]);
});

test("textos sugeridos usam nome e segmento", () => {
  const copy = websiteSuggestions("Empada da Ana", ["independent_seller"]);
  assert.match(copy.headline, /Empada da Ana/);
  assert.match(copy.description, /Vendedor independente/i);
  assert.match(copy.message, /Empada da Ana/);
});

test("imobiliária e corretor recebem somente módulos da operação imobiliária", () => {
  const selected = modulesForIndustries(["real_estate", "real_estate_agent"]);
  assert.deepEqual(selected, ["customers", "team", "finance", "reports", "website", "property_management"]);
  for (const commerceModule of ["products", "sales", "stock", "suppliers", "menus", "employee_vouchers"])
    assert.equal(selected.includes(commerceModule), false);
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
