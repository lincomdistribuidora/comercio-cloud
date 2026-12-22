export async function getStudioVideoContainer(blob) {
  const bytes=new Uint8Array(await blob.slice(0,16).arrayBuffer());
  if(bytes.length>=4&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3)return "webm";
  if(bytes.length>=12&&String.fromCharCode(...bytes.slice(4,8))==="ftyp")return "mp4";
  return null;
}
export function studioDurationMatches(actual,expected){
  return Number.isFinite(actual)&&actual>=expected-Math.max(.7,expected*.03)&&actual<=expected+Math.max(1.5,expected*.05);
}
function waitVideo(video,event,check,signal,delay=12000){
  if(check())return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const finish=(error)=>{clearTimeout(timer);video.removeEventListener(event,ready);video.removeEventListener("error",fail);signal?.removeEventListener("abort",abort);error?reject(error):resolve();};
    const ready=()=>finish(),fail=()=>finish(new Error("O navegador não conseguiu decodificar o vídeo gravado.")),abort=()=>finish(new DOMException("Exportação cancelada.","AbortError"));
    const timer=setTimeout(fail,delay);
    video.addEventListener(event,ready,{once:true});video.addEventListener("error",fail,{once:true});signal?.addEventListener("abort",abort,{once:true});
    if(signal?.aborted)abort();
  });
}
export async function verifyStudioWebm(blob,expectedSeconds,signal){
  if(await getStudioVideoContainer(blob)!=="webm")throw new Error("A gravação não gerou um WebM válido.");
  const url=URL.createObjectURL(blob),video=document.createElement("video");
  try{
    video.muted=true;video.preload="auto";video.src=url;
    await waitVideo(video,"loadeddata",()=>video.readyState>=2,signal);
    if(!video.videoWidth||!video.videoHeight)throw new Error("O vídeo não contém imagens.");
    // MediaRecorder WebM may omit the duration metadata. Seeking to the end
    // lets the browser determine the actual last available timestamp.
    if(!Number.isFinite(video.duration)){
      video.currentTime=1e10;
      await waitVideo(video,"seeked",()=>!video.seeking,signal);
    }
    const duration=Number.isFinite(video.duration)?video.duration:video.currentTime;
    if(!studioDurationMatches(duration,expectedSeconds))throw new Error("Gravação incompleta: "+duration.toFixed(1)+"s de "+expectedSeconds.toFixed(1)+"s. Nenhum arquivo foi baixado.");
    video.currentTime=Math.max(0,duration-.3);
    await waitVideo(video,"seeked",()=>!video.seeking,signal);
    if(video.error)throw new Error("A gravação contém erros de reprodução.");
    return duration;
  }finally{video.pause();video.removeAttribute("src");video.load();URL.revokeObjectURL(url);}
}
export async function studioMp4Available(signal){
  const response=await fetch("/__orbita-studio-video/status",{method:"POST",headers:{"X-Orbita-Studio":"1"},signal,cache:"no-store"});
  if(!response.ok)return false;
  const data=await response.json();return data.available===true;
}
export async function finalizeStudioMp4(blob,{duration,hasAudio,signal}){
  if(await getStudioVideoContainer(blob)!=="webm")throw new Error("O vídeo intermediário não é WebM.");
  const response=await fetch("/__orbita-studio-video/mp4",{method:"POST",headers:{"Content-Type":"video/webm","X-Orbita-Studio":"1","X-Orbita-Duration":String(duration),"X-Orbita-Audio":hasAudio?"1":"0"},body:blob,signal,cache:"no-store"});
  if(!response.ok){let detail;try{detail=await response.json();}catch{/* no JSON */}throw new Error(detail?.error||"Falha ao finalizar MP4 no FFmpeg.");}
  const result=await response.blob();
  if(await getStudioVideoContainer(result)!=="mp4")throw new Error("FFmpeg não retornou um MP4 válido.");
  return result;
}
