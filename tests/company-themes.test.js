import test from "node:test";
import assert from "node:assert/strict";
import { companyThemes, validateCompanyThemes, colorMode } from "../functions/src/domain/companyThemes.js";
import { sellerSettings } from "../functions/src/domain/sellerWorkspaceAccess.js";

test("cada tema possui variantes claras e escuras válidas", () => {
  const { themes, id, mode } = companyThemes();
  assert.equal(validateCompanyThemes(themes, id, mode)[id][mode].background, "#0f171e");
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
