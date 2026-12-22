import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeFunctionsInventory } from "../src/domain/functionsInventory.js";
const info={commit:"a".repeat(40),version:"0.72.0",date:"2026-12-22T15:27:00Z"};
const report={schema:1,project:"comercio-cloud",region:"southamerica-east1",generatedAt:info.date,dev:info,main:info,rows:[{name:"workspace",status:"current",updatedAt:info.date,verified:false,secret:"never"}]};
test("inventory removes untrusted fields and cannot display current without receipt metadata",()=>{
  const clean=sanitizeFunctionsInventory(report);
  assert.equal(clean.rows[0].status,"unknown");
  assert.equal(clean.rows[0].secret,undefined);
  assert.throws(()=>sanitizeFunctionsInventory({...report,project:"other-project"}));
  assert.throws(()=>sanitizeFunctionsInventory({...report,rows:[...report.rows,...report.rows]}));
});
