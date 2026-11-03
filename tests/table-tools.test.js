import { test } from "node:test";
import assert from "node:assert/strict";
import {
  autocompleteMatches,
  sortTableRows,
  movementGroups,
} from "../src/domain/tableTools.js";
import { stockStatus } from "../src/domain/inventoryReports.js";

test("autocomplete pesquisa todo o catálogo por termos, acentos e códigos", () => {
  const options = Array.from({ length: 1000 }, (_, i) => ({
    value: String(i),
    label: "Produto " + i,
    searchText: i === 999 ? "Água 78901" : "",
  }));
  assert.equal(autocompleteMatches(options, "agua 78901")[0].value, "999");
  assert.equal(autocompleteMatches(options, "ausente").length, 0);
  assert.equal(autocompleteMatches(options, "").length, 1000);
});
test("ordenação numérica estável e textual localizada sem mutar a origem", () => {
  const rows = [
    { id: "a", stock: 12, name: "Produto 12" },
    { id: "b", stock: 2, name: "Produto 2" },
    { id: "c", stock: 2, name: "Água" },
  ];
  assert.deepEqual(
    sortTableRows(rows, "stock").map((r) => r.id),
    ["b", "c", "a"],
  );
  assert.deepEqual(
    sortTableRows(rows, "stock", "desc").map((r) => r.id),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    sortTableRows(rows, "name").map((r) => r.id),
    ["c", "b", "a"],
  );
  assert.deepEqual(
    rows.map((r) => r.id),
    ["a", "b", "c"],
  );
});
test("movimentos agrupam por ano, mês e dia locais, preservando sinais e mais recentes primeiro", () => {
  const rows = [
    { id: "a", date: new Date(2026, 10, 3, 12).toISOString(), delta: -2 },
    { id: "b", date: new Date(2026, 10, 3, 13).toISOString(), delta: 3 },
    { id: "c", date: new Date(2026, 9, 2, 12).toISOString(), delta: 10 },
    { id: "d", date: new Date(2025, 11, 31, 12).toISOString(), delta: 5 },
  ];
  const g = movementGroups(rows);
  assert.deepEqual(
    g.map((y) => y.year),
    [2026, 2025],
  );
  assert.equal(g[0].count, 3);
  assert.deepEqual(
    g[0].months.map((m) => m.month),
    [10, 9],
  );
  assert.deepEqual(
    g[0].months[0].days[0].rows.map((r) => r.delta),
    [3, -2],
  );
  assert.equal(g[0].months[0].days[0].day, 3);
  assert.equal(rows[0].id, "a");
  assert.deepEqual(movementGroups([]), []);
});
test("alerta de reposição inclui zerado sem mínimo, mínimo atingido e exclui arquivados", () => {
  const products = [
    { stock: 0, minStock: 0 },
    { stock: 2, minStock: 2 },
    { stock: 3, minStock: 2 },
    { stock: 0, archived: true },
  ];
  assert.equal(
    products.filter((p) => !p.archived && stockStatus(p) !== "normal").length,
    2,
  );
});
