import { test } from "node:test";
import assert from "node:assert/strict";
import { productSuggestionCase, productSuggestionWithCase, recaseProductSuggestions, pendingProductVoiceSuggestions } from "../src/domain/productVoiceSuggestions.js";

test("caixa alta aplica acentos e preserva identificadores técnicos e números", () => {
  assert.equal(productSuggestionCase("name", "Água de coco", true), "ÁGUA DE COCO");
  assert.equal(productSuggestionCase("description", "edição especial", true), "EDIÇÃO ESPECIAL");
  assert.equal(productSuggestionCase("productIcon", "drink", true), "drink");
  assert.equal(productSuggestionCase("productColor", "#0f766e", true), "#0f766e");
  assert.equal(productSuggestionCase("price", "3.50", true), "3.50");
  assert.equal(productSuggestionCase("barcode", "001234", true), "001234");
});
test("alternância da caixa alta recupera fala original e não altera valores aceitos", () => {
  const name = productSuggestionWithCase({ name: "name" }, "Água mineral", true);
  const family = productSuggestionWithCase({ name: "productFamily" }, "Marca Nova", true);
  const off = recaseProductSuggestions([name, family], ["name"], false);
  assert.equal(off[0].value, "ÁGUA MINERAL");
  assert.equal(off[1].value, "Marca Nova");
  assert.equal(recaseProductSuggestions(off, ["name"], true)[1].value, "MARCA NOVA");
});
test("modo compacto lista somente sugestões com valor aguardando confirmação", () => {
  const result = { proposals: [{name:"name",value:"ÁGUA"},{name:"price",value:"0"},{name:"category",value:"Bebidas"},{name:"cost",value:""},{name:"description",value:"abc"}], accepted:["category"], dismissed:["description"] };
  assert.deepEqual(pendingProductVoiceSuggestions(result).map(p => p.name), ["name","price"]);
  assert.deepEqual(pendingProductVoiceSuggestions(null), []);
});
