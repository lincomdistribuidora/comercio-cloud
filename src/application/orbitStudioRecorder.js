import { waitStudioOperation } from "./orbitStudioAsync.js";

export const STUDIO_FRAME_RATE=24;
export const STUDIO_CHUNK_MS=250;
export const STUDIO_ENCODER_TAIL_MS=160;

// A MediaRecorder in "recording" state is not necessarily producing encoded
// frames yet (especially on slower/headless systems). Keep the opening frame
// available and only start the film clock when the recorder has emitted data.
// The chunks all belong to ONE recording/container, in their original order.
export async function startStudioRecorder(recorder,paintOpeningFrame,{
  signal, timeout=12000, requestFrame=callback=>requestAnimationFrame(callback),
  cancelFrame=id=>cancelAnimationFrame(id),
}={}){
  let frame, resolveReady, rejectReady, finished=false, nextPaint;
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const onData=event=>{if(event.data?.size>0)resolveReady();};
  const onError=event=>rejectReady(event.error||new Error("Falha ao iniciar o codificador de vídeo."));
  const onStop=()=>rejectReady(new Error("O gravador foi interrompido antes do início do filme."));
  const tick=now=>{
    if(finished||signal?.aborted)return;
    try {
      if(nextPaint===undefined||now>=nextPaint-.5){paintOpeningFrame();nextPaint=Math.max(now,(nextPaint??now)+1000/STUDIO_FRAME_RATE);}
      frame=requestFrame(tick);
    }catch(cause){rejectReady(cause);}
  };
  recorder.addEventListener("dataavailable",onData);
  recorder.addEventListener("error",onError);
  recorder.addEventListener("stop",onStop);
  try {
    if(signal?.aborted)throw new DOMException("Exportação cancelada.","AbortError");
    recorder.start(STUDIO_CHUNK_MS);
    // Install the bounded wait before painting. In particular do not schedule
    // narration or consume any scene duration while Chromium initializes.
    const waiting=waitStudioOperation(ready,{signal,timeout,message:"O navegador não iniciou a codificação do vídeo. Mantenha a aba visível e tente novamente."});
    try{paintOpeningFrame();frame=requestFrame(tick);}catch(cause){rejectReady(cause);}
    await waiting;
  }finally{
    finished=true;
    if(frame!==undefined)cancelFrame(frame);
    recorder.removeEventListener("dataavailable",onData);
    recorder.removeEventListener("error",onError);
    recorder.removeEventListener("stop",onStop);
  }
}

// Keep the destination producing silent PCM while the muxer starts. Actual
// narration is scheduled only after the first encoded chunk is available.
export function startStudioAudioWarmup(context,destination){
  const source=context.createConstantSource();
  source.offset.value=0;
  source.connect(destination);
  try{source.start();}catch(error){source.disconnect();throw error;}
  return source;
}
