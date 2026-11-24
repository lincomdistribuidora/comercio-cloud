import test from "node:test";
import assert from "node:assert/strict";
import { INDUSTRIES, MODULES, modulesForIndustries, normalizeIndustries, normalizeModules } from "../src/domain/industryCatalog.js";
import { rolePermissions } from "../src/domain/policy.js";

test("imobiliária e corretor ficam disponíveis para seleção", () => {
  assert.deepEqual(normalizeIndustries(["real_estate", "real_estate_agent"]), ["real_estate", "real_estate_agent"]);
});

test("ambos os segmentos recomendam o módulo imobiliário e equipe", () => {
  const modules = modulesForIndustries(["real_estate", "real_estate_agent"]);
  assert.ok(modules.includes("property_management"));
  assert.ok(modules.includes("team"));
  assert.ok(modules.includes("customers"));
});

test("módulos imobiliários são habilitados sem liberar módulos ainda em desenvolvimento", () => {
  assert.equal(MODULES.find((item) => item.id === "property_management").active, true);
  assert.deepEqual(normalizeModules(["property_management", "cash_register"]), ["property_management"]);
  assert.equal(INDUSTRIES.find((item) => item.id === "real_estate").active, true);
});

test("corretor pode ativar estoque opcional sem recebê-lo por padrão", () => {
  const defaults = modulesForIndustries(["real_estate_agent"]);
  assert.equal(defaults.includes("stock"), false);
  assert.ok(MODULES.find((item) => item.id === "stock")?.active);
});

test("construtora habilita gestão de estoque e imóveis", () => {
  const modules = modulesForIndustries(["construction_company"]);
  assert.ok(modules.includes("stock"));
  assert.ok(modules.includes("products"));
  assert.ok(modules.includes("property_management"));
});

test("perfil corretor recebe permissão de gerenciar imóveis", () => {
  assert.ok(rolePermissions("broker").includes("properties.manage"));
  assert.ok(rolePermissions("broker").includes("sales.create"));
});
