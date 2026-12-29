import { spawn } from "node:child_process";
import { createWriteStream, createReadStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
const MAX_BYTES=100*1024*1024;
function run(exe,args,signal,timeout=120000) {
  return new Promise((resolve,reject)=>{
    const child=spawn(exe,args,{windowsHide:true,stdio:["ignore","pipe","pipe"],signal});
    let stdout="",stderr="";
    const timer=setTimeout(()=>{child.kill();reject(new Error("Tempo limite da ferramenta local."));},timeout);
    child.stdout.on("data",chunk=>{stdout+=chunk.toString();if(stdout.length>1024*1024)child.kill();});
    child.stderr.on("data",chunk=>{stderr=(stderr+chunk.toString()).slice(-4000);});
    child.on("error",error=>{clearTimeout(timer);reject(error);});
    child.on("close",code=>{clearTimeout(timer);code===0?resolve(stdout):reject(new Error(stderr||"A ferramenta local não concluiu a operação."));});
  });
}
export function studioMediaToolsPlugin(){
  let active=false;
  return {name:"orbita-studio-media-tools",apply:"serve",configureServer(server){
    server.middlewares.use("/__orbita-studio-media",async(req,res)=>{
      res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
      const reply=(code,data)=>{if(res.destroyed||res.headersSent)return;res.statusCode=code;res.setHeader("Content-Type","application/json");res.end(JSON.stringify(data));};
      const host=req.headers.host||"";
      if(!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress)||! /^(localhost|127\.0\.0\.1):\d+$/.test(host)||req.headers.origin!==`http://${host}`||req.method!=="POST"||req.headers["x-orbita-studio"]!=="1"){reply(403,{error:"Ferramentas disponíveis apenas no estúdio local."});return;}
      if(!["/audio","/transcribe"].includes(req.url)||req.headers["content-type"]!=="application/octet-stream"){reply(400,{error:"Forneça uma captura ou áudio válido."});return;}
      if(active){reply(429,{error:"Já existe uma operação de mídia em andamento."});return;}
      active=true;
      const controller=new AbortController();let directory;
      const cancel=()=>{if(!res.writableEnded)controller.abort();};res.on("close",cancel);
      try{
        directory=await mkdtemp(join(tmpdir(),"orbita-studio-audio-"));
        const input=join(directory,"source"),wav=join(directory,"audio.wav");
        let count=0;
        await pipeline(req,new Transform({transform(chunk,encoding,callback){count+=chunk.length;if(count>MAX_BYTES)callback(new Error("Arquivo acima de 100 MB."));else callback(null,chunk);}}),createWriteStream(input),{signal:controller.signal});
        // Decode only the audio stream, bound output time, disallow network protocols.
        try{
          await run("ffmpeg",["-hide_banner","-nostdin","-v","error","-y","-protocol_whitelist","file,pipe","-format_whitelist","matroska,webm,mov,mp3,wav,ogg,aac,flac","-i",input,"-map","0:a:0","-vn","-t","180","-ac","1","-ar",req.url==="/transcribe"?"16000":"48000","-c:a","pcm_s16le",wav],controller.signal);
        }catch{throw new Error("Não foi possível extrair o áudio. Instale FFmpeg no PATH e confira se a captura contém uma faixa de áudio.");}
        if(req.url==="/audio"){
          res.statusCode=200;res.setHeader("Content-Type","audio/wav");res.setHeader("Content-Length",(await stat(wav)).size);
          await pipeline(createReadStream(wav),res,{signal:controller.signal});
        }else{
          const root=server.config.root;
          const python=resolve(root,".venv-studio-whisper",process.platform==="win32"?"Scripts/python.exe":"bin/python");
          const model=resolve(root,".orbita-local","whisper-small");
          try{await stat(python);await stat(join(model,"model.bin"));}catch{throw new Error("Whisper local não preparado. Siga docs/ESTUDIO_LINHA_DO_TEMPO.md.");}
          const output=JSON.parse(await run(python,[resolve(root,"scripts/studio-transcribe.py"),model,wav],controller.signal,600000));
          reply(200,{cues:Array.isArray(output.cues)?output.cues.slice(0,100):[]});
        }
      }catch(cause){reply(400,{error:cause.message||"Falha na ferramenta de mídia."});}
      finally{active=false;res.removeListener("close",cancel);if(directory)await rm(directory,{recursive:true,force:true}).catch(()=>{});}
    });
  }};
}
