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
export function startStudioMedia(resource) {
  if(resource?.type!=="video")return Promise.resolve();
  resource.element.currentTime=0;
  return resource.element.play();
}
export function pauseStudioMedia(resource, reset=false) {
  if(resource?.type==="video"){resource.element.pause();if(reset)resource.element.currentTime=0;}
}
export function displayRecordingFormat(Recorder=globalThis.MediaRecorder) {
  if(!Recorder?.isTypeSupported)return "";
  return ["video/webm;codecs=vp8","video/webm","video/mp4"].find(mime=>Recorder.isTypeSupported(mime))||"";
}
