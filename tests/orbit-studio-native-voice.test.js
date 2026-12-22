import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { matchNativeVoice,studioVoiceChoices,chooseStudioVoice,generateNativeStudioVoice } from "../src/application/orbitStudioVoice.js";
import { createStudioProject } from "../src/domain/orbitStudio.js";
import { validateVoiceRequest,studioNativeVoicePlugin } from "../server/studioNativeVoice.js";
const browser={name:"Microsoft Daniel - Portuguese (Brazil)",lang:"pt-BR",voiceURI:"Daniel",localService:true};
const daniel={id:"winrt:Daniel",name:"Microsoft Daniel",lang:"pt-BR",engine:"winrt"};
const maria={id:"sapi:Maria",name:"Microsoft Maria",lang:"pt-BR",engine:"sapi"};
test("Windows matching accepts browser language suffix but does not substitute another voice",()=>{
  assert.equal(matchNativeVoice(browser,[maria,daniel]),daniel);
  assert.equal(matchNativeVoice(browser,[maria]),null);
  assert.equal(matchNativeVoice({...browser,localService:false},[daniel]),null);
  const choices=studioVoiceChoices([browser],[daniel,maria]);
  assert.equal(choices.length,2);
  assert.equal(chooseStudioVoice({uri:"native:sapi:Maria"},choices).nativeOnly,true);
});
test("native bridge validates text, voice ID and bounded rate/pitch",()=>{
  const input={action:"synthesize",voiceId:daniel.id,text:"Olá!",rate:1,pitch:1};
  assert.deepEqual(validateVoiceRequest(input),input);
  assert.throws(()=>validateVoiceRequest({...input,voiceId:"rm -rf"}));
  assert.throws(()=>validateVoiceRequest({...input,text:"a".repeat(1501)}));
  assert.throws(()=>validateVoiceRequest({...input,pitch:10}));
});
test("local dev endpoint rejects cross-origin requests and returns actual WAV content from synthesis adapter",async(t)=>{
  let listener,calls=0;
  const wav=Buffer.alloc(46);wav.write("RIFF",0);wav.write("WAVE",8);
  const plugin=studioNativeVoicePlugin({platform:"win32",synthesize:async request=>{calls++;return request.action==="list"?{voices:[daniel]}:{wav:wav.toString("base64")};}});
  plugin.configureServer({middlewares:{use:(_path,fn)=>{listener=fn;}}});
  const server=createServer(listener);
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url="http://127.0.0.1:"+server.address().port;
  const headers={"Content-Type":"application/json","X-Orbita-Studio":"1","Origin":url};
  const wrong=await fetch(url,{method:"POST",headers:{...headers,Origin:"https://example.com"},body:'{"action":"list"}'});
  assert.equal(wrong.status,403);assert.equal(calls,0);
  const list=await fetch(url,{method:"POST",headers,body:'{"action":"list"}'});assert.equal((await list.json()).voices[0].id,daniel.id);
  const audio=await fetch(url,{method:"POST",headers,body:JSON.stringify({action:"synthesize",voiceId:daniel.id,text:"Olá!",rate:1,pitch:1})});
  assert.equal(audio.headers.get("content-type"),"audio/wav");assert.equal(Buffer.from(await audio.arrayBuffer()).toString("ascii",0,4),"RIFF");
});
test("unavailable export voice fails explicitly before using a different one",async()=>{
  const project=createStudioProject();
  await assert.rejects(generateNativeStudioVoice(project,project.scenes[0],browser,[maria]),/não está disponível/);
});
test("concurrent voice discovery shares work and avoids a second request being rejected",async t=>{
  let listener,calls=0,release;
  const pending=new Promise(resolve=>{release=resolve;});
  const plugin=studioNativeVoicePlugin({platform:"win32",synthesize:async request=>{assert.equal(request.action,"list");calls++;await pending;return {voices:[daniel]};}});
  plugin.configureServer({middlewares:{use:(_path,fn)=>{listener=fn;}}});
  const server=createServer(listener);
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url="http://127.0.0.1:"+server.address().port;
  const request=()=>fetch(url,{method:"POST",headers:{"Content-Type":"application/json","X-Orbita-Studio":"1","Origin":url},body:'{"action":"list"}'});
  const first=request(),second=request();
  await new Promise(resolve=>setTimeout(resolve,100));
  release();
  for(const response of await Promise.all([first,second])){assert.equal(response.status,200);assert.equal((await response.json()).voices[0].id,daniel.id);}
  assert.equal(calls,1);
});
test("compatible local voices take priority over browser-only names, and match desktop aliases",()=>{
  const onlyBrowser={...browser,name:"Google português",voiceURI:"google",localService:false};
  assert.deepEqual(studioVoiceChoices([onlyBrowser,browser],[daniel]),[browser]);
  assert.equal(matchNativeVoice(browser,[{...daniel,name:"Microsoft Daniel Desktop"}])?.id,daniel.id);
});
