import test from "node:test";
import assert from "node:assert/strict";
import { filterSaleCatalogByStock } from "../src/domain/saleCatalogDisplay.js";
import { catalogCategoryGroups, sortCatalogProducts } from "../src/domain/productCatalog.js";
import { searchProducts } from "../src/domain/productDiscovery.js";

const products = [
  {id:"a",name:"Coca-Cola",category:"Bebidas",stock:3,minStock:5},
  {id:"b",name:"Coca-Cola Zero",category:"Bebidas",stock:0},
  {id:"c",name:"Suco",category:"Bebidas",stock:"2"},
  {id:"d",name:"Bala",category:"Doces",stock:-1},
  {id:"e",name:"Biscoito",category:"Doces"},
  {id:"f",name:"Chá",category:"Bebidas",stock:null},
  {id:"g",name:"Café",category:"Bebidas",stock:"indisponível"},
  {id:"h",name:"Água",category:"Bebidas",stock:Infinity},
  {id:"i",name:"Guaraná",category:"Bebidas",stock:0.5},
];

test("o filtro de estoque considera somente saldos positivos e finitos, incluindo estoque baixo", () => {
  assert.deepEqual(filterSaleCatalogByStock(products,true).map(p=>p.id),["a","c","i"]);
  assert.equal(filterSaleCatalogByStock(products,false),products);
  assert.equal(products.length,9);
});

test("pesquisa, ordenação e contagens por categoria usam somente produtos em estoque", () => {
  const eligible = filterSaleCatalogByStock(products,true);
  const sorted = sortCatalogProducts(eligible,"name:asc");
  const matches = searchProducts(sorted,"coca cola");
  assert.deepEqual(matches.map(p=>p.id),["a"]);
  const groups = catalogCategoryGroups(eligible,matches,new Map());
  assert.equal(groups.length,1);
  assert.equal(groups[0][1].label,"Bebidas");
  assert.equal(groups[0][1].count,1);
  assert.deepEqual(searchProducts(sorted,"bala"),[]);
});

test("quando o saldo muda o filtro reflete reposições e produtos esgotados", () => {
  const current = [{id:"1",stock:1},{id:"2",stock:0}];
  assert.deepEqual(filterSaleCatalogByStock(current,true).map(p=>p.id),["1"]);
  const refreshed = [{id:"1",stock:0},{id:"2",stock:4}];
  assert.deepEqual(filterSaleCatalogByStock(refreshed,true).map(p=>p.id),["2"]);
  assert.deepEqual(filterSaleCatalogByStock(refreshed.map(p=>({...p,stock:0})),true),[]);
  assert.deepEqual(filterSaleCatalogByStock(refreshed,false).map(p=>p.id),["1","2"]);
});
