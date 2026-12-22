import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp,rm,stat,open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";

const MAX_BYTES=512*1024*1024;
const MAX_SECONDS=40*180+5;
function runTool(exe,args,{signal,timeout=120000}={}){
  return new Promise((resolve,reject)=>{
    const proc=spawn(exe,args,{windowsHide:true,stdio:["ignore","pipe","pipe"],signal});
    let stdout="",stderr="";
    const timer=setTimeout(()=>{proc.kill();reject(new Error("Tempo limite de processamento do vídeo."));},timeout);
    proc.stdout.on("data",chunk=>{if(stdout.length<1024*1024)stdout+=chunk.toString();});
    proc.stderr.on("data",chunk=>{stderr=(stderr+chunk.toString()).slice(-12000);});
    proc.on("error",cause=>{clearTimeout(timer);reject(cause);});
    proc.on("close",code=>{clearTimeout(timer);if(code===0)resolve(stdout);else reject(new Error(stderr.trim()||"Falha na execução de "+exe+"."));});
  });
}
export async function studioFfmpegAvailable(run=runTool){
  try {
    const [encoders]=await Promise.all([run("ffmpeg",["-hide_banner","-encoders"],{timeout:5000}),run("ffprobe",["-version"],{timeout:5000})]);
    return /\blibx264\b/.test(encoders)&&/\baac\b/.test(encoders);
  }catch{return false;}
}
export function validateStudioVideoProbe(probe,expectedSeconds,hasAudio) {
  const video=probe?.streams?.find(stream=>stream.codec_type==="video");
  const audio=probe?.streams?.find(stream=>stream.codec_type==="audio");
  const duration=Number(probe?.format?.duration);
  if(!video||video.codec_name!=="h264"||video.pix_fmt!=="yuv420p"||!Number.isFinite(duration)||duration<=0)throw new Error("O MP4 final não possui vídeo H.264 válido.");
  if(hasAudio&&(!audio||audio.codec_name!=="aac"))throw new Error("A faixa de narração AAC não foi gerada.");
  if(duration<expectedSeconds-Math.max(.7,expectedSeconds*.03)||duration>expectedSeconds+Math.max(1.5,expectedSeconds*.05))throw new Error("A duração gravada ("+duration.toFixed(1)+"s) diverge do roteiro ("+expectedSeconds.toFixed(1)+"s). Mantenha a aba visível e tente novamente.");
  return duration;
}
export async function transcodeStudioVideo(input,output,{expectedSeconds,hasAudio,signal,run=runTool}){
  // WebM is a deliberate intermediate: avoid the browser's unreliable MP4/H.264 muxer.
  await run("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-y","-protocol_whitelist","file,pipe","-f","matroska","-i",input,"-map","0:v:0","-map","0:a:0?","-c:v","libx264","-preset","fast","-crf","22","-profile:v","main","-pix_fmt","yuv420p","-r","24","-c:a","aac","-b:a","128k","-ar","48000","-ac","2","-movflags","+faststart","-f","mp4",output],{signal,timeout:Math.min(30*60*1000,Math.max(120000,expectedSeconds*5000))});
  const metadata=JSON.parse(await run("ffprobe",["-v","error","-show_streams","-show_format","-of","json",output],{signal,timeout:15000}));
  if(hasAudio&&!metadata.streams?.some(item=>item.codec_type==="audio"))throw new Error("A gravação não contém a faixa de áudio esperada.");
  return validateStudioVideoProbe(metadata,expectedSeconds,hasAudio);
}
export function studioVideoExportPlugin({available=studioFfmpegAvailable,convert=transcodeStudioVideo}={}){
  let active=false;
  return {name:"orbita-studio-video-export",apply:"serve",configureServer(server){
    server.middlewares.use("/__orbita-studio-video",async(req,res)=>{
      res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
      const reply=(status,value)=>{if(res.destroyed||res.headersSent)return;res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.end(JSON.stringify(value));};
      const host=req.headers.host||"";
      if(!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress)||! /^(localhost|127\.0\.0\.1):\d+$/.test(host)||req.headers.origin!==`http://${host}`||req.method!=="POST"||req.headers["x-orbita-studio"]!=="1"){reply(403,{error:"Exportação disponível apenas no estúdio local."});return;}
      if(req.url==="/status"){reply(200,{available:await available()});return;}
      if(req.url!=="/mp4"||req.headers["content-type"]!=="video/webm"){reply(400,{error:"Forneça uma gravação WebM válida."});return;}
      const duration=Number(req.headers["x-orbita-duration"]);
      if(!Number.isFinite(duration)||duration<1||duration>MAX_SECONDS){reply(400,{error:"Duração de exportação inválida."});return;}
      if(active){reply(429,{error:"Já existe uma conversão em andamento."});return;}
      active=true;
      const controller=new AbortController();
      const cancel=()=>{if(!res.writableEnded)controller.abort();};
      res.on("close",cancel);
      let directory;
      try{
        if(!await available())throw new Error("FFmpeg e FFprobe não encontrados. Instale o FFmpeg e reinicie o terminal.");
        directory=await mkdtemp(join(tmpdir(),"orbita-video-"));
        const input=join(directory,"capture.webm"),output=join(directory,"movie.mp4");
        let count=0;
        const limit=new Transform({transform(chunk,encoding,callback){count+=chunk.length;if(count>MAX_BYTES)callback(new Error("Vídeo acima do limite de 512 MB."));else callback(null,chunk);}});
        await pipeline(req,limit,createWriteStream(input),{signal:controller.signal});
        const handle=await open(input,"r");
        try{const header=Buffer.alloc(4);await handle.read(header,0,4,0);if(!header.equals(Buffer.from([0x1a,0x45,0xdf,0xa3])))throw new Error("A gravação não é WebM.");}finally{await handle.close();}
        await convert(input,output,{expectedSeconds:duration,hasAudio:req.headers["x-orbita-audio"]==="1",signal:controller.signal});
        const size=(await stat(output)).size;
        if(!size||size>MAX_BYTES)throw new Error("Arquivo MP4 vazio ou acima de 512 MB.");
        res.statusCode=200;res.setHeader("Content-Type","video/mp4");res.setHeader("Content-Length",size);
        await pipeline(createReadStream(output),res,{signal:controller.signal});
      }catch(cause){reply(400,{error:cause.message||"Falha na conversão."});}
      finally{active=false;res.removeListener("close",cancel);if(directory)await rm(directory,{recursive:true,force:true}).catch(()=>{});}
    });
  }};
}
