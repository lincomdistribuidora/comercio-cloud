import { sceneSeconds, studioVoiceFor, STUDIO_LAYOUTS, MAX_DURATION } from "../domain/orbitStudio.js";
import { sceneVideoWindow, sceneVideoSegments, sceneAudioWindow, validateCueVoice } from "../domain/studioTimeline.js";
import { resolveStudioNarration } from "./orbitStudioVoice.js";

async function localMediaRequest(path, blob, signal) {
  const response = await fetch("/__orbita-studio-media/" + path, {
    method: "POST", headers: {"Content-Type":"application/octet-stream","X-Orbita-Studio":"1"}, body: blob, signal, cache:"no-store"
  });
  if (!response.ok) {
    const details = await response.json().catch(()=>null);
    throw new Error(details?.error || "Ferramenta indisponível. Abra o estúdio no ambiente local (modo emulator ou local).");
  }
  return response;
}
export async function transcribeStudioMedia(blob, signal) {
  const response=await localMediaRequest("transcribe",blob,signal);
  if(!response.headers.get("content-type")?.includes("application/json"))throw new Error("Transcrição disponível apenas no Vite local. Confira a preparação do Whisper.");
  return response.json();
}
async function originalBuffer(scene, context, signal) {
  try {
    // Some Chromium versions can decode audio embedded in a video container.
    const buffer = await context.decodeAudioData(await scene.media.arrayBuffer());
    if (buffer.duration > 0) return buffer;
  } catch { /* FFmpeg handles containers unsupported by Web Audio. */ }
  const response = await localMediaRequest("audio",scene.media,signal);
  return context.decodeAudioData(await response.arrayBuffer());
}
export async function prepareStudioTracks(scene, project, context, generateAudio, signal) {
  const check=()=>{if(signal?.aborted)throw new DOMException("Cancelado.","AbortError");};
  const t=scene.timeline;
  const tracks=[];
  const decode=async blob=>{
    check();const buffer=await context.decodeAudioData(await blob.arrayBuffer());check();
    if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>MAX_DURATION)throw new Error("Áudio inválido ou acima de 180 segundos.");
    return buffer;
  };
  const volume=studioVoiceFor(project,scene).volume*(t?.narrationVolume??1);
  if(t?.originalAudio&&scene.media&&scene.mediaType==="video"&&STUDIO_LAYOUTS[scene.layout]?.requiresMedia){
    check();
    const buffer=await originalBuffer(scene,context,signal);check();
    for(const part of sceneVideoSegments(scene)){
      const duration=Math.min(part.duration,Math.max(0,buffer.duration-part.start));
      if(duration>0)tracks.push({buffer,offset:part.offset,sourceStart:part.start,duration,rate:1,volume:t.originalVolume,spoken:false});
    }
    if(!tracks.length)throw new Error("O corte escolhido não possui áudio original. Desative essa faixa ou ajuste o corte.");
  }
  if(!t||t.mode==="scene"){
    const blob=await resolveStudioNarration(scene,generateAudio,signal);
    if(blob){
      const buffer=await decode(blob);
      const window=sceneAudioWindow(scene,buffer.duration);
      const offset=t?.audioOffset||0,duration=Math.min(window.duration,MAX_DURATION-offset);
      if(duration<=0)throw new Error("O corte da narração está fora do áudio.");
      tracks.push({buffer,offset,sourceStart:window.start,duration,rate:1,volume,spoken:true});
    }
  }else if(t.mode==="cues"){
    for(const cue of validateCueVoice(t.cues)){
      check();
      const blob=await generateAudio?.({...scene,audio:null,narration:cue.text},signal);
      if(!blob)throw new Error("Selecione uma voz local para narrar as legendas.");
      const buffer=await decode(blob), window=cue.end-cue.start;
      const rate=Math.max(1,buffer.duration/window);
      if(rate>1.6)throw new Error("A fala em "+cue.start.toFixed(1)+"s não cabe na legenda. Aumente o intervalo ou encurte o texto.");
      tracks.push({buffer,offset:cue.start,sourceStart:0,duration:buffer.duration/rate,rate,volume,spoken:true});
    }
  }
  return tracks;
}
export function trackSceneLength(scene, tracks, mediaSeconds=0) {
  return Math.min(MAX_DURATION,Math.max(sceneSeconds(scene),scene.timeline?sceneVideoWindow(scene,mediaSeconds).duration:mediaSeconds,
    ...tracks.map(track=>track.offset+track.duration+(!scene.timeline && track.spoken ? .4 : 0))));
}
export function tracksFromPosition(tracks, position=0) {
  return tracks.flatMap(track=>{
    const skipped=Math.max(0,position-track.offset),duration=track.duration-skipped;
    if(duration<=.000001)return [];
    return [{...track,offset:Math.max(0,track.offset-position),sourceStart:track.sourceStart+skipped*track.rate,duration}];
  });
}
export function scheduleStudioTracks(context, destination, tracks, when, position=0) {
  return tracksFromPosition(tracks,position).map(track=>{
    const source=context.createBufferSource();source.buffer=track.buffer;source.playbackRate.value=track.rate;
    const gain=context.createGain();gain.gain.value=track.volume;source.connect(gain);gain.connect(destination);
    source.start(when+track.offset,track.sourceStart,track.duration*track.rate);
    return source;
  });
}
export function talkingAt(tracks, elapsed) {
  return tracks.some(track=>track.spoken&&track.volume>0&&elapsed>=track.offset&&elapsed<track.offset+track.duration);
}
