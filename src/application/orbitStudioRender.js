import { startStudioRecorder, startStudioAudioWarmup, STUDIO_FRAME_RATE, STUDIO_ENCODER_TAIL_MS } from "./orbitStudioRecorder.js";
import { drawStudioDemo } from "./studioDemoRender.js";
import { sceneSeconds, MAX_DURATION, STUDIO_LAYOUTS, AVATAR_SKINS, containStudioMedia } from "../domain/orbitStudio.js";
import { openStudioMedia, pauseStudioMedia } from "./orbitStudioMedia.js";
import { waitStudioOperation } from "./orbitStudioAsync.js";
import { prepareStudioTracks, trackSceneLength, scheduleStudioTracks, talkingAt } from "./studioTimelineAudio.js";
import { timelineCueAt, sceneVideoSegments } from "../domain/studioTimeline.js";
import { syncStudioVideo } from "./studioVideoPlayback.js";
import { verifyStudioWebm, finalizeStudioMp4 } from "./orbitStudioVideoFile.js";
export const STUDIO_WIDTH = 1280;
export const STUDIO_HEIGHT = 720;
function rounded(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
}
function text(ctx, value, x, y, size, color = "#fff", weight = 500, align = "left") {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(value, x, y, align==="center"?x>0?Math.min(1160,2*Math.min(x,1280-x)):1160:align==="right"?Math.min(x-10,1160):Math.min(1280-x-10,1160));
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
function robot(ctx, time, accent, talking, x=300, y=330, scale=1) {
  const bob = Math.sin(time*2.5)*7;
  ctx.save(); ctx.translate(x, y + bob*scale); ctx.scale(scale,scale);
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
function owner(ctx, project, time, talking, x, y, scale=1) {
  const skin=AVATAR_SKINS[project.ownerSkin]||AVATAR_SKINS.medium;
  ctx.save();ctx.translate(x,y+Math.sin(time*2)*3*scale);ctx.scale(scale,scale);
  // Cartoon host with a distinct silhouette, waving arm, and animated mouth.
  rounded(ctx,-54,65,49,105,18,"#132d45");rounded(ctx,5,65,49,105,18,"#132d45");
  rounded(ctx,-65,154,60,24,10,"#061421");rounded(ctx,5,154,60,24,10,"#061421");
  ctx.lineCap="round";ctx.lineWidth=27;ctx.strokeStyle=skin;
  ctx.beginPath();ctx.moveTo(-70,-8);ctx.lineTo(-94,63);ctx.moveTo(70,-8);ctx.lineTo(100,20+Math.sin(time*3)*16);ctx.stroke();
  rounded(ctx,-77,-32,154,125,29,project.ownerShirt||"#2874c7");
  rounded(ctx,-28,-55,56,43,12,skin);
  circle(ctx,-67,-100,15,skin);circle(ctx,67,-100,15,skin);
  rounded(ctx,-66,-178,132,137,47,skin);
  ctx.fillStyle="#233343";ctx.beginPath();ctx.ellipse(0,-158,69,37,0,Math.PI,Math.PI*2);ctx.fill();
  rounded(ctx,-67,-164,20,50,10,"#233343");rounded(ctx,47,-164,20,50,10,"#233343");
  const blink=time%5.1<.13;
  for(const xx of [-24,24]) rounded(ctx,xx-5,-123,10,blink?3:13,4,"#162a39");
  rounded(ctx,-17,-79,34,talking?7+Math.abs(Math.sin(time*19))*13:5,6,"#763e36");
  rounded(ctx,-40,-6,80,31,7,"#e6f4ff");text(ctx,"DONO",0,9,15,"#18354c",800,"center");
  ctx.restore();
}
function compactName(ctx,name,x,y,color,maxWidth=230) {
  const lines=wrap(ctx,name,maxWidth,1,"700 20px system-ui");text(ctx,lines[0]||"",x,y,20,color,700,"center");
}
function drawCapture(ctx, media, x,y,w,h) {
  rounded(ctx,x,y,w,h,14,"#071420");
  const el=media?.element;
  const dimensions=el && containStudioMedia(media.type==="video"?el.videoWidth:el.naturalWidth,media.type==="video"?el.videoHeight:el.naturalHeight,x+5,y+5,w-10,h-10);
  if(dimensions && (media.type!=="video"||el.readyState>=2)){
    ctx.drawImage(el,dimensions.x,dimensions.y,dimensions.width,dimensions.height);
    return;
  }
  text(ctx,"Adicione uma captura do sistema",x+w/2,y+h/2-15,25,"#c7dfeb",700,"center");
  text(ctx,"Grave a aba do Órbita ou importe um arquivo",x+w/2,y+h/2+22,16,"#9fbbcf",500,"center");
}
export function drawStudioFrame(canvas, project, scene, elapsed = 0, talking = false, progress = 0, media = null) {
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
  const ownerTalking=talking&&scene.speaker==="owner", orbitTalking=talking&&!ownerTalking;
  const layout=scene.layout||"board";
  if(layout==="solo") {
    rounded(ctx,48,174,1184,385,24,"#102b43");
    ctx.fillStyle="#184260";ctx.fillRect(48,470,1184,89);
    const isOwner=scene.speaker==="owner", x=scene.visual.trim()?310:640;
    if(isOwner)owner(ctx,project,elapsed,ownerTalking,x,350,.9);
    else robot(ctx,elapsed,accent,orbitTalking,x,350,.9);
    compactName(ctx,isOwner?(project.ownerName||"Proprietário"):"ÓRBIT",x,536,isOwner?"#f7fbff":accent,240);
    const lines=scene.visual.split("\n").filter(Boolean).slice(0,4);
    if(lines.length){
      rounded(ctx,570,210,615,310,22,"#143550");
      lines.forEach((item,i)=>wrap(ctx,item,550,2,"600 25px system-ui").forEach((line,j)=>text(ctx,line,600,258+i*63+j*26,25,"#d4e8f3",600)));
    }
  } else if(layout==="dialogue") {
    rounded(ctx,48,174,1184,385,24,"#102b43");
    ctx.fillStyle="#184260";ctx.fillRect(48,470,1184,89);
    // Speech alternates by scene; highlighted name identifies the active character.
    robot(ctx,elapsed,accent,orbitTalking,306,350,.88);
    owner(ctx,project,elapsed,ownerTalking,966,350,.88);
    if(scene.speaker!=="owner") rounded(ctx,190,520,232,32,15,"#214b62");
    else rounded(ctx,850,520,232,32,15,"#214b62");
    compactName(ctx,"ÓRBIT",306,536,accent);
    compactName(ctx,project.ownerName||"Proprietário",966,536,"#f7fbff");
    const items=scene.visual.split("\n").filter(Boolean).slice(0,4);
    rounded(ctx,468,205,344,274,20,"#143550");
    text(ctx,project.company,640,244,26,"#f5fbff",700,"center");
    items.forEach((item,i)=>wrap(ctx,item,294,2,"600 19px system-ui").forEach((line,j)=>text(ctx,line,640,286+i*43+j*19,19,"#bbddea",600,"center")));
  } else if(layout==="coaching" || layout==="screen" || STUDIO_LAYOUTS[layout]?.generated) {
    const generated=STUDIO_LAYOUTS[layout]?.generated, wide=layout==="screen" || layout==="generatedScreen", w=wide?1280:925, h=wide?(project.captions?552:665):409, x=wide?0:266, y=wide?33:179;
    // Full-screen demonstrations retain a slim title bar and the bottom caption strip.
    if(wide){ctx.fillStyle="#07182c";ctx.fillRect(0,0,1280,720);}
    rounded(ctx,x,y-29,w,30,10,"#143550");
    text(ctx,generated?"DEMONSTRAÇÃO GERADA":media?"CAPTURA VINCULADA":"CAPTURA NÃO VINCULADA",x+13,y-15,15,"#c4e7f5",700);
    if(wide)text(ctx,(scene.title||"Demonstração").slice(0,60),x+w-12,y-15,16,"#c4e7f5",600,"right");
    if(generated)drawStudioDemo(ctx,project,scene.demo,elapsed,x,y,w,h);
    else drawCapture(ctx,media,x,y,w,h);
    if(!wide){
      robot(ctx,elapsed,accent,orbitTalking,149,294,.53);
      compactName(ctx,"ÓRBIT",149,400,accent,192);
      owner(ctx,project,elapsed,ownerTalking,149,476,.37);
      compactName(ctx,project.ownerName||"Proprietário",149,554,"#f7fbff",192);
    }
  } else {
  robot(ctx,elapsed,accent,orbitTalking&&scene.speaker!=="owner");
  if(scene.speaker==="owner"){ctx.fillStyle="#07182c";ctx.fillRect(90,150,420,415);owner(ctx,project,elapsed,ownerTalking,300,345,1);}
  text(ctx,scene.speaker==="owner"?(project.ownerName||"Proprietário"):"ÓRBIT • ASSISTENTE",300,550,20,accent,700,"center");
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
  }
  const timed = !!scene.timeline?.cues.length;
  const caption = timed ? timelineCueAt(scene,elapsed) : (["none","cues"].includes(scene.timeline?.mode) ? "" : scene.narration);
  if(project.captions && caption) {
    rounded(ctx,38,588,1204,100,15,"#142e45");
    // Follow the spoken script in readable windows; actual timing is approximate.
    const lines=wrap(ctx,(scene.speaker==="owner"?(project.ownerName||"Proprietário"):"Órbit")+": "+caption,1130,500,"500 25px system-ui");
    if(timed){
      let size=25, timedLines=lines;
      while(timedLines.length>3&&size>15){size-=2;timedLines=wrap(ctx,caption,1130,500,`500 ${size}px system-ui`);}
      const visible=timedLines.length>4?[...timedLines.slice(0,3),timedLines[3]+"…"]:timedLines;
      visible.forEach((line,i)=>text(ctx,line,64,607+i*(size+3),size,"#f6fbff"));
    }else{
      const page=Math.min(Math.max(0,Math.ceil(lines.length/3)-1),Math.floor(elapsed/Math.max(1,sceneSeconds(scene))*Math.ceil(lines.length/3)));
      lines.slice(page*3,page*3+3).forEach((line,i)=>text(ctx,line,64,612+i*27,25,"#f6fbff"));
    }
  }
  rounded(ctx,38,700,1204,6,3,"#20394f"); if(progress>0) rounded(ctx,38,700,1204*Math.min(1,progress),6,3,accent);
}
export function supportedStudioFormat(Recorder = globalThis.MediaRecorder) {
  if (!Recorder?.isTypeSupported) return null;
  // Never use the broken native MP4/H.264 path: record WebM then finalize
  // through FFmpeg where available.
  for (const mime of ["video/webm;codecs=vp8,opus","video/webm;codecs=vp9,opus","video/webm"]) {
    if (Recorder.isTypeSupported(mime)) return { mime, extension: "webm" };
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
export async function exportStudioVideo(project, { signal, onProgress=()=>{}, generateAudio, outputFormat="webm", onPhase=()=>{}, onAudioPrepared=()=>{}, audioContext, audioReady }={}) {
  const format=supportedStudioFormat();
  if(!format || !HTMLCanvasElement.prototype.captureStream || !globalThis.AudioContext) throw new Error("Este navegador não suporta a exportação. Teste no Chrome ou Edge atualizado.");
  if(!project.scenes.length)throw new Error("Selecione pelo menos uma cena.");
  const canvas=document.createElement("canvas");canvas.width=STUDIO_WIDTH;canvas.height=STUDIO_HEIGHT;
  const context=audioContext||new AudioContext(), destination=context.createMediaStreamDestination();
  const sources=[], resources=[];let stream,recorder,raf,visibilityHandler;
  const check=()=>{if(signal?.aborted) throw new DOMException("Exportação cancelada.","AbortError");};
  try {
    onPhase("Preparando o áudio do filme…");
    await waitStudioOperation(audioReady||context.resume(),{signal,timeout:12000,message:"O navegador ainda não liberou o áudio. Volte à aba do estúdio e clique novamente em exportar."});check();
    const decoded=[];
    for(const scene of project.scenes){
      check();
      decoded.push(await prepareStudioTracks(scene,project,context,generateAudio,signal));
    }
    onAudioPrepared();
    onPhase("Preparando imagens e capturas…");
    check();
    for(const scene of project.scenes){
      resources.push(STUDIO_LAYOUTS[scene.layout]?.requiresMedia && scene.media?await openStudioMedia(scene.media,scene.mediaType,scene.mediaSeconds):null);check();
    }
    const lengths=project.scenes.map((scene,i)=>trackSceneLength(scene,decoded[i],resources[i]?.seconds||0));
    const total=lengths.reduce((a,b)=>a+b,0);
    const videoParts=project.scenes.map((item,i)=>sceneVideoSegments(item,resources[i]?.seconds||0));
    const videoStates=project.scenes.map(()=>({index:-1,playing:false}));
    for(let i=0;i<resources.length;i++){
      const resource=resources[i];
      if(resource?.type!=="video")continue;
      if(!videoParts[i].length)throw new Error("A cena "+(i+1)+" não possui trecho de vídeo mantido.");
      syncStudioVideo(resource,videoParts[i],0,false,videoStates[i]);
      if(resource.element.seeking)await waitStudioOperation(new Promise(resolve=>resource.element.addEventListener("seeked",resolve,{once:true})),{signal,timeout:12000,message:"Não foi possível localizar o quadro inicial da captura."});
    }
    drawStudioFrame(canvas,project,project.scenes[0],0,false,0,resources[0]);stream=canvas.captureStream(STUDIO_FRAME_RATE);
    const videoTrack=stream.getVideoTracks()[0];
    const captureFrame=()=>videoTrack?.requestFrame?.();
    const paintOpeningFrame=()=>{
      if(document.hidden)throw new Error("Mantenha o estúdio em primeiro plano durante a exportação.");
      drawStudioFrame(canvas,project,project.scenes[0],0,false,0,resources[0]);
      captureFrame();
    };
    if(decoded.some(tracks=>tracks.length>0)){
      for(const track of destination.stream.getAudioTracks())stream.addTrack(track);
      sources.push(startStudioAudioWarmup(context,destination));
    }
    recorder=new MediaRecorder(stream,{mimeType:format.mime,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});
    const chunks=[];
    const complete=new Promise((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=event=>reject(event.error||new Error("Falha ao codificar o vídeo."));
      recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||format.mime}));
    });
    // Attach a rejection handler immediately even if the animation is still running.
    complete.catch(()=>{});
    // Await the encoder, not only the call to recorder.start(). A cold encoder
    // can otherwise omit the opening second of short generated clips.
    onPhase("Inicializando o codificador de vídeo…");
    await startStudioRecorder(recorder,paintOpeningFrame,{signal});check();
    onPhase("Renderizando vídeo…");
    const leadMs=150,start=context.currentTime+leadMs/1000,wallStart=performance.now()+leadMs;let offset=0;
    decoded.forEach((tracks,i)=>{sources.push(...scheduleStudioTracks(context,destination,tracks,start+offset));offset+=lengths[i];});
    await new Promise((resolve,reject)=>{
      let ended=false, activeIndex=-1,nextPaint,lastProgress=-Infinity;
      const finish=(error)=>{if(ended)return;ended=true;signal?.removeEventListener("abort",abort);cancelAnimationFrame(raf);error?reject(error):resolve();};
      const abort=()=>finish(new DOMException("Exportação cancelada.","AbortError"));
      visibilityHandler=()=>{if(document.hidden)finish(new Error("Mantenha o estúdio em primeiro plano durante a exportação."));};
      document.addEventListener("visibilitychange",visibilityHandler);
      signal?.addEventListener("abort",abort,{once:true});
      const paint=()=>{
        try{
        if(signal?.aborted){abort();return;}
        if(recorder.state==="inactive"){finish(new Error("Gravação interrompida pelo navegador."));return;}
        if(document.hidden){finish(new Error("Mantenha o estúdio em primeiro plano durante a exportação."));return;}
        const now=performance.now(),rawTime=(now-wallStart)/1000;
        if(nextPaint!==undefined&&now<nextPaint-.5){raf=requestAnimationFrame(paint);return;}
        nextPaint=Math.max(now,(nextPaint??now)+1000/STUDIO_FRAME_RATE);
        if(rawTime<0){paintOpeningFrame();raf=requestAnimationFrame(paint);return;}
        // Freeze the final frame briefly so the encoder can receive it before
        // stop(), without running the narration or video clip past its end.
        const time=Math.min(total,rawTime);
        if(rawTime<total&&decoded.some(tracks=>tracks.length>0)&&Math.abs(Math.max(0,context.currentTime-start)-time)>1.0){finish(new Error("A sincronização de áudio foi interrompida. Mantenha a aba ativa e tente novamente."));return;}let cursor=0,index=0;
        while(index<lengths.length-1 && time>=cursor+lengths[index]){cursor+=lengths[index];index++;}
        if(activeIndex!==index){
          if(activeIndex>=0){videoStates[activeIndex].playing=false;videoStates[activeIndex].playToken=(videoStates[activeIndex].playToken||0)+1;pauseStudioMedia(resources[activeIndex]);}
          activeIndex=index;
        }
        const item=project.scenes[index], local=Math.min(lengths[index]-.001,time-cursor);
        syncStudioVideo(resources[index],videoParts[index],local,rawTime<total,videoStates[index],cause=>finish(cause));
        drawStudioFrame(canvas,project,{...item,duration:lengths[index]},local,rawTime<total&&talkingAt(decoded[index],local),time/total,resources[index]);
        captureFrame();
        // Rendering the entire React editor for every frame is unnecessary
        // and competes with the video encoder on shared/low-end CPUs.
        if(now-lastProgress>=200||rawTime>=total&&lastProgress<wallStart+total*1000){onProgress(time/total);lastProgress=now;}
        if(rawTime>=total+STUDIO_ENCODER_TAIL_MS/1000)finish();else raf=requestAnimationFrame(paint);
        }catch(cause){finish(cause);}
      };
      paint();
    });
    recorder.stop();const blob=await waitStudioOperation(complete,{signal,timeout:15000,message:"O navegador não finalizou a gravação do vídeo."});check();
    if(!blob.size)throw new Error("O vídeo gerado ficou vazio.");
    onPhase("Validando a gravação…");
    if(outputFormat==="mp4"){
      onPhase("Finalizando MP4 compatível no FFmpeg…");
      return {blob:await finalizeStudioMp4(blob,{duration:total,hasAudio:decoded.some(tracks=>tracks.length>0),signal}),extension:"mp4"};
    }
    await verifyStudioWebm(blob,total,signal);
    return {blob,extension:"webm"};
  } finally {
    if(visibilityHandler)document.removeEventListener("visibilitychange",visibilityHandler);
    cancelAnimationFrame(raf);if(recorder?.state==="recording")recorder.stop();
    for(const resource of resources)resource?.dispose();
    for(const source of sources){try{source.stop();}catch{/* ended */}source.disconnect();}
    for(const track of stream?.getTracks()||[])track.stop();
    for(const track of destination.stream.getTracks())track.stop();
    if(!audioContext)await context.close();
  }
}
