import test from "node:test";
import assert from "node:assert/strict";
import { startStudioRecorder, startStudioAudioWarmup, STUDIO_CHUNK_MS } from "../src/application/orbitStudioRecorder.js";

class Recorder extends EventTarget {
  state="inactive";
  start(milliseconds){this.state="recording";this.timeslice=milliseconds;}
  emit(type,fields={}){this.dispatchEvent(Object.assign(new Event(type),fields));}
}
function frameScheduler(){
  const pending=new Map();let id=0;
  return {
    pending,requestFrame:callback=>{pending.set(++id,callback);return id;},
    cancelFrame:frame=>pending.delete(frame),
    tick(timestamp){for(const [key,callback] of [...pending]){pending.delete(key);callback(timestamp);}},
  };
}

test("film waits for nonempty encoded data, rather than recording state or a fixed delay",async()=>{
  const recorder=new Recorder(), scheduler=frameScheduler();
  let ready=false,painted=0;
  const result=startStudioRecorder(recorder,()=>painted++,scheduler).then(()=>{ready=true;});
  assert.equal(recorder.timeslice,STUDIO_CHUNK_MS);
  assert.equal(recorder.state,"recording");
  assert.equal(painted,1);
  scheduler.tick(100);
  recorder.emit("start");
  recorder.emit("dataavailable",{data:new Blob([])});
  await Promise.resolve();
  assert.equal(ready,false);
  scheduler.tick(150);
  assert.ok(painted>=3);
  recorder.emit("dataavailable",{data:new Blob(["video bytes"])});
  await result;
  assert.equal(ready,true);
  assert.equal(scheduler.pending.size,0);
});

test("encoder startup cancels promptly and stops the opening-frame pump",async()=>{
  const recorder=new Recorder(),scheduler=frameScheduler(),controller=new AbortController();
  const result=startStudioRecorder(recorder,()=>{}, {...scheduler,signal:controller.signal});
  controller.abort();
  await assert.rejects(result,{name:"AbortError"});
  assert.equal(scheduler.pending.size,0);
});

test("encoder startup errors and stalls are reported without consuming the scene",async()=>{
  const recorder=new Recorder(), scheduler=frameScheduler();
  const result=startStudioRecorder(recorder,()=>{},scheduler);
  recorder.emit("error",{error:new Error("encoder failed")});
  await assert.rejects(result,/encoder failed/);
  assert.equal(scheduler.pending.size,0);
  await assert.rejects(startStudioRecorder(new Recorder(),()=>{}, {...scheduler,timeout:5}),/não iniciou a codificação/);
  assert.equal(scheduler.pending.size,0);
  await assert.rejects(startStudioRecorder(new Recorder(),()=>{throw Error("paint failed");},scheduler),/paint failed/);
  assert.equal(scheduler.pending.size,0);
});

 test("audio destination receives silent PCM before the recorder waits for its first chunk",async()=>{
  const recorder=new Recorder(),scheduler=frameScheduler(),destination={};
  let connected=false,started=false;
  const source={offset:{value:1},connect(target){assert.equal(target,destination);connected=true;},start(){assert.equal(this.offset.value,0);assert.ok(connected);started=true;}};
  assert.equal(startStudioAudioWarmup({createConstantSource:()=>source},destination),source);
  const result=startStudioRecorder(recorder,()=>{assert.ok(started);},scheduler);
  recorder.emit("dataavailable",{data:new Blob(["muxed"])});
  await result;
});
