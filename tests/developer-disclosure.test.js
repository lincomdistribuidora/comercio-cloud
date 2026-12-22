import test from "node:test";
import assert from "node:assert/strict";
import { disclosureOpen, setDisclosureOpen, openGuideChapter } from "../src/domain/guideDisclosure.js";
import { groupQualityReports } from "../src/domain/qualityTimeline.js";

const initial = () => ({open:null,groups:{}});
test("automatic collapse applies only to siblings, preserving descendants and other parents",()=>{
  let state=initial();
  const open=(parent,id)=>disclosureOpen(state,parent,id);
  const set=(parent,id,value=true,auto=true)=>{state=setDisclosureOpen(state,parent,id,value,auto);};
  set("chapter","step-a");
  set("step-a","command-a");
  set("other","step-c");
  set("chapter","step-b");
  assert.equal(open("chapter","step-a"),false);
  assert.equal(open("chapter","step-b"),true);
  assert.equal(open("step-a","command-a"),true);
  assert.equal(open("other","step-c"),true);
  set("chapter","step-a");
  assert.equal(open("step-a","command-a"),true);
  assert.equal(open("chapter","step-b"),false);
});
test("switch off retains individual openings and expand/retract all overrides group state",()=>{
  let state=initial();
  state=setDisclosureOpen(state,"chapter","a",true,true);
  state=setDisclosureOpen(state,"chapter","b",true,false);
  assert.equal(disclosureOpen(state,"chapter","a"),true);
  assert.equal(disclosureOpen(state,"chapter","b"),true);
  state=setDisclosureOpen(state,"chapter","c",true,true);
  assert.equal(disclosureOpen(state,"chapter","a"),false);
  assert.equal(disclosureOpen(state,"chapter","b"),false);
  assert.equal(disclosureOpen(state,"chapter","c"),true);
  state={open:true,groups:{}};
  assert.equal(disclosureOpen(state,"chapter","a"),true);
  state=setDisclosureOpen(state,"chapter","a",false,true);
  assert.equal(disclosureOpen(state,"chapter","b"),true);
  state=setDisclosureOpen(state,"chapter","a",true,true);
  assert.equal(disclosureOpen(state,"chapter","b"),false);
  assert.equal(disclosureOpen({open:false,groups:{}},"chapter","a"),false);
});
test("chapter navigation respects automatic and independent modes",()=>{
  assert.deepEqual(openGuideChapter(["a","b"],"c",true,true),["c"]);
  assert.deepEqual(openGuideChapter(["a","b"],"b",true,true),["a"]);
  assert.deepEqual(openGuideChapter(["a"],"b",false,true),["a","b"]);
  assert.deepEqual(openGuideChapter(["a","b"],"b",true),["b"]);
});
test("quality reports group by Brazilian calendar, newest first, without losing invalid dates",()=>{
  const reports=[
    {id:"old",createdAt:"2025-12-31T22:00:00Z"},
    {id:"newer",createdAt:"2026-02-01T03:01:00Z"},
    {id:"boundary",createdAt:"2026-01-01T01:00:00Z"},
    {id:"same-day",createdAt:"2026-02-01T04:00:00Z"},
    {id:"jan",createdAt:"2026-01-15T12:00:00Z"},
    {id:"unknown",createdAt:null},
  ];
  const {sorted,years}=groupQualityReports(reports);
  assert.deepEqual(sorted.map(r=>r.id),["same-day","newer","jan","boundary","old","unknown"]);
  assert.deepEqual(years.map(y=>[y.key,y.count]),[["2026",3],["2025",2],["unknown",1]]);
  assert.deepEqual(years[0].months.map(m=>m.key),["02","01"]);
  assert.equal(years[0].months[0].days[0].label,"01/02/2026");
  assert.equal(years[1].months[0].days[0].label,"31/12/2025");
  assert.equal(years[1].months[0].days[0].reports.length,2);
  assert.equal(groupQualityReports([]).years.length,0);
});
