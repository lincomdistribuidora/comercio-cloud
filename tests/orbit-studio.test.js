import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { createStudioProject, normalizeStudioProject, moveStudioScene, portableStudioProject, sceneSeconds, makeScene } from "../src/domain/orbitStudio.js";
import { supportedStudioFormat } from "../src/application/orbitStudioRender.js";
import { readStudioProject, writeStudioProject } from "../src/application/orbitStudioStorage.js";
import { searchWorkspacePages } from "../src/domain/workspaceUsability.js";
test("example covers the distributor workflow and has unique scene IDs",()=>{
  const project=createStudioProject();
  assert.deepEqual(project.scenes.map(s=>s.kind),["introduction","company","products","team","cash","sale","finance"]);
  assert.equal(new Set(project.scenes.map(s=>s.id)).size,7);
});
test("normalize imported JSON clamps settings and rejects invalid scene lists",()=>{
  assert.throws(()=>normalizeStudioProject({scenes:[]}));
  const project=normalizeStudioProject({accent:"invalid",voice:{rate:10,pitch:-3,volume:2},scenes:[{id:"../bad",duration:-5,kind:"other"},{id:"a",duration:999}]});
  assert.equal(project.accent,"#45dfe9");assert.equal(project.voice.rate,1.4);assert.equal(project.voice.pitch,.5);assert.equal(project.voice.volume,1);
  assert.equal(project.scenes[0].duration,2);assert.equal(project.scenes[1].duration,180);assert.notEqual(project.scenes[0].id,"../bad");
});
test("reorder does not mutate the original and duration accommodates recorded narration",()=>{
  const project=createStudioProject(), first=project.scenes[0];
  const next=moveStudioScene(project.scenes,first.id,1);
  assert.equal(next[1].id,first.id);assert.equal(project.scenes[0].id,first.id);
  assert.equal(sceneSeconds({...first,duration:5,audio:new Blob(["sample"]),audioSeconds:10}),10.4);
  assert.equal(sceneSeconds({...first,duration:5,audio:null,audioSeconds:10}),5);
});
test("portable script excludes recorded audio but retains scene identifiers",()=>{
  const project=createStudioProject();project.scenes[0].audio=new Blob(["sample"]);
  const plain=portableStudioProject(project);
  assert.equal(plain.scenes[0].audio,undefined);assert.equal(plain.scenes[0].id,project.scenes[0].id);
});
test("local saves retain the audio and isolate each administrator",async()=>{
  const project=createStudioProject();project.scenes[0].audio=new Blob(["voice"]);
  await writeStudioProject("admin-a",project);
  const loaded=await readStudioProject("admin-a");
  assert.equal(await loaded.scenes[0].audio.text(),"voice");
  assert.equal(await readStudioProject("admin-b"),null);
});
test("MP4 preferred when compatible, otherwise WebM, no invented MIME",()=>{
  assert.equal(supportedStudioFormat({isTypeSupported:m=>m==="video/mp4"}).extension,"mp4");
  assert.equal(supportedStudioFormat({isTypeSupported:m=>m.includes("vp8")}).extension,"webm");
  assert.equal(supportedStudioFormat({isTypeSupported:()=>false}),null);
});
test("new custom scene and navigator lookup",()=>{
  assert.equal(makeScene("unknown").kind,"custom");
  assert.deepEqual(searchWorkspacePages([{id:"platformStudio",label:"Estúdio do Órbit"}],"roteiro voz").map(x=>x.id),["platformStudio"]);
});
