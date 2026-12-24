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

test("modo de sugestões gerais distingue campo vazio de valor zero e campo preenchido", async () => {
  const { scopeProductVoiceProposals } = await import("../src/domain/productVoiceSuggestions.js");
  const proposals = [{name:"name",value:"NOVA MARCA"},{name:"price",value:"8"},{name:"description",value:"gelada"},{name:"minStock",value:"3"}];
  const values = {name:"COCA-COLA",price:"0",description:"   ",minStock:0};
  assert.deepEqual(scopeProductVoiceProposals(proposals,{onlyMissing:false, values}),proposals);
  assert.deepEqual(scopeProductVoiceProposals(proposals,{onlyMissing:true,values}).map(p=>p.name),["description"]);
  assert.deepEqual(scopeProductVoiceProposals(proposals,{onlyMissing:true,values,selectedNames:["price"]}).map(p=>p.name),["price"]);
});
test("modo de campos vazios retira substituições pendentes preservando os aceites e a edição individual", async () => {
  const { restrictProductVoiceToMissing } = await import("../src/domain/productVoiceSuggestions.js");
  const result = {accepted:["name"], proposals:[{name:"name",value:"ÁGUA"},{name:"price",value:"8"},{name:"cost",value:"5"},{name:"description",value:"gelada"}]};
  const next = restrictProductVoiceToMissing(result,{name:"ÁGUA",price:"6",cost:"0",description:""},"price");
  assert.deepEqual(next.proposals.map(p=>p.name),["name","price","description"]);
  assert.deepEqual(next.accepted,["name"]);
  assert.equal(result.proposals.length,4);
});
test("uma sugestão aceita só volta à revisão se uma nova fala realmente altera seu valor", async () => {
  const { productVoiceAcceptedAction } = await import("../src/domain/productVoiceSuggestions.js");
  const args = {accepted:true,allowRevision:true,currentValue:"6.00",normalize:v=>String(Number(v))};
  assert.equal(productVoiceAcceptedAction({...args,nextValue:"6"}),"keep");
  assert.equal(productVoiceAcceptedAction({...args,nextValue:"8"}),"revise");
  assert.equal(productVoiceAcceptedAction({...args,nextValue:"8",allowRevision:false}),"keep");
  assert.equal(productVoiceAcceptedAction({...args,nextValue:""}),"keep");
  assert.equal(productVoiceAcceptedAction({...args,accepted:false,nextValue:"8"}),"new");
});
test("comandos explícitos de edição isolam o campo e removem a palavra para, sem sequestrar fala composta", async () => {
  const { explicitProductVoiceEdit } = await import("../src/domain/productVoiceSuggestions.js");
  const patterns = {name:/^nome do produto\s*/i,invoiceName:/^nome do produto na nota\s*/i,category:/^categoria\s*/i,price:/^preço de venda\s*/i,cost:/^custo de compra\s*/i};
  assert.deepEqual(explicitProductVoiceEdit("Alterar categoria para Bebidas",patterns),{name:"category",value:"Bebidas"});
  assert.deepEqual(explicitProductVoiceEdit("Editar nome do produto na nota para Água 500 ml",patterns),{name:"invoiceName",value:"Água 500 ml"});
  assert.equal(explicitProductVoiceEdit("Alterar preço de venda para 7 reais e custo de compra 5 reais",patterns),null);
  assert.equal(explicitProductVoiceEdit("Cadastrar COCA-COLA",patterns),null);
});
