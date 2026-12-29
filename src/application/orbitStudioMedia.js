import { MAX_DURATION, MAX_IMAGE_BYTES, MAX_MEDIA_BYTES } from "../domain/orbitStudio.js";

export function studioMediaType(file) {
  if (/^image\/(png|jpeg|webp)$/i.test(file?.type) || /\.(png|jpe?g|webp)$/i.test(file?.name||"")) return "image";
  if (/^video\/(mp4|webm|quicktime)$/i.test(file?.type) || /\.(mp4|webm|mov)$/i.test(file?.name||"")) return "video";
  throw new Error("Escolha uma captura PNG, JPEG, WebP ou um vídeo MP4/WebM compatível.");
}
function waitMedia(element, event, ready, timeout = 12000) {
  if (ready()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const clean=()=>{clearTimeout(timer);element.removeEventListener(event,success);element.removeEventListener("error",fail);};
    const success=()=>{clean();resolve();};
    const fail=()=>{clean();reject(new Error("Não foi possível decodificar a captura no navegador."));};
    const timer=setTimeout(fail,timeout);
    element.addEventListener(event,success,{once:true});element.addEventListener("error",fail,{once:true});
  });
}
export async function openStudioMedia(blob, type, knownSeconds = 0) {
  const limit = type==="image"?MAX_IMAGE_BYTES:MAX_MEDIA_BYTES;
  if (!(blob instanceof Blob) || !blob.size || blob.size>limit) throw new Error("Captura inválida ou acima do limite ("+(type==="image"?"15":"100")+" MB).");
  const url=URL.createObjectURL(blob);
  const element=type==="image"?new Image():document.createElement("video");
  const dispose=()=>{
    if(type==="video"){element.pause();element.removeAttribute("src");element.load();}
    else element.removeAttribute("src");
    URL.revokeObjectURL(url);
  };
  try {
    if(type==="image"){
      element.src=url;await waitMedia(element,"load",()=>element.complete&&element.naturalWidth>0);
      if(!element.naturalWidth||!element.naturalHeight)throw new Error("Imagem inválida.");
      return {element,type,seconds:0,dispose};
    }
    element.muted=true;element.playsInline=true;element.preload="auto";element.src=url;
    await waitMedia(element,"loadeddata",()=>element.readyState>=2);
    let seconds=element.duration;
    // MediaRecorder WebM streams sometimes omit duration metadata. Seek to the end
    // to obtain it when no measured recording duration is available.
    if(!Number.isFinite(seconds)||seconds<=0){
      if(Number.isFinite(knownSeconds)&&knownSeconds>0)seconds=knownSeconds;
      else {
        element.currentTime=1e10;
        await waitMedia(element,"seeked",()=>!element.seeking,8000);
        seconds=Number.isFinite(element.duration)?element.duration:element.currentTime;
        element.currentTime=0;await waitMedia(element,"seeked",()=>!element.seeking,8000);
      }
    }
    if(!Number.isFinite(seconds)||seconds<=0||seconds>MAX_DURATION+.5)throw new Error("A captura deve ter duração de até 180 segundos.");
    if(!element.videoWidth||!element.videoHeight)throw new Error("O arquivo não possui vídeo válido.");
    return {element,type,seconds:Math.min(seconds,MAX_DURATION),dispose};
  }catch(cause){dispose();throw cause;}
}
export function startStudioMedia(resource, offset = 0) {
  if(resource?.type!=="video")return Promise.resolve();
  const position=Math.min(Math.max(0,resource.seconds-.04),Math.max(0,offset));
  if(Math.abs(resource.element.currentTime-position)>.02)resource.element.currentTime=position;
  return resource.element.play();
}
export function pauseStudioMedia(resource, reset=false) {
  if(resource?.type==="video"){resource.element.pause();if(reset)resource.element.currentTime=0;}
}
export function displayRecordingFormat(Recorder=globalThis.MediaRecorder) {
  if(!Recorder?.isTypeSupported)return "";
  return ["video/webm;codecs=vp8,opus","video/webm","video/mp4"].find(mime=>Recorder.isTypeSupported(mime))||"";
}

// Mix microphone and shared audio into a single track for MediaRecorder.
export async function mixStudioCapture(display, microphone) {
  const tracks = [...display.getAudioTracks(), ...(microphone?.getAudioTracks() || [])];
  let context;
  try {
    let audio = tracks;
    if (tracks.length > 1) {
      context = new AudioContext();
      await context.resume();
      const output = context.createMediaStreamDestination();
      for (const track of tracks) context.createMediaStreamSource(new MediaStream([track])).connect(output);
      audio = output.stream.getAudioTracks();
    }
    const stream = new MediaStream([...display.getVideoTracks(), ...audio]);
    return {stream, dispose() {
      for (const track of new Set([...display.getTracks(), ...(microphone?.getTracks() || []), ...stream.getTracks()])) track.stop();
      if (context && context.state !== "closed") void context.close().catch(()=>{});
    }};
  } catch (error) {
    if (context && context.state !== "closed") void context.close().catch(()=>{});
    throw error;
  }
}
