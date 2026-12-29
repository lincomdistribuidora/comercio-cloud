import test from "node:test";
import assert from "node:assert/strict";
import { makeScene, normalizeStudioProject, portableStudioProject, sceneSeconds } from "../src/domain/orbitStudio.js";
import { normalizeStudioTimeline, sceneVideoWindow, cuesFromSrt, cuesToSrt, timelineCueAt, validateCueVoice } from "../src/domain/studioTimeline.js";
import { prepareStudioTracks, scheduleStudioTracks, trackSceneLength, talkingAt } from "../src/application/studioTimelineAudio.js";
import { studioNarrationSource } from "../src/application/orbitStudioVoice.js";
test("cortes não destroem a mídia nem expandem para a duração original",()=>{
  const scene={...makeScene(),layout:"screen",duration:2,media:new Blob(["video"]),mediaType:"video",mediaSeconds:60,audio:new Blob(["audio"]),audioSeconds:20,
    timeline:normalizeStudioTimeline({videoIn:10,videoOut:20,audioIn:2,audioOut:6,audioOffset:8})};
  assert.deepEqual(sceneVideoWindow(scene),{start:10,end:20,duration:10});
  assert.equal(sceneSeconds(scene),12);
  const saved=normalizeStudioProject({scenes:[scene]}).scenes[0];
  assert.deepEqual(saved.timeline,scene.timeline);
  assert.equal(saved.media,scene.media);
  assert.equal(portableStudioProject({scenes:[saved]}).scenes[0].media,undefined);
  assert.deepEqual(portableStudioProject({scenes:[saved]}).scenes[0].timeline,scene.timeline);
  assert.equal(sceneSeconds({...scene,timeline:normalizeStudioTimeline({...scene.timeline,mode:"none"})}),10);
});
test("legendas SRT preservam segundos e silêncio entre intervalos",()=>{
  const cues=cuesFromSrt("1\n00:00:01,500 --> 00:00:03,000\nOlá mundo\n\n2\n00:00:04,000 --> 00:00:06,100\nPróxima fala");
  const scene={timeline:{cues}};
  assert.equal(timelineCueAt(scene,1.5),"Olá mundo");
  assert.equal(timelineCueAt(scene,3),"");
  assert.deepEqual(cuesFromSrt(cuesToSrt(cues)).map(({start,end,text})=>({start,end,text})),cues.map(({start,end,text})=>({start,end,text})));
  assert.throws(()=>validateCueVoice([...cues,{start:2,end:4,text:"sobrepõe"}]),/sobrepor/);
});
test("narração por legenda ignora o áudio vinculado e segue os horários",async()=>{
  const scene={...makeScene(),audio:new Blob(["old"]),duration:2,timeline:normalizeStudioTimeline({mode:"cues",cues:[{start:2,end:4,text:"Texto revisado"},{start:6,end:8,text:"Outra fala"}]})};
  const texts=[];
  const context={decodeAudioData:async()=>({duration:2.5})};
  const tracks=await prepareStudioTracks(scene,{},context,async item=>{texts.push(item.narration);assert.equal(item.audio,null);return new Blob(["voice"]);});
  assert.deepEqual(texts,["Texto revisado","Outra fala"]);
  assert.equal(tracks[0].rate,1.25);
  assert.equal(tracks[0].offset,2);
  assert.equal(trackSceneLength(scene,tracks),8);
  assert.equal(talkingAt(tracks,4),false);
  assert.equal(talkingAt(tracks,6.5),true);
  const calls=[];
  const engine={createBufferSource:()=>({playbackRate:{},connect(){},start(...args){calls.push(args);}}),createGain:()=>({gain:{},connect(){}})};
  scheduleStudioTracks(engine,{},tracks,100);
  assert.deepEqual(calls,[[102,0,2.5],[106,0,2.5]]);
  await assert.rejects(prepareStudioTracks(scene,{}, {decodeAudioData:async()=>({duration:4})},async()=>new Blob(["voice"])),/não cabe/);
});
test("desativar narração não exige voz local nem decodifica arquivo",async()=>{
  const scene={...makeScene(),narration:"Não narrar",audio:new Blob(["old"]),timeline:normalizeStudioTimeline({mode:"none"})};
  assert.equal(studioNarrationSource({},scene,[],[]),"none");
  assert.deepEqual(await prepareStudioTracks(scene,{},null,()=>{throw new Error("não chamar");}),[]);
});
test("faixa de áudio original respeita o corte, narração tem posição independente",async()=>{
  const scene={...makeScene(),layout:"screen",media:new Blob(["video"]),mediaType:"video",mediaSeconds:10,audio:new Blob(["new"]),audioSeconds:10,duration:2,
    timeline:normalizeStudioTimeline({originalAudio:true,originalVolume:.5,videoIn:2,videoOut:5,audioOffset:1,audioIn:3,audioOut:5,narrationVolume:.6})};
  const tracks=await prepareStudioTracks(scene,{}, {decodeAudioData:async()=>({duration:10})});
  assert.deepEqual(tracks.map(({offset,sourceStart,duration,volume})=>({offset,sourceStart,duration,volume})),[{offset:0,sourceStart:2,duration:3,volume:.5},{offset:1,sourceStart:3,duration:2,volume:.6}]);
});

test("endpoint local FFmpeg extrai WAV de um vídeo real e bloqueia origem externa",async t=>{
  const {studioFfmpegAvailable}=await import("../server/studioVideoExport.js");
  if(!await studioFfmpegAvailable()){t.skip("FFmpeg/FFprobe não instalado");return;}
  const {studioMediaToolsPlugin}=await import("../server/studioMediaTools.js");
  const {createServer}=await import("node:http");
  const {execFileSync}=await import("node:child_process");
  const {mkdtemp,readFile,rm}=await import("node:fs/promises");
  const {tmpdir}=await import("node:os");
  const {join}=await import("node:path");
  const dir=await mkdtemp(join(tmpdir(),"orbita-timeline-test-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  let listener;
  studioMediaToolsPlugin().configureServer({config:{root:dir},middlewares:{use:(_path,fn)=>{listener=fn;}}});
  const server=createServer(listener);
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url="http://127.0.0.1:"+server.address().port;
  const source=join(dir,"capture.webm");
  execFileSync("ffmpeg",["-hide_banner","-v","error","-f","lavfi","-i","color=c=blue:s=160x90:r=24","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","1","-c:v","libvpx","-c:a","libopus",source]);
  const body=await readFile(source);
  const headers={"Content-Type":"application/octet-stream","X-Orbita-Studio":"1",Origin:url};
  const wrong=await fetch(url+"/audio",{method:"POST",headers:{...headers,Origin:"https://example.test"},body});
  assert.equal(wrong.status,403);
  const response=await fetch(url+"/audio",{method:"POST",headers,body});
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"audio/wav");
  assert.equal(Buffer.from(await response.arrayBuffer()).toString("ascii",0,4),"RIFF");
  await new Promise(resolve=>setTimeout(resolve,100));
  const missing=await fetch(url+"/transcribe",{method:"POST",headers,body});
  assert.equal(missing.status,400);
  assert.match((await missing.json()).error,/Whisper local não preparado/);
});
