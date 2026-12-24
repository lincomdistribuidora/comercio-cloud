import { spawn } from "node:child_process";
import { resolve, join } from "node:path";
import { isKokoroVoice, runKokoroVoice } from "./studioKokoroVoice.js";

export function validateVoiceRequest(input) {
  if(input?.action==="list")return {action:"list"};
  if(input?.action!=="synthesize"||typeof input.voiceId!=="string"||(! /^(winrt|sapi):.{1,500}$/.test(input.voiceId)&&!isKokoroVoice(input.voiceId))||typeof input.text!=="string"||!input.text.trim()||input.text.length>1500)throw new Error("Solicitação de voz inválida.");
  const rate=Number(input.rate),pitch=Number(input.pitch);
  if(!Number.isFinite(rate)||rate<.65||rate>1.4||!Number.isFinite(pitch)||pitch<.5||pitch>1.6)throw new Error("Ajustes de voz inválidos.");
  return { action:"synthesize",voiceId:input.voiceId,text:input.text,rate,pitch };
}
function runWindowsVoice(input, signal) {
  return new Promise((resolveResult,reject)=>{
    const exe=join(process.env.SystemRoot||"C:\\Windows","System32","WindowsPowerShell","v1.0","powershell.exe");
    const child=spawn(exe,["-NoLogo","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-File",resolve("scripts/studio-native-voice.ps1")],{windowsHide:true,stdio:["pipe","pipe","pipe"],signal});
    let chunks=[],size=0,stderr="";
    const timer=setTimeout(()=>{child.kill();reject(new Error("Tempo limite da síntese de voz do Windows."));},60000);
    child.stdout.on("data",chunk=>{size+=chunk.length;if(size>36*1024*1024){child.kill();reject(new Error("Áudio gerado acima do limite."));return;}chunks.push(chunk);});
    child.stderr.on("data",chunk=>{if(stderr.length<2000)stderr+=chunk.toString();});
    child.stdin.on("error",()=>{});
    child.on("error",cause=>{clearTimeout(timer);reject(cause);});
    child.on("close",code=>{
      clearTimeout(timer);
      try{if(code!==0)throw new Error(stderr.trim()||"Falha ao iniciar a síntese no Windows.");
        const result=JSON.parse(Buffer.concat(chunks).toString("utf8").replace(/^\uFEFF/,""));
        if(result.error)throw new Error(result.error);
        resolveResult(result);
      }catch(cause){reject(cause);}
    });
    child.stdin.end(JSON.stringify(input),"utf8");
  });
}
export function studioNativeVoicePlugin({platform=process.platform,synthesize=runWindowsVoice,kokoro=(input,signal)=>runKokoroVoice(input,signal,platform)}={}) {
  let active=false,listPending=null;
  return { name:"orbita-studio-native-voice",apply:"serve",configureServer(server){
    server.middlewares.use("/__orbita-studio-voice",async(req,res)=>{
      res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
      const reply=(status,value)=>{if(res.destroyed)return;res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.end(JSON.stringify(value));};
      const host=req.headers.host||"";
      if(!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress)||! /^(localhost|127\.0\.0\.1):\d+$/.test(host)||req.headers.origin!==`http://${host}`||req.method!=="POST"||req.headers["content-type"]!=="application/json"||req.headers["x-orbita-studio"]!=="1"){reply(403,{error:"A síntese é exclusiva do estúdio local."});return;}
      let ownsSynthesis=false;
      const controller=new AbortController();
      const cancel=()=>{if(!res.writableEnded)controller.abort();};
      res.on("close",cancel);
      try{
        let bytes=0,body=[];
        for await(const chunk of req){bytes+=chunk.length;if(bytes>20000)throw new Error("Solicitação muito extensa.");body.push(chunk);}
        const input=validateVoiceRequest(JSON.parse(Buffer.concat(body).toString("utf8")));
        if(input.action==="list"){
          // React StrictMode can abort and immediately restart discovery. Share the
          // query without tying it to either request's cancellation.
          if(!listPending)listPending=Promise.allSettled([
            platform==="win32"?Promise.resolve().then(()=>synthesize(input)):Promise.resolve({voices:[]}),
            Promise.resolve().then(()=>kokoro(input)),
          ]).then(results=>{
            const voices=[],diagnostics=[];
            for(const result of results){
              if(result.status==="fulfilled"){voices.push(...(result.value.voices||[]));diagnostics.push(...(result.value.diagnostics||[]));}
              else diagnostics.push("Um motor local não pôde ser consultado.");
            }
            return {voices,diagnostics};
          }).finally(()=>{listPending=null;});
          const result=await listPending;
          reply(200,{voices:result.voices||[],diagnostics:result.diagnostics||[]});return;
        }
        if(active){reply(429,{error:"Aguarde a geração de voz em andamento."});return;}
        active=true;ownsSynthesis=true;
        if(!isKokoroVoice(input.voiceId)&&platform!=="win32")throw new Error("As vozes Windows exigem Windows local.");
        const result=await (isKokoroVoice(input.voiceId)?kokoro(input,controller.signal):synthesize(input,controller.signal));
        const binary=Buffer.from(result.wav||"","base64");
        if(binary.length<44||binary.length>25*1024*1024||binary.toString("ascii",0,4)!=="RIFF"||binary.toString("ascii",8,12)!=="WAVE")throw new Error("O motor de voz não retornou um WAV válido.");
        res.statusCode=200;res.setHeader("Content-Type","audio/wav");res.end(binary);
      }catch(cause){reply(400,{error:cause.message||"Falha ao gerar voz."});}
      finally{if(ownsSynthesis)active=false;res.removeListener("close",cancel);}
    });
  }};
}
