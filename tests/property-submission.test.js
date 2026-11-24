import test from "node:test";
import assert from "node:assert/strict";
import { getPropertySubmissionIssue } from "../src/pages/propertySubmission.js";

test("permite salvar captação de venda sem preço definido", () => {
  assert.equal(getPropertySubmissionIssue({ title: "Casa em Jucu", city: "Vila Velha" }), null);
});

test("permite salvar captação de locação sem aluguel definido", () => {
  assert.equal(getPropertySubmissionIssue({ title: "Apartamento", city: "Vila Velha" }), null);
});

test("continua exigindo título e cidade para concluir a captação", () => {
  const issue = getPropertySubmissionIssue({ title: "", city: "Vila Velha" });
  assert.equal(issue.step, 0);
  assert.match(issue.message, /título/);
});

test("bloqueia publicação sem autorização e informa a etapa correta", () => {
  const issue = getPropertySubmissionIssue({
    title: "Casa",
    city: "Vila Velha",
    published: "on",
    acquisitionStage: "new",
  });
  assert.equal(issue.step, 1);
  assert.match(issue.message, /publicar no site/);
});

test("permite publicação quando a captação está autorizada", () => {
  assert.equal(getPropertySubmissionIssue({
    title: "Casa",
    city: "Vila Velha",
    published: "on",
    acquisitionStage: "authorized",
  }), null);
});

test("exige observação quando o condomínio está pendente de confirmação", () => {
  const issue = getPropertySubmissionIssue({
    title: "Apartamento",
    city: "Vila Velha",
    condominiumStatus: "pending",
    condominiumNotes: "",
  });
  assert.equal(issue.step, 1);
  assert.match(issue.message, /observação/);
});

test("permite concluir captação com condomínio pendente quando há observação", () => {
  assert.equal(getPropertySubmissionIssue({
    title: "Apartamento",
    city: "Vila Velha",
    condominiumStatus: "pending",
    condominiumNotes: "Proprietário vai confirmar com a administradora.",
  }), null);
});

test("não exige observação quando o imóvel não possui condomínio", () => {
  assert.equal(getPropertySubmissionIssue({
    title: "Casa",
    city: "Vila Velha",
    condominiumStatus: "not_applicable",
  }), null);
});

test("exige valor quando o condomínio está marcado como informado", () => {
  const issue = getPropertySubmissionIssue({
    title: "Apartamento",
    city: "Vila Velha",
    condominiumStatus: "known",
    condominium: "",
  });
  assert.equal(issue.step, 1);
  assert.match(issue.message, /Informe o valor mensal/);
});

test("permite concluir quando o valor do condomínio foi informado", () => {
  assert.equal(getPropertySubmissionIssue({
    title: "Apartamento",
    city: "Vila Velha",
    condominiumStatus: "known",
    condominium: "450",
  }), null);
});
