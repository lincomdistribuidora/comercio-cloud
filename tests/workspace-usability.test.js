import test from "node:test";
import assert from "node:assert/strict";
import { guideFor, searchWorkspacePages, usabilityLanguage } from "../src/domain/workspaceUsability.js";

const allowed = [
  { id: "products", label: "Produtos" },
  { id: "stock", label: "Estoque" },
  { id: "sellerHistory", label: "Minhas vendas" },
];
test("busca ignora acentos e encontra sinônimos", () => {
  assert.deepEqual(searchWorkspacePages(allowed, "inventário").map(p => p.id), ["stock"]);
  assert.deepEqual(searchWorkspacePages(allowed, "histórico vendas").map(p => p.id), ["sellerHistory"]);
});
test("busca retorna somente as telas recebidas do menu autorizado", () => {
  assert.deepEqual(searchWorkspacePages(allowed, "financeiro"), []);
  assert.deepEqual(searchWorkspacePages(allowed, ""), allowed);
});
test("orientações e idiomas funcionam em telas comuns e especializadas", () => {
  assert.equal(usabilityLanguage("ja-JP"), 2);
  assert.equal(usabilityLanguage("en-US"), 1);
  assert.equal(usabilityLanguage("pt-BR"), 0);
  for (const page of ["products", "sales", "properties", "transport", "sellerHistory", "platformAgenda"]) {
    for (const language of [0, 1, 2]) assert.ok(guideFor(page, language).every(Boolean));
  }
});
