import test from "node:test";
import assert from "node:assert/strict";
import {validatePersonalPreferences,aggregatePreferences} from "../src/domain/personalPreferences.js";
test("preferências opcionais, consentimento e validação de datas/cores",()=>{
  assert.equal(validatePersonalPreferences({}).consent,false);
  assert.throws(()=>validatePersonalPreferences({birthDate:"1990-01-01"}),/Autorize/);
  assert.throws(()=>validatePersonalPreferences({birthDate:"2026-02-30",consent:true}),/Data/);
  assert.throws(()=>validatePersonalPreferences({birthDate:"2030-01-01",consent:true},"2026-12-28"),/Data/);
  assert.throws(()=>validatePersonalPreferences({colors:["invalid"],consent:true}),/cores/);
  assert.deepEqual(validatePersonalPreferences({birthDate:"1990-01-01",gender:"male",colors:["#ABCDEF","#abcdef"],consent:true}).colors,["#abcdef"]);
});
test("estatísticas só incluem consentimento e não mostram grupos pequenos",()=>{
  const row={birthDate:"1990-01-01",gender:"female",colors:["#123456"],consent:true};
  const rows=[...Array(5).fill(row),{gender:"male",consent:true},{...row,consent:false}];
  const summary=aggregatePreferences(rows,"2026-12-28");
  assert.equal(summary.participants,6);
  assert.deepEqual(summary.ages,{"30–44":5});
  assert.deepEqual(summary.genders,{female:5});
  assert.deepEqual(summary.colors,{"#123456":5});
  assert.equal(aggregatePreferences([row]).participants,null);
});
