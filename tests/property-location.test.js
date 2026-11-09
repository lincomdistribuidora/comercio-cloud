import test from "node:test";
import assert from "node:assert/strict";
import { normalizeReverseGeocodeAddress } from "../src/components/propertyLocation.js";

test("prioriza o município sobre a localidade quando o ponto está em um bairro", () => {
  const result = normalizeReverseGeocodeAddress({
    address: {
      village: "Jucu",
      municipality: "Vila Velha",
      suburb: "Jucu",
      state: "Espírito Santo",
    },
  });
  assert.equal(result.city, "Vila Velha");
  assert.equal(result.neighborhood, "Jucu");
  assert.equal(result.state, "ES");
});

test("converte o código ISO do estado para UF", () => {
  const result = normalizeReverseGeocodeAddress({
    address: { city: "Vila Velha", state: "Espírito Santo", "ISO3166-2-lvl4": "BR-ES" },
  });
  assert.equal(result.state, "ES");
});

test("não inventa número quando o provedor não informa house_number", () => {
  const result = normalizeReverseGeocodeAddress({
    address: { city: "Vila Velha", state: "Espírito Santo", road: "Rua Exemplo" },
  });
  assert.equal(result.number, undefined);
  assert.equal(result.street, "Rua Exemplo");
});

test("usa o número quando o provedor identifica house_number", () => {
  const result = normalizeReverseGeocodeAddress({
    address: { house_number: "125", city: "Vila Velha" },
  });
  assert.equal(result.number, "125");
});
