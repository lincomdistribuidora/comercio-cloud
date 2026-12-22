import test from "node:test";
import assert from "node:assert/strict";
import { studioNarrationSource,studioVoiceSource,resolveStudioNarration } from "../src/application/orbitStudioVoice.js";
import { createStudioProject } from "../src/domain/orbitStudio.js";
import { hasStudioSpeechSignal,openStudioSpeechCapture,captureStudioSpeech } from "../src/application/orbitStudioSpeechCapture.js";

const voice={voiceURI:"Microsoft Daniel",name:"Microsoft Daniel - Portuguese (Brazil)",lang:"pt-BR",localService:true};
test("browser-only voices never trigger sharing; directly exportable Microsoft voices work at any pitch",()=>{
  const project=createStudioProject(),scene={...project.scenes[0],audio:null,narration:"Olá!"};
  assert.equal(studioNarrationSource(project,scene,[voice],[]),"unavailable");
  assert.equal(studioNarrationSource(project,{...scene,narration:""},[voice],[]),"none");
  assert.equal(studioNarrationSource(project,{...scene,audio:new Blob(["custom"])},[voice],[]),"custom");
  assert.equal(studioNarrationSource(project,scene,[],[]),"unavailable");
  const native={id:"winrt:Daniel",name:"Microsoft Daniel",lang:"pt-BR",engine:"winrt"};
  assert.equal(studioVoiceSource(voice,[native],{pitch:1.1}),"native");
  assert.equal(studioVoiceSource(voice,[{...native,engine:"sapi"}],{pitch:1.1}),"native");
});
test("every export resolves personalized audio first and never skips a scripted narration",async()=>{
  const recorded=new Blob(["recorded"]),generated=new Blob(["generated"]);
  const scene={title:"Cena",narration:"Olá!"};
  assert.equal(await resolveStudioNarration({...scene,audio:recorded},()=>{throw Error("must not generate");}),recorded);
  assert.equal(await resolveStudioNarration(scene,async()=>generated),generated);
  assert.equal(await resolveStudioNarration({...scene,narration:""},async()=>generated),null);
  await assert.rejects(resolveStudioNarration(scene,async()=>null),/narração/);
});
test("silence is not mistaken for captured speech",()=>{
  const wrap=data=>({numberOfChannels:1,sampleRate:48000,getChannelData:()=>data});
  assert.equal(hasStudioSpeechSignal(wrap(new Float32Array(48000))),false);
  assert.equal(hasStudioSpeechSignal(wrap(new Float32Array(48000).fill(.05))),true);
});
test("capture requests audio permission, records only audio, uses selected voice and closes sharing",async t=>{
  class Track extends EventTarget{readyState="live";stop(){this.readyState="ended";}}
  const audio=new Track(),video=new Track();let options,utterance,recordedTracks;
  const stream={getAudioTracks:()=>[audio],getTracks:()=>[audio,video]};
  const globals={
    navigator:{mediaDevices:{getDisplayMedia:async request=>{options=request;return stream;}}},
    MediaStream:class{constructor(tracks){recordedTracks=tracks;}},
    MediaRecorder:class{
      static isTypeSupported(){return true;}
      mimeType="audio/webm";state="inactive";
      start(){this.state="recording";}
      stop(){this.state="inactive";this.ondataavailable({data:new Blob(["sound"])});this.onstop();}
    },
    speechSynthesis:{speak:msg=>{utterance=msg;queueMicrotask(()=>msg.onend());},cancel(){}},
    SpeechSynthesisUtterance:class{constructor(value){this.text=value;}},
    AudioContext:class{async decodeAudioData(){return {numberOfChannels:1,sampleRate:48000,getChannelData:()=>new Float32Array(48000).fill(.05)};}async close(){}}
  };
  for(const [key,value] of Object.entries(globals)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
  }
  const controller=new AbortController(),capture=await openStudioSpeechCapture(controller.signal);
  assert.equal(options.systemAudio,"include");
  const blob=await captureStudioSpeech(capture,"Olá!",voice,{rate:.9,pitch:1.2,volume:.5},controller.signal);
  assert.ok(blob.size);
  assert.deepEqual(recordedTracks,[audio]);
  assert.equal(utterance.voice,voice);
  assert.equal(utterance.rate,.9);assert.equal(utterance.pitch,1.2);assert.equal(utterance.volume,1);
  capture.dispose();assert.equal(video.readyState,"ended");assert.equal(audio.readyState,"ended");
  const noAudio=new Track();
  navigator.mediaDevices.getDisplayMedia=async()=>({getAudioTracks:()=>[],getTracks:()=>[noAudio]});
  await assert.rejects(openStudioSpeechCapture(controller.signal),/não contém áudio/);
  assert.equal(noAudio.readyState,"ended");
});
