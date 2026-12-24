import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { KOKORO_VOICES, runKokoroVoice } from "../server/studioKokoroVoice.js";
import { studioNativeVoicePlugin, validateVoiceRequest } from "../server/studioNativeVoice.js";
import { studioVoiceChoices, chooseStudioVoice, studioNarrationSource } from "../src/application/orbitStudioVoice.js";
import { createStudioProject, normalizeStudioProject } from "../src/domain/orbitStudio.js";

const windows={id:"winrt:Daniel",name:"Microsoft Daniel",lang:"pt-BR",engine:"winrt"};
const browser={name:"Microsoft Daniel",lang:"pt-BR",voiceURI:"Daniel",localService:true};
const input={action:"synthesize",voiceId:"kokoro:pm_alex",text:"Bem-vindo ao Órbita!",rate:1,pitch:1};
const wav=Buffer.alloc(46);wav.write("RIFF",0);wav.write("WAVE",8);

test("Kokoro exposes three pt-BR voices without replacing Windows defaults",()=>{
  const all=[windows,...KOKORO_VOICES];
  const choices=studioVoiceChoices([browser],all);
  assert.equal(choices.length,4);
  assert.equal(chooseStudioVoice({},choices).voiceURI,"Daniel");
  assert.equal(chooseStudioVoice({uri:"Daniel"},choices).voiceURI,"Daniel");
  const project=normalizeStudioProject({...createStudioProject(),voice:{uri:"native:kokoro:pm_alex"},ownerVoice:{uri:"native:kokoro:pf_dora"}});
  assert.equal(chooseStudioVoice(project.voice,choices).engine,"kokoro");
  assert.equal(project.ownerVoice.uri,"native:kokoro:pf_dora");
  assert.equal(studioNarrationSource(project,project.scenes[0],choices,all),"native");
  assert.equal(studioNarrationSource(project,{...project.scenes[0],audio:new Blob(["audio"])},choices,all),"custom");
  assert.equal(chooseStudioVoice(project.voice,studioVoiceChoices([browser],[windows])),null);
  assert.equal(studioNarrationSource(project,project.scenes[0],[browser],[windows]),"unavailable");
  assert.equal(chooseStudioVoice({},studioVoiceChoices([],KOKORO_VOICES)).engine,"kokoro");
});
test("Kokoro bridge accepts only known voice ids and bounded settings",()=>{
  assert.deepEqual(validateVoiceRequest(input),input);
  assert.throws(()=>validateVoiceRequest({...input,voiceId:"kokoro:unknown"}));
  assert.throws(()=>validateVoiceRequest({...input,voiceId:"kokoro:../../file"}));
  assert.throws(()=>validateVoiceRequest({...input,rate:5}));
});
async function endpoint(t,options){
  let listener;
  studioNativeVoicePlugin(options).configureServer({middlewares:{use:(_path,fn)=>{listener=fn;}}});
  const server=createServer(listener);
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url="http://127.0.0.1:"+server.address().port;
  return (body,origin=url)=>fetch(url,{method:"POST",headers:{"Content-Type":"application/json","X-Orbita-Studio":"1",Origin:origin},body:JSON.stringify(body)});
}
test("combined local bridge routes WAV to the selected engine and denies cross-origin",async t=>{
  const received=[];
  const adapter=(name,voices)=>async request=>{received.push([name,request.action]);return request.action==="list"?{voices}:{wav:wav.toString("base64")};};
  const post=await endpoint(t,{platform:"win32",synthesize:adapter("windows",[windows]),kokoro:adapter("kokoro",KOKORO_VOICES)});
  assert.equal((await post(input,"https://example.com")).status,403);
  const list=await (await post({action:"list"})).json();
  assert.equal(list.voices.length,4);
  assert.equal((await post(input)).headers.get("content-type"),"audio/wav");
  assert.equal((await post({...input,voiceId:windows.id})).status,200);
  assert.deepEqual(received.filter(([,action])=>action==="synthesize"),[["kokoro","synthesize"],["windows","synthesize"]]);
});
test("Kokoro can run on Linux and a failing optional engine cannot hide Windows voices",async t=>{
  const post=await endpoint(t,{platform:"linux",synthesize:async()=>{throw Error("Windows must not execute");},kokoro:async request=>request.action==="list"?{voices:KOKORO_VOICES}:{wav:wav.toString("base64")}});
  assert.equal((await (await post({action:"list"})).json()).voices.length,3);
  assert.equal((await post(input)).status,200);
  assert.equal((await post({...input,voiceId:windows.id})).status,400);
  const windowsPost=await endpoint(t,{platform:"win32",synthesize:async()=>({voices:[windows]}),kokoro:async()=>{throw Error("unavailable");}});
  assert.deepEqual((await (await windowsPost({action:"list"})).json()).voices,[windows]);
});
const localReady=(await runKokoroVoice({action:"list"})).voices.length>0;
test("prepared Kokoro produces a real WAV offline (optional local model)",{skip:!localReady},async()=>{
  const result=await runKokoroVoice(input);
  const audio=Buffer.from(result.wav,"base64");
  assert.equal(audio.toString("ascii",0,4),"RIFF");
  assert.equal(audio.toString("ascii",8,12),"WAVE");
  assert.equal(audio.readUInt32LE(24),24000);
  assert.ok(audio.length>24000);
});
