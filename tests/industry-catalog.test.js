import test from "node:test";
import assert from "node:assert/strict";
import { INDUSTRIES, MODULES, normalizeIndustries, normalizeModules, modulesForIndustries, websiteSuggestions } from "../src/domain/industryCatalog.js";

test("catálogo lista os segmentos acordados", () => {
  for (const id of ["distributor", "restaurant", "snack_bar", "tobacco_shop", "independent_seller"])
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
