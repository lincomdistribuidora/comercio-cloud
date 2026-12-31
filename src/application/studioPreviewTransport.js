import { scheduleStudioTracks } from "./studioTimelineAudio.js";

// All tracks use the same edited-scene clock. Moving the playhead stops
// previously scheduled sources and schedules only what remains after it.
export function createStudioPreviewTransport({context,tracks,duration,onFrame,onEnd,requestFrame=callback=>requestAnimationFrame(callback),cancelFrame=id=>cancelAnimationFrame(id)}) {
  let position=0,start=0,playing=false,disposed=false,frame=null,sources=[];
  const clamp=value=>Math.max(0,Math.min(duration,Number.isFinite(value)?value:0));
  const current=()=>playing?clamp(context.currentTime-start+position):position;
  function cancel(){
    if(frame!==null)cancelFrame(frame);frame=null;
    for(const source of sources){try{source.stop();}catch{/* already ended */}}
    sources=[];
  }
  function tick(){
    if(disposed||!playing)return;
    const at=current();
    if(at>=duration){position=duration;playing=false;cancel();onFrame(position,false);onEnd?.();return;}
    onFrame(at,true);
    if(playing&&!disposed)frame=requestFrame(tick);
  }
  function play(){
    if(disposed||playing)return;
    if(position>=duration)position=0;
    start=context.currentTime;playing=true;
    sources=scheduleStudioTracks(context,context.destination,tracks,start,position);
    tick();
  }
  function pause(){
    position=current();playing=false;cancel();onFrame(position,false);
  }
  function seek(value){
    if(disposed)return;
    const resume=playing;playing=false;cancel();position=clamp(value);
    if(resume&&position<duration)play();else{onFrame(position,false);if(resume)onEnd?.();}
  }
  function dispose(){disposed=true;playing=false;cancel();}
  return {play,pause,seek,dispose,current,isPlaying:()=>playing,duration};
}
