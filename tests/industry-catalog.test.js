import test from "node:test";
import assert from "node:assert/strict";
import { INDUSTRIES, MODULES, normalizeIndustries, normalizeModules, modulesForIndustries, websiteSuggestions } from "../src/domain/industryCatalog.js";

test("catálogo mantém todos os segmentos solicitados", () => {
  assert.equal(INDUSTRIES.length, 16);
  assert.ok(INDUSTRIES.some((x) => x.id === "independent_seller"));
});

test("segmentos não implementados ficam indisponíveis para seleção", () => {
  const selected = normalizeIndustries(["distributor", "barbershop", "clinic", "market"]);
  assert.deepEqual(selected, ["distributor"]);
  assert.equal(INDUSTRIES.find((x) => x.id === "market").active, false);
});

test("presets de módulos combinam segmentos sem duplicar", () => {
  const selected = modulesForIndustries(["distributor", "restaurant"]);
  assert.equal(new Set(selected).size, selected.length);
  assert.ok(selected.includes("sales"));
  assert.ok(selected.includes("menus"));
});

test("módulos especializados ainda não habilitam funcionalidades inexistentes", () => {
  assert.ok(MODULES.some((x) => x.id === "cash_sessions" && !x.active));
  assert.deepEqual(normalizeModules(["sales", "cash_sessions"]), ["sales"]);
});

test("sugestões de site usam nome e segmentos escolhidos", () => {
  const suggestions = websiteSuggestions("Empada da Ana", ["independent_seller"]);
  assert.match(suggestions.headline, /Empada da Ana/);
  assert.match(suggestions.description, /vendedor/);
  assert.match(suggestions.message, /Empada da Ana/);
});
