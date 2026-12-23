import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const KOKORO_VOICES = Object.freeze([
  {id:"kokoro:pm_alex",name:"Kokoro · Alex (masculina)",lang:"pt-BR",engine:"kokoro"},
  {id:"kokoro:pm_santa",name:"Kokoro · Santa (masculina)",lang:"pt-BR",engine:"kokoro"},
  {id:"kokoro:pf_dora",name:"Kokoro · Dora (feminina)",lang:"pt-BR",engine:"kokoro"},
]);
export const isKokoroVoice = id => KOKORO_VOICES.some(voice=>voice.id===id);

function kokoroPaths(platform){
  return {
    python: resolve(".orbita-local/kokoro-venv", platform==="win32"?"Scripts/python.exe":"bin/python"),
    marker: resolve(".orbita-local/kokoro-cache/ready-v1.json"),
    script: resolve("scripts/studio-kokoro-voice.py"),
  };
}

export function runKokoroVoice(input,signal,platform=process.platform) {
  const paths=kokoroPaths(platform);
  let ready=false;
  try{ready=existsSync(paths.python)&&JSON.parse(readFileSync(paths.marker,"utf8")).version===1;}catch{/* setup is optional */}
  if(input.action==="list")return Promise.resolve({voices:ready?KOKORO_VOICES:[],diagnostics:[]});
  if(!ready)return Promise.reject(new Error("Kokoro ainda não preparado. Siga a configuração local em docs/ESTUDIO_KOKORO.md e atualize as vozes."));
  if(!isKokoroVoice(input.voiceId))return Promise.reject(new Error("Voz Kokoro inválida."));
  return new Promise((resolveResult,reject)=>{
    const child=spawn(paths.python,["-I",paths.script],{
      windowsHide:true,stdio:["pipe","pipe","pipe"],signal,
      env:{...process.env,HF_HUB_OFFLINE:"1",HF_HUB_DISABLE_TELEMETRY:"1",TRANSFORMERS_OFFLINE:"1"},
    });
    let chunks=[],size=0;
    const timer=setTimeout(()=>{child.kill();reject(new Error("Tempo limite do Kokoro (4 minutos). Reduza a fala ou verifique a instalação local."));},240000);
    child.stdout.on("data",chunk=>{size+=chunk.length;if(size>36*1024*1024){child.kill();reject(new Error("Áudio Kokoro acima do limite."));return;}chunks.push(chunk);});
    // Drain diagnostics without including local paths or narration in browser errors.
    child.stderr.resume();
    child.stdin.on("error",()=>{});
    child.on("error",cause=>{clearTimeout(timer);reject(cause);});
    child.on("close",code=>{
      clearTimeout(timer);
      try{
        if(code!==0)throw new Error("Falha no Kokoro offline. Execute a preparação novamente e confira Python/eSpeak NG.");
        const result=JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if(result.error)throw new Error(result.error);
        resolveResult(result);
      }catch(cause){reject(cause);}
    });
    child.stdin.end(JSON.stringify(input),"utf8");
  });
}
