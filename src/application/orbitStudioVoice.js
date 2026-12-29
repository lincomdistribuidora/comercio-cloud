import { studioVoiceFor } from "../domain/orbitStudio.js";

const nameKey = name => String(name||"").toLowerCase().replace(/\s+-\s+.*$/,"").replace(/\s*\([^)]*\)\s*$/,"").replace(/\s+(desktop|onecore)$/i,"").trim();
export function matchNativeVoice(browserVoice, nativeVoices) {
  if(!browserVoice)return null;
  if(browserVoice.voiceURI?.startsWith("native:"))return nativeVoices.find(v=>"native:"+v.id===browserVoice.voiceURI)||null;
  if(browserVoice.localService===false)return null;
  const name=nameKey(browserVoice.name),lang=String(browserVoice.lang).toLowerCase().replace("_","-");
  return nativeVoices.find(v=>v.lang.toLowerCase().replace("_","-")===lang && nameKey(v.name)===name)||null;
}
export function studioVoiceChoices(browserVoices,nativeVoices){
  const windows=nativeVoices.filter(voice=>voice.engine!=="kokoro");
  const choices=browserVoices.filter(v=>/^pt/i.test(v.lang));
  for(const voice of windows){
    if(!choices.some(v=>matchNativeVoice(v,[voice]))) choices.push({voiceURI:"native:"+voice.id,name:voice.name,lang:voice.lang,localService:true,nativeOnly:true});
  }
  // Expose directly synthesizable voices whenever installed. Browser-only
  // choices remain available for a visual/audible preview if none are found.
  const direct=choices.filter(voice=>matchNativeVoice(voice,windows));
  const kokoro=nativeVoices.filter(voice=>voice.engine==="kokoro").map(voice=>({voiceURI:"native:"+voice.id,name:voice.name,lang:voice.lang,localService:true,nativeOnly:true,engine:"kokoro"}));
  return [...(direct.length?direct:choices),...kokoro];
}
export function chooseStudioVoice(settings,choices){
  const saved=choices.find(v=>v.voiceURI===settings?.uri);
  if(saved)return saved;
  // An explicitly selected neural voice must never silently become a Windows voice.
  if(settings?.uri?.startsWith("native:kokoro:"))return null;
  const windows=choices.filter(v=>v.engine!=="kokoro");
  const fallback=windows.length?windows:settings?.uri?[]:choices;
  return fallback.find(v=>/^pt[-_]BR$/i.test(v.lang)&&v.localService)||fallback.find(v=>/^pt[-_]BR$/i.test(v.lang))||null;
}
async function requestVoice(input, signal){
  const result=await fetch("/__orbita-studio-voice",{method:"POST",headers:{"Content-Type":"application/json","X-Orbita-Studio":"1"},body:JSON.stringify(input),signal,cache:"no-store"});
  if(!result.ok){let details;try{details=await result.json();}catch{/* non-JSON */}throw new Error(details?.error||"Não foi possível gerar voz local.");}
  return result;
}
export async function listNativeStudioVoices(signal){
  const response=await requestVoice({action:"list"},signal);
  const result=await response.json();
  const voices=Array.isArray(result.voices)?result.voices:[];
  if(!voices.length&&result.diagnostics?.length)throw new Error(result.diagnostics.join(" · "));
  return voices;
}
export async function generateNativeStudioVoice(project,scene,choice,nativeVoices,signal) {
  const match=matchNativeVoice(choice,nativeVoices);
  if(!match)throw new Error("A voz '"+(choice?.name||"não selecionada")+"' não está disponível para gerar WAV local. Selecione uma voz com indicação de geração direta ou vincule um áudio próprio.");
  const settings=studioVoiceFor(project,scene);
  const response=await requestVoice({action:"synthesize",voiceId:match.id,text:scene.narration,rate:settings.rate,pitch:settings.pitch},signal);
  if(!response.headers.get("content-type")?.startsWith("audio/wav"))throw new Error("O serviço local não retornou áudio WAV.");
  const blob=await response.blob();
  if(blob.size<44)throw new Error("O motor local retornou um áudio vazio.");
  return blob;
}

// Both preview and all export modes select the same synthesis path.
export function studioVoiceSource(choice,nativeVoices){
  return matchNativeVoice(choice,nativeVoices)?"native":"unavailable";
}
export function studioNarrationSource(project,scene,choices,nativeVoices){
  if(scene.timeline?.mode==="none")return "none";
  if(scene.timeline?.mode==="cues"){
    if(!scene.timeline.cues.some(cue=>cue.text.trim()))return "none";
    return studioVoiceSource(chooseStudioVoice(studioVoiceFor(project,scene),choices),nativeVoices);
  }
  if(scene.audio)return "custom";
  if(!scene.narration.trim())return "none";
  const settings=studioVoiceFor(project,scene);
  return studioVoiceSource(chooseStudioVoice(settings,choices),nativeVoices);
}

// Draft status affects missing screen captures, never the audio priority.
export async function resolveStudioNarration(scene,generateAudio,signal){
  if(scene.audio)return scene.audio;
  if(!scene.narration.trim())return null;
  const audio=await generateAudio?.(scene,signal);
  if(!audio)throw new Error("Não foi possível gerar a narração de: "+scene.title);
  return audio;
}
