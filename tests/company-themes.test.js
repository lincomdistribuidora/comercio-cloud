import test from "node:test";
import assert from "node:assert/strict";
import { companyThemes, validateCompanyThemes, colorMode } from "../functions/src/domain/companyThemes.js";
import { sellerSettings } from "../functions/src/domain/sellerWorkspaceAccess.js";

test("cada tema possui variantes claras e escuras válidas", () => {
  const { themes, id, mode } = companyThemes();
  assert.equal(validateCompanyThemes(themes, id, mode)[id][mode].background, "#11112d");
  for (const pair of Object.values(themes)) {
    assert.equal(colorMode(pair.light.background), "light");
    assert.equal(colorMode(pair.dark.background), "dark");
  }
  themes.purple.light.background = "#000000";
  assert.throws(() => validateCompanyThemes(themes, id, mode));
});
test("preserva cores legadas e sugere a variante ausente", () => {
  const result = companyThemes({ backgroundColor:"#223344", accentColor:"#aabbcc" });
  assert.equal(result.id, "custom");
  assert.equal(result.mode, "dark");
  assert.equal(result.themes.custom.dark.background, "#223344");
  assert.equal(result.themes.custom.dark.accent, "#aabbcc");
  assert.equal(colorMode(result.themes.custom.light.background), "light");
});
test("vendedor recebe a aparência da empresa sem dados operacionais privados", () => {
  const { themes, id, mode } = companyThemes();
  const settings = { appearanceThemes:themes, appearanceThemeId:id, appearanceDefaultMode:mode, secret:"private" };
  const seller = sellerSettings({ role:"seller" }, settings);
  assert.deepEqual(seller.appearanceThemes, themes);
  assert.equal(seller.appearanceDefaultMode, mode);
  assert.equal(seller.secret, undefined);
});

test("cores dos cards são preservadas por tema e modo", () => {
  const { themes, id, mode } = companyThemes();
  themes[id].dark.cards = { general:"#223344", catalog:"#123456", items:"#ffffff", payments:"#abcdef" };
  const saved = validateCompanyThemes(themes, id, mode);
  assert.deepEqual(saved[id].dark.cards, themes[id].dark.cards);
  assert.equal(saved[id].light.cards, undefined);
  assert.deepEqual(companyThemes({ appearanceThemes:saved, appearanceThemeId:id, appearanceDefaultMode:mode }).themes, saved);
  saved[id].dark.cards.items = "invalid";
  assert.throws(() => validateCompanyThemes(saved, id, mode));
});
test("restauração recupera as cores originais da Ester", () => {
  const { themes } = companyThemes();
  assert.deepEqual(themes.dark.dark, { background:"#11112d", accent:"#8b35f5" });
  assert.deepEqual(themes.light.light, { background:"#f1f5ff", accent:"#2563eb" });
  assert.deepEqual(themes.pink.light, { background:"#fff0eb", accent:"#ec4899" });
});


test("fundo do produto é independente do catálogo e alterna por modo", () => {
  const { themes, id, mode } = companyThemes();
  themes[id].light.cards = { catalog:"#eeeeee", productTile:"#ffffff" };
  themes[id].dark.cards = { catalog:"#222222", productTile:"#334455" };
  const saved = validateCompanyThemes(themes, id, mode);
  assert.equal(saved[id].light.cards.productTile, "#ffffff");
  assert.equal(saved[id].dark.cards.productTile, "#334455");
  assert.equal(saved[id].dark.cards.catalog, "#222222");
  assert.deepEqual(companyThemes({ appearanceThemes:saved, appearanceThemeId:id, appearanceDefaultMode:mode }).themes, saved);
});
