import { videoSourceAt } from "../domain/studioTimeline.js";

// Advance the video normally inside a retained segment; seek when crossing a
// cut (or the playhead moves), and freeze the last frame during narration tails.
export function syncStudioVideo(resource, parts, seconds, playing, state, onError = () => {}) {
  if(resource?.type!=="video")return;
  const video=resource.element;
  const point=videoSourceAt(parts,seconds);
  const last=parts.at(-1);
  if(!point||!last){video.pause();return;}
  const ended=seconds>=last.offset+last.duration;
  const part=parts[point.index],target=Math.max(part.start,Math.min(part.end-.001,point.seconds,resource.seconds-.001));
  const changed=state.index!==point.index;
  state.index=point.index;
  if(changed||Math.abs(video.currentTime-target)>(playing ? .16 : .025)){
    video.currentTime=target;
  }
  const shouldPlay=playing&&!ended;
  if(!shouldPlay){video.pause();if(state.playing)state.playToken=(state.playToken||0)+1;state.playing=false;}
  else if(!state.playing||video.paused&&!video.seeking){
    state.playing=true;
    const token=state.playToken=(state.playToken||0)+1;
    video.play().catch(error=>{if(state.playing&&state.playToken===token&&error.name!=="AbortError")onError(error);});
  }
}
