import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { createStudioProject, normalizeStudioProject } from "../src/domain/orbitStudio.js";
import { createStudioBackup, importStudioBackup } from "../src/application/studioProjectBackup.js";
import { createStudioDraftSession } from "../src/application/studioDraftSession.js";
import { readStudioProject, readStudioDraft, writeStudioProject } from "../src/application/orbitStudioStorage.js";
import { requestStudioNavigation, registerStudioNavigation } from "../src/application/studioNavigation.js";
function fixture(){
  const p=createStudioProject();
  Object.assign(p.scenes[0],{media:new Blob([new Uint8Array([0x1a,0x45,0xdf,0xa3,1,2,3])],{type:"video/webm"}),mediaType:"video",mediaName:"captura.webm",mediaSeconds:12,audio:new Blob([new Uint8Array([8,9,10])],{type:"audio/wav"}),audioName:"voz.wav",audioSeconds:3,timeline:{videoIn:2,videoOut:11,originalAudio:true,originalVolume:.5,narrationVolume:.7,cues:[{id:"legenda",start:1,end:3,text:"Olá"}]}});
  Object.assign(p.scenes[1],{media:new Blob(["imagem"],{type:"image/png"}),mediaType:"image",mediaName:"quadro.png"});
  return normalizeStudioProject(p);
}
test("backup round trip retains every scene, original bytes, settings, trims and captions",async()=>{
  const p=fixture(),backup=createStudioBackup(p),q=await importStudioBackup(backup);
  const metadata=project=>({...project,scenes:project.scenes.map(({audio:_audio,media:_media,...scene})=>scene)});
  assert.deepEqual(metadata(q),metadata(p));
  for(let i=0;i<p.scenes.length;i++)for(const key of ["audio","media"]){
    const expected=p.scenes[i][key],actual=q.scenes[i][key];
    if(expected){assert.equal(actual.type,expected.type);assert.deepEqual(new Uint8Array(await actual.arrayBuffer()),new Uint8Array(await expected.arrayBuffer()));}
    else assert.equal(actual,null);
  }
  assert.equal(q.scenes[0].timeline.videoIn,2);assert.equal(q.scenes[0].timeline.cues[0].text,"Olá");
});
test("truncation, appended bytes and corrupt manifest are rejected, not partially restored",async()=>{
  const backup=createStudioBackup(fixture());
  await assert.rejects(importStudioBackup(backup.slice(0,backup.size-1)));
  await assert.rejects(importStudioBackup(new Blob([backup,"extra"])));
  await assert.rejects(importStudioBackup(new Blob(["not-a-backup!!!"])));
  const p=fixture();p.scenes[0].mediaType="";
  assert.throws(()=>createStudioBackup(p),/Mídia inválida/);
});
test("recovery draft is independent of the explicit save and restores media per account",async()=>{
  const original=fixture();await writeStudioProject("draft-a",original);
  const editor=createStudioDraftSession("draft-a",createStudioProject());
  await editor.load();
  editor.edit(p=>({...p,name:"draft only"}),true);await editor.checkpoint();
  assert.equal((await readStudioProject("draft-a")).name,original.name);
  assert.equal(await readStudioDraft("draft-b"),null);
  const resumed=createStudioDraftSession("draft-a",createStudioProject());
  const recovered=await resumed.load();
  assert.equal(recovered.recovered,true);assert.equal(recovered.project.name,"draft only");
  assert.equal(recovered.project.scenes[0].media.size,7);
  await resumed.save();
  assert.equal(await readStudioDraft("draft-a"),null);
  assert.equal((await readStudioProject("draft-a")).name,"draft only");
});
test("discard serializes pending checkpoints, leaves last saved project and does not resurrect draft",async()=>{
  const original=fixture();await writeStudioProject("discard-a",original);
  const editor=createStudioDraftSession("discard-a",original,()=>{},10);
  await editor.load();
  editor.edit(p=>({...p,name:"discard me"}),true);
  editor.edit(p=>({...p,name:"later pending"}));
  await editor.discard();editor.dispose();
  await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(await readStudioDraft("discard-a"),null);
  assert.equal((await readStudioProject("discard-a")).name,original.name);
});
test("navigation action is deferred until confirmed; clean editor permits action immediately",()=>{
  const old=globalThis.window;
  const target=new EventTarget();
  target.location={href:"https://example.test/#/app"};
  target.history={replaceState:()=>{}};
  globalThis.window=target;
  let blocked=true,callback,calls=0;
  const unregister=registerStudioNavigation({blocked:()=>blocked,prompt:action=>{callback=action;}});
  try{
    assert.equal(requestStudioNavigation(()=>calls++),false);assert.equal(calls,0);
    callback();assert.equal(calls,1);
    blocked=false;assert.equal(requestStudioNavigation(()=>calls++),true);assert.equal(calls,2);
  }finally{unregister();globalThis.window=old;}
});
