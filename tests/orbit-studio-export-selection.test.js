import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject,studioExportScenes,sceneNeedsMedia } from "../src/domain/orbitStudio.js";
import { exportStudioVideo } from "../src/application/orbitStudioRender.js";
import { waitStudioOperation } from "../src/application/orbitStudioAsync.js";

test("all scenes selected by default; exclusions preserve script order, including new scenes",()=>{
  const {scenes}=createStudioProject();
  assert.deepEqual(studioExportScenes(scenes,[],"selection"),scenes);
  const omitted=[scenes[1].id,scenes[3].id];
  assert.deepEqual(studioExportScenes(scenes,omitted,"selection"),scenes.filter(s=>!omitted.includes(s.id)));
  assert.deepEqual(studioExportScenes(scenes,scenes.map(s=>s.id),"selection"),[]);
  assert.deepEqual(studioExportScenes([...scenes,{id:"new"}],omitted,"selection").at(-1),{id:"new"});
  assert.deepEqual(studioExportScenes(scenes,omitted,"all"),scenes);
  assert.deepEqual(studioExportScenes(scenes,omitted,"scene",scenes[1].id),[scenes[1]]);
});
test("every export passes missing real screen captures to rendering rather than blocking",async t=>{
  const project=createStudioProject();
  const scene=project.scenes.find(sceneNeedsMedia);
  assert.ok(scene);assert.ok(!scene.media);assert.ok(scene.narration.trim());
  const globals={MediaRecorder:class{static isTypeSupported(){return true;}},HTMLCanvasElement:class{captureStream(){}},AudioContext:class{},cancelAnimationFrame:()=>{},document:{createElement:()=>({})}};
  for(const [key,value] of Object.entries(globals)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
  }
  const audioContext={createMediaStreamDestination:()=>({stream:{getTracks:()=>[]}}),resume:async()=>{}};
  let called=0;
  for(const scope of ["all","selection","scene"]){
    const scenes=studioExportScenes([scene],[],scope,scene.id);
    await assert.rejects(exportStudioVideo({...project,scenes},{audioContext,generateAudio:async item=>{assert.equal(item.id,scene.id);called++;throw Error("reached narration stage");}}),/reached narration stage/);
  }
  assert.equal(called,3);
});
test("browser promises that stall report an actionable error, and cancel promptly",async()=>{
  assert.equal(await waitStudioOperation(Promise.resolve(42)),42);
  await assert.rejects(waitStudioOperation(new Promise(()=>{}),{timeout:10,message:"timeout stage"}),/timeout stage/);
  const controller=new AbortController();
  const result=waitStudioOperation(new Promise(()=>{}),{signal:controller.signal});
  controller.abort();
  await assert.rejects(result,{name:"AbortError"});
});
