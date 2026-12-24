import assert from "node:assert/strict";
import test from "node:test";
import { catalogCategoryKey, catalogCategoryGroups, sortCatalogProducts } from "../src/domain/productCatalog.js";
import { searchProducts } from "../src/domain/productDiscovery.js";

const products = [
  {id:"a", name:"Água", category:"Bebidas", price:100, stock:0, sku:"P10"},
  {id:"b", name:"Bala", category:"Doces", price:50, stock:12, sku:"P2"},
  {id:"c", name:"Suco", category:" bebidas ", price:200, stock:3, sku:"P1"},
  {id:"d", name:"Copo", price:150, stock:4},
];
const ids = rows => rows.map(p => p.id);
test("catálogo ordena antes da paginação sem alterar a origem", () => {
  assert.deepEqual(ids(sortCatalogProducts(products, "name:asc")), ["a","b","d","c"]);
  assert.deepEqual(ids(sortCatalogProducts(products, "name:desc")), ["c","d","b","a"]);
  assert.deepEqual(ids(sortCatalogProducts(products, "stock:asc")), ["a","c","d","b"]);
  assert.deepEqual(ids(sortCatalogProducts(products, "price:desc")), ["c","d","a","b"]);
  assert.deepEqual(ids(sortCatalogProducts(products, "sku:asc")), ["d","c","b","a"]);
  assert.deepEqual(ids(products), ["a","b","c","d"]);
});
test("ordenação acompanha preço efetivo e nome exibido no PDV", () => {
  assert.equal(sortCatalogProducts(products, "price:asc", "pt-BR", p => p.id === "c" ? 10 : p.price)[0].id, "c");
  const invoice = {...products[0], namingMode:"invoice", invoiceName:"Z Água"};
  assert.equal(sortCatalogProducts([invoice, products[1]], "name:asc")[0].id, "b");
});
test("contagem de categorias respeita pesquisa, inclui zero e produtos sem categoria", () => {
  const key = catalogCategoryKey("Bebídas");
  const groups = new Map(catalogCategoryGroups(products, searchProducts(products,"agua"), new Map([[key,{name:"Bebidas", iconId:"drink"}]])));
  assert.equal(key, catalogCategoryKey(" bebidas "));
  assert.equal(groups.get(key).count, 1);
  assert.equal(groups.get(key).product.productIcon, "drink");
  assert.equal(groups.get(catalogCategoryKey("Doces")).count, 0);
  assert.equal(groups.get(catalogCategoryKey("")).label, "Sem categoria");
  assert.equal(new Map(catalogCategoryGroups(products, products, new Map())).get(key).count, 2);
});
