import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { createStudioProject, createBlankStudioProject, normalizeStudioProject, moveStudioScene, removeStudioScenes, studioExportScenes, portableStudioProject, sceneSeconds, makeScene, studioVoiceFor, sceneNeedsMedia, containStudioMedia } from "../src/domain/orbitStudio.js";
import { supportedStudioFormat, drawStudioFrame } from "../src/application/orbitStudioRender.js";
import { readStudioProject, writeStudioProject } from "../src/application/orbitStudioStorage.js";
import { searchWorkspacePages } from "../src/domain/workspaceUsability.js";
test("example covers the distributor workflow and has unique scene IDs",()=>{
  const project=createStudioProject();
  assert.deepEqual(project.scenes.map(s=>s.kind),["introduction","custom","company","products","team","cash","sale","finance"]);
  assert.equal(new Set(project.scenes.map(s=>s.id)).size,8);
});
test("normalize imported JSON clamps settings and rejects invalid scene lists",()=>{
  assert.deepEqual(normalizeStudioProject({scenes:[]}).scenes,[]);
  assert.throws(()=>normalizeStudioProject({scenes:null}));
  assert.throws(()=>normalizeStudioProject({scenes:[null]}));
  assert.throws(()=>normalizeStudioProject({scenes:Array.from({length:41},()=>({}))}));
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
test("WebM preferred to avoid defective browser MP4, no invented MIME",()=>{
  assert.equal(supportedStudioFormat({isTypeSupported:m=>m==="video/mp4"}),null);
  assert.equal(supportedStudioFormat({isTypeSupported:m=>m.includes("vp8")}).extension,"webm");
  assert.equal(supportedStudioFormat({isTypeSupported:()=>false}),null);
});
test("new custom scene and navigator lookup",()=>{
  assert.equal(makeScene("unknown").kind,"custom");
  assert.deepEqual(searchWorkspacePages([{id:"platformStudio",label:"Estúdio do Órbit"}],"roteiro voz").map(x=>x.id),["platformStudio"]);
});


test("new project has two speakers, and existing projects migrate to classic layout",()=>{
  const project=createStudioProject();
  assert.equal(project.scenes[0].layout,"dialogue");
  assert.equal(project.scenes[1].speaker,"owner");
  assert.equal(project.scenes.find(s=>s.kind==="finance").layout,"screen");
  assert.equal(project.scenes.filter(sceneNeedsMedia).length,6);
  const legacy=normalizeStudioProject({voice:{rate:.9},scenes:[{id:"old",title:"Old",narration:"Original",audio:new Blob(["voice"]),audioSeconds:2}]});
  assert.equal(legacy.scenes[0].layout,"board");
  assert.equal(legacy.scenes[0].speaker,"orbit");
  assert.equal(legacy.scenes[0].audio.size,5);
  assert.equal(legacy.voice.rate,.9);assert.equal(legacy.ownerVoice.rate,1);
});
test("each character can have a separate voice; captures extend scene length and remain out of portable JSON",()=>{
  const p=createStudioProject();p.ownerVoice.rate=.8;p.voice.rate=1.2;
  const scene=p.scenes[1]; assert.equal(studioVoiceFor(p,scene).rate,.8);
  assert.equal(studioVoiceFor(p,p.scenes[0]).rate,1.2);
  const clip={...p.scenes[2],duration:3,media:new Blob(["video"]),mediaType:"video",mediaSeconds:15};
  p.scenes[2]=clip;assert.equal(sceneSeconds(clip),15);assert.equal(sceneNeedsMedia(clip),false);
  const portable=portableStudioProject(p);
  assert.equal(portable.scenes[2].media,undefined);assert.equal(sceneNeedsMedia(normalizeStudioProject(portable).scenes[2]),true);
});
test("local project persistence retains linked capture",async()=>{
  const project=createStudioProject();project.scenes[2].media=new Blob(["screen"]);project.scenes[2].mediaType="image";
  await writeStudioProject("capture-admin",project);
  const loaded=normalizeStudioProject(await readStudioProject("capture-admin"));assert.equal(await loaded.scenes[2].media.text(),"screen");
});
test("capture contains the whole image and rendering uses the attached media only for layouts requiring it",()=>{
  assert.deepEqual(containStudioMedia(1920,1080,0,0,960,540),{x:0,y:0,width:960,height:540});
  assert.deepEqual(containStudioMedia(100,200,0,0,200,200),{x:50,y:0,width:100,height:200});
  let calls=0;
  const ctx=new Proxy({measureText:value=>({width:value.length*10}),drawImage:()=>{calls++;}},{get:(obj,key)=>obj[key]??(()=>{}),set:(obj,key,val)=>{obj[key]=val;return true;}});
  const canvas={width:1280,height:720,getContext:()=>ctx};
  const project=createStudioProject(), media={type:"image",element:{naturalWidth:1280,naturalHeight:720}};
  for(const layout of ["board","dialogue","coaching","screen"])drawStudioFrame(canvas,project,{...project.scenes[0],layout},2,true,.5,media);
  assert.equal(calls,2);
});

test("individual presentation remains independent of screen captures",()=>{
  const project=createStudioProject();
  const item={...project.scenes[0],layout:"solo",speaker:"owner"};
  const normalized=normalizeStudioProject({...project,scenes:[item]});
  assert.equal(normalized.scenes[0].layout,"solo");
  assert.equal(sceneNeedsMedia(normalized.scenes[0]),false);
});


test("scene deletion keeps surviving order, media, selection and valid exclusions",()=>{
  const scenes=createStudioProject().scenes.slice(0,5);
  scenes[3].audio=new Blob(["narration"]);
  const [a,b,c,d,e]=scenes;
  const next=removeStudioScenes(scenes,[b.id,c.id],b.id,[c.id,d.id]);
  assert.deepEqual(next.scenes,[a,d,e]);
  assert.equal(next.scenes[1].audio,d.audio);
  assert.equal(next.selectedId,d.id);
  assert.deepEqual(next.excludedIds,[d.id]);
  assert.equal(next.removedCount,2);
  assert.equal(scenes.length,5);
  assert.equal(removeStudioScenes(scenes,[e.id],e.id).selectedId,d.id);
  assert.equal(removeStudioScenes(scenes,[a.id],c.id).selectedId,c.id);
  const all=removeStudioScenes(scenes,scenes.map(item=>item.id),c.id,[a.id]);
  assert.deepEqual(all,{scenes:[],selectedId:"",excludedIds:[],removedCount:5});
});

test("blank project stays blank when saved, exported and reopened, while the example is available",async()=>{
  const blank=createBlankStudioProject();
  assert.equal(blank.company,"Minha empresa");
  assert.deepEqual(blank.scenes,[]);
  assert.deepEqual(studioExportScenes(blank.scenes,[],"all"),[]);
  assert.deepEqual(normalizeStudioProject(JSON.parse(JSON.stringify(portableStudioProject(blank)))).scenes,[]);
  await writeStudioProject("admin-empty",blank);
  assert.deepEqual(normalizeStudioProject(await readStudioProject("admin-empty")).scenes,[]);
  const custom=makeScene();
  assert.equal(custom.kind,"custom");
  assert.equal(custom.narration,"");
  assert.equal(custom.visual,"");
  assert.equal(createStudioProject().scenes.length,8);
});
