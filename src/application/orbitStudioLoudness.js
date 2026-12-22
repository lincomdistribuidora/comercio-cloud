// Normalize automatic speech to a consistent active RMS, with peak headroom.
// Deliberately exclude quiet pauses from the estimate and preserve slider volume
// separately. No compression/gain is applied to imported or recorded audio.
export function studioSpeechGain(buffer){
  let peak=0;
  for(let ch=0;ch<buffer.numberOfChannels;ch++)for(const v of buffer.getChannelData(ch))peak=Math.max(peak,Math.abs(v));
  if(!Number.isFinite(peak)||peak<.001)throw new Error("O motor de voz retornou uma narração silenciosa.");
  const threshold=Math.max(.0005,peak*.025);
  let sum=0,count=0;
  for(let ch=0;ch<buffer.numberOfChannels;ch++)for(const v of buffer.getChannelData(ch))if(Math.abs(v)>=threshold){sum+=v*v;count++;}
  if(!count)throw new Error("O motor de voz retornou uma narração silenciosa.");
  const rms=Math.sqrt(sum/count);
  return Math.min(32,0.13/rms,Math.pow(10,-3/20)/peak);
}
export function normalizedStudioWav(buffer){
  const gain=studioSpeechGain(buffer),channels=buffer.numberOfChannels,frames=buffer.length;
  const wav=new ArrayBuffer(44+frames*channels*2),view=new DataView(wav);
  const write=(offset,value)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
  write(0,"RIFF");view.setUint32(4,wav.byteLength-8,true);write(8,"WAVE");write(12,"fmt ");
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,buffer.sampleRate,true);
  view.setUint32(28,buffer.sampleRate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,wav.byteLength-44,true);
  const samples=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
  let offset=44;
  for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++){view.setInt16(offset,Math.round(Math.max(-1,Math.min(1,samples[ch][i]*gain))*32767),true);offset+=2;}
  return new Blob([wav],{type:"audio/wav"});
}
export async function normalizeStudioVoice(blob){
  const context=new AudioContext();
  try{return normalizedStudioWav(await context.decodeAudioData(await blob.arrayBuffer()));}finally{await context.close();}
}
