import { sceneSeconds, MAX_DURATION } from "../domain/orbitStudio.js";
export const STUDIO_WIDTH = 1280;
export const STUDIO_HEIGHT = 720;
function rounded(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
}
function text(ctx, value, x, y, size, color = "#fff", weight = 500, align = "left") {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(value, x, y);
}
function wrap(ctx, value, maxWidth, maxLines, font) {
  ctx.font = font;
  const lines = []; let current = "";
  for (const word of String(value).split(/\s+/).filter(Boolean)) {
    const candidate = current ? current + " " + word : word;
    if (ctx.measureText(candidate).width > maxWidth && current) { lines.push(current); current = word; } else current = candidate;
  }
  if (current) lines.push(current);
  return lines.length > maxLines ? [...lines.slice(0,maxLines-1), lines[maxLines-1].slice(0,-1) + "…"] : lines;
}
function circle(ctx, x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); }
function robot(ctx, time, accent, talking) {
  const bob = Math.sin(time*2.5)*7;
  ctx.save(); ctx.translate(300, 330 + bob);
  ctx.strokeStyle = "#abd8e7"; ctx.lineWidth = 16; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-70,55); ctx.lineTo(-119,91); ctx.moveTo(70,55); ctx.lineTo(122,22+Math.sin(time*3)*13); ctx.stroke();
  circle(ctx,-119,91,15,accent); circle(ctx,122,22+Math.sin(time*3)*13,15,accent);
  rounded(ctx,-72,34,144,127,42,"#dcf5ff"); rounded(ctx,-62,43,124,110,35,"#f5fcff");
  circle(ctx,0,98,33,"#102c43"); ctx.strokeStyle=accent;ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,98,23,0,Math.PI*2);ctx.stroke();circle(ctx,0,98,9,accent);
  rounded(ctx,-112,-133,224,177,46,"#d9f2fb"); rounded(ctx,-100,-116,200,146,39,"#10344c");
  ctx.strokeStyle="#a4ccdf";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(0,-135);ctx.lineTo(0,-160);ctx.stroke();circle(ctx,0,-167,12,accent);
  const blink = time%4.2<.13;
  for (const x of [-42,42]) rounded(ctx,x-10,-77,20,blink?5:34,8,accent);
  rounded(ctx,-23,-27,46,talking?8+Math.abs(Math.sin(time*19))*15:7,5,accent);
  rounded(ctx,-36,177,72,13,7,accent);
  ctx.restore();
}
export function drawStudioFrame(canvas, project, scene, elapsed = 0, talking = false, progress = 0) {
  const ctx = canvas.getContext("2d");
  canvas.width === STUDIO_WIDTH || (canvas.width = STUDIO_WIDTH);
  canvas.height === STUDIO_HEIGHT || (canvas.height = STUDIO_HEIGHT);
  const accent=project.accent;
  ctx.fillStyle="#07182c"; ctx.fillRect(0,0,1280,720);
  ctx.strokeStyle="#17354c";ctx.lineWidth=2;
  for(const radius of [240,320,400]) {ctx.beginPath();ctx.arc(190,340,radius,0,Math.PI*2);ctx.stroke();}
  circle(ctx,48,46,22,"#173b55");circle(ctx,48,46,10,accent);
  text(ctx,"ÓRBITA",83,46,26,"#f5fbff",800);
  text(ctx,project.company,1230,46,20,"#9fbbcf",600,"right");
  const titleLines=wrap(ctx,scene.title||"Cena",1160,2,"700 38px system-ui");
  titleLines.forEach((line,index)=>text(ctx,line,48,101+index*42,38,"#f7fbff",700));
  robot(ctx,elapsed,accent,talking);
  text(ctx,"ÓRBIT • ASSISTENTE",300,550,20,accent,700,"center");
  rounded(ctx,528,196,700,370,26,"#f4f9fc");
  rounded(ctx,528,196,700,56,20,"#143550");
  text(ctx,"CENA ILUSTRATIVA",1203,224,16,"#c4e7f5",700,"right");
  const items=scene.visual.split("\n").filter(Boolean).slice(0,4);
  items.forEach((item,i)=>{
    if(elapsed < i*.45+.15 && elapsed>0) return;
    const y=272+i*67;
    rounded(ctx,550,y,655,59,12,"#e3eff6"); circle(ctx,578,y+29,9,accent);
    wrap(ctx,item,590,2,"600 23px system-ui").forEach((line,j,all)=>text(ctx,line,602,y+29+(j-(all.length-1)/2)*25,23,"#18354c",600));
  });
  if(!items.length) text(ctx,"Órbit",878,385,45,"#18354c",700,"center");
  if(project.captions && scene.narration) {
    rounded(ctx,38,588,1204,100,15,"#142e45");
    // Follow the spoken script in readable windows; actual timing is approximate.
    const lines=wrap(ctx,scene.narration,1130,500,"500 25px system-ui");
    const page=Math.min(Math.max(0,Math.ceil(lines.length/3)-1),Math.floor(elapsed/Math.max(1,sceneSeconds(scene))*Math.ceil(lines.length/3)));
    lines.slice(page*3,page*3+3).forEach((line,i)=>text(ctx,line,64,612+i*27,25,"#f6fbff"));
  }
  rounded(ctx,38,700,1204,6,3,"#20394f"); if(progress>0) rounded(ctx,38,700,1204*Math.min(1,progress),6,3,accent);
}
export function supportedStudioFormat(Recorder = globalThis.MediaRecorder) {
  if (!Recorder?.isTypeSupported) return null;
  for (const mime of ["video/mp4;codecs=avc1.42001E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]) {
    if (Recorder.isTypeSupported(mime)) return { mime, extension: mime.startsWith("video/mp4")?"mp4":"webm" };
  }
  return null;
}
export async function decodeStudioAudio(blob, audioContext) {
  const buffer = await audioContext.decodeAudioData(await blob.arrayBuffer());
  if (!Number.isFinite(buffer.duration) || buffer.duration <= 0 || buffer.duration > MAX_DURATION-.4) throw new Error("A narração deve ter duração de até 179 segundos.");
  return buffer;
}
export function downloadStudioFile(blob, filename) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function exportStudioVideo(project, { signal, onProgress=()=>{} }={}) {
  const format=supportedStudioFormat();
  if(!format || !HTMLCanvasElement.prototype.captureStream || !globalThis.AudioContext) throw new Error("Este navegador não suporta a exportação. Teste no Chrome ou Edge atualizado.");
  if(project.scenes.some(scene=>scene.narration.trim()&&!scene.audio)) throw new Error("Vincule áudio a todas as cenas narradas antes de exportar.");
  const canvas=document.createElement("canvas");canvas.width=STUDIO_WIDTH;canvas.height=STUDIO_HEIGHT;
  const context=new AudioContext(), destination=context.createMediaStreamDestination();
  const gain=context.createGain();gain.gain.value=project.voice.volume;gain.connect(destination);
  const sources=[];let stream,recorder,raf,visibilityHandler;
  const check=()=>{if(signal?.aborted) throw new DOMException("Exportação cancelada.","AbortError");};
  try {
    await context.resume();check();
    const decoded=await Promise.all(project.scenes.map(scene=>scene.audio?decodeStudioAudio(scene.audio,context):null));check();
    const lengths=project.scenes.map((scene,i)=>Math.max(sceneSeconds(scene),decoded[i]?decoded[i].duration+.4:0));
    const total=lengths.reduce((a,b)=>a+b,0);
    drawStudioFrame(canvas,project,project.scenes[0]);stream=canvas.captureStream(24);
    for(const track of destination.stream.getAudioTracks())stream.addTrack(track);
    recorder=new MediaRecorder(stream,{mimeType:format.mime,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});
    const chunks=[];
    const complete=new Promise((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=event=>reject(event.error||new Error("Falha ao codificar o vídeo."));
      recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||format.mime}));
    });
    // Attach a rejection handler immediately even if the animation is still running.
    complete.catch(()=>{});
    recorder.start(1000);
    const start=context.currentTime+.15;let offset=0;
    decoded.forEach((buffer,i)=>{if(buffer){const source=context.createBufferSource();source.buffer=buffer;source.connect(gain);source.start(start+offset);sources.push(source);}offset+=lengths[i];});
    await new Promise((resolve,reject)=>{
      let ended=false;
      const finish=(error)=>{if(ended)return;ended=true;signal?.removeEventListener("abort",abort);cancelAnimationFrame(raf);error?reject(error):resolve();};
      const abort=()=>finish(new DOMException("Exportação cancelada.","AbortError"));
      visibilityHandler=()=>{if(document.hidden)finish(new Error("Mantenha o estúdio em primeiro plano durante a exportação."));};
      document.addEventListener("visibilitychange",visibilityHandler);
      signal?.addEventListener("abort",abort,{once:true});
      const paint=()=>{
        if(signal?.aborted){abort();return;}
        if(recorder.state==="inactive"){finish(new Error("Gravação interrompida pelo navegador."));return;}
        const time=Math.max(0,context.currentTime-start);let cursor=0,index=0;
        while(index<lengths.length-1 && time>=cursor+lengths[index]){cursor+=lengths[index];index++;}
        drawStudioFrame(canvas,project,project.scenes[index],time-cursor,!!decoded[index]&&time-cursor<decoded[index].duration,time/total);
        onProgress(Math.min(1,time/total));
        if(time>=total)finish();else raf=requestAnimationFrame(paint);
      };
      paint();
    });
    recorder.stop();const blob=await complete;check();
    if(!blob.size)throw new Error("O vídeo gerado ficou vazio.");
    return {blob,extension:blob.type.startsWith("video/mp4")?"mp4":format.extension};
  } finally {
    if(visibilityHandler)document.removeEventListener("visibilitychange",visibilityHandler);
    cancelAnimationFrame(raf);if(recorder?.state==="recording")recorder.stop();
    for(const source of sources){try{source.stop();}catch{/* ended */}}
    for(const track of stream?.getTracks()||[])track.stop();
    for(const track of destination.stream.getTracks())track.stop();
    await context.close();
  }
}
