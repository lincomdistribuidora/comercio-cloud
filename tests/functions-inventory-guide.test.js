import test from "node:test";
import assert from "node:assert/strict";
import { filterInventoryRows, inventorySummary, inventoryDeploymentCommand, INVENTORY_REVIEW_PROMPT } from "../src/domain/functionsInventoryGuide.js";
const rows = [
  { name:"supportTickets", status:"pending", state:"ACTIVE", verified:true, devChanged:false, deployedVersion:"0.84.0" },
  { name:"tenantData", status:"unknown", state:"ACTIVE", verified:false, devChanged:true },
  { name:"workspace", status:"current", state:"ACTIVE", verified:true, devChanged:false, deployedVersion:"0.83.2" },
  { name:"command", status:"missing", verified:false, devChanged:false },
  { name:"oldEndpoint", status:"outside-main", state:"ACTIVE", verified:false, devChanged:false },
];
test("contadores distinguem recibo, estado ativo e assinatura atual",()=>{
  assert.deepEqual(inventorySummary(rows),{total:5,active:4,verified:2,current:1,pending:1,missing:1,unknown:1,outsideMain:1});
  assert.deepEqual(inventorySummary([]),{total:0,active:0,verified:0,current:0,pending:0,missing:0,unknown:0,outsideMain:0});
});
test("busca e filtros distinguem dev/main de pendências em produção",()=>{
  assert.deepEqual(filterInventoryRows(rows,"pending").map(row=>row.name),["supportTickets","command"]);
  assert.deepEqual(filterInventoryRows(rows,"dev").map(row=>row.name),["tenantData"]);
  assert.deepEqual(filterInventoryRows(rows,"all","  TICKETS ").map(row=>row.name),["supportTickets"]);
  assert.deepEqual(filterInventoryRows(rows,"unknown","workspace"),[]);
  assert.deepEqual(filterInventoryRows(rows,"outside-main").map(row=>row.name),["oldEndpoint"]);
});
test("comando só permite publicação individual de candidato e rejeita nomes perigosos",()=>{
  assert.equal(inventoryDeploymentCommand(rows[0]),"npm run functions:inventory -- --deploy supportTickets");
  assert.equal(inventoryDeploymentCommand(rows[1]),"npm run functions:inventory -- --deploy tenantData");
  assert.equal(inventoryDeploymentCommand(rows[2]),null);
  assert.equal(inventoryDeploymentCommand(rows[3]),"npm run functions:inventory -- --deploy command");
  assert.equal(inventoryDeploymentCommand(rows[4]),null);
  for (const name of ["command; whoami","--all","$(whoami)","command|other","$evil","a b","../test",null])
    assert.equal(inventoryDeploymentCommand({name,status:"pending"}),null);
  assert.match(INVENTORY_REVIEW_PROMPT,/sem executar deploy/);
  assert.match(INVENTORY_REVIEW_PROMPT,/Não peça credenciais/);
});
