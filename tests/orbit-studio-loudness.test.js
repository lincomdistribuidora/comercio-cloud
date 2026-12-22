import test from "node:test";
import assert from "node:assert/strict";
import { studioSpeechGain,normalizedStudioWav } from "../src/application/orbitStudioLoudness.js";
const signal=level=>{
  const data=Float32Array.from({length:4800},(_,i)=>i<1000?0:Math.sin(i/10)*level);
  return {numberOfChannels:1,length:data.length,sampleRate:48000,getChannelData:()=>data};
};
test("quiet and loud automatic voices normalize to the same level without clipping",async()=>{
  const loud=signal(.6),quiet=signal(.04);
  const outputL=.6*studioSpeechGain(loud),outputQ=.04*studioSpeechGain(quiet);
  assert.ok(Math.abs(outputL-outputQ)<.005);
  assert.ok(outputL<=.708);
  assert.throws(()=>studioSpeechGain(signal(0)),/silenciosa/);
  const wav=await normalizedStudioWav(quiet).arrayBuffer();
  const view=new DataView(wav);
  assert.equal(view.getUint32(40,true),quiet.length*2);
  assert.equal(new TextDecoder().decode(wav.slice(0,4)),"RIFF");
});
