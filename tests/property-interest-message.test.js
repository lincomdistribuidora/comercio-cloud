import { test } from "node:test";
import assert from "node:assert/strict";
import { propertyInterestMessage } from "../src/domain/storefront.js";

test("mensagem de interesse inclui identificação, status e dados públicos disponíveis", () => {
  const message = propertyInterestMessage({
    title: "Apartamento no Centro",
    propertyType: "apartment",
    purpose: "both",
    status: "available",
    neighborhood: "Centro",
    city: "Vila Velha",
    state: "ES",
    salePrice: 45000000,
    rentPrice: 250000,
    condominium: 65000,
    area: 85,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpaces: 1,
  });
  for (const expected of [
    "Apartamento no Centro",
    "Tipo: Apartamento",
    "Finalidade: Venda e locação",
    "Situação comercial: Disponível",
    "Centro · Vila Velha · ES",
    "Venda: R$ 450.000,00",
    "Aluguel: R$ 2.500,00/mês",
    "Condomínio: R$ 650,00/mês",
    "85 m²",
    "3 quarto(s)",
    "2 banheiro(s)",
    "1 vaga(s)",
    "agendar uma visita",
  ]) assert.ok(message.includes(expected), `Mensagem deveria conter: ${expected}`);
});

test("mensagem não inventa preço, endereço ou características ausentes", () => {
  const message = propertyInterestMessage({ title: "Terreno", propertyType: "land", purpose: "sale", status: "available" });
  assert.match(message, /Imóvel: Terreno/);
  assert.match(message, /Situação comercial: Disponível/);
  assert.doesNotMatch(message, /Venda:|Aluguel:|Localização:|Características:/);
});
