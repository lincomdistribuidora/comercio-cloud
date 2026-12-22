import { studioVoiceFor } from "../domain/orbitStudio.js";

const nameKey = name => String(name||"").toLowerCase().replace(/\s+-\s+.*$/,"").replace(/\s*\([^)]*\)\s*$/,"").trim();
export function matchNativeVoice(browserVoice, nativeVoices) {
  if(!browserVoice)return null;
  if(browserVoice.voiceURI?.startsWith("native:"))return nativeVoices.find(v=>"native:"+v.id===browserVoice.voiceURI)||null;
  if(browserVoice.localService===false)return null;
  const name=nameKey(browserVoice.name),lang=String(browserVoice.lang).toLowerCase().replace("_","-");
  return nativeVoices.find(v=>v.lang.toLowerCase().replace("_","-")===lang && nameKey(v.name)===name)||null;
}
export function studioVoiceChoices(browserVoices,nativeVoices){
  const choices=browserVoices.filter(v=>/^pt/i.test(v.lang));
  for(const voice of nativeVoices){
    if(!choices.some(v=>matchNativeVoice(v,[voice]))) choices.push({voiceURI:"native:"+voice.id,name:voice.name,lang:voice.lang,localService:true,nativeOnly:true});
  }
  return choices;
}
export function chooseStudioVoice(settings,choices){
  return choices.find(v=>v.voiceURI===settings?.uri)||choices.find(v=>/^pt[-_]BR$/i.test(v.lang)&&v.localService)||choices.find(v=>/^pt[-_]BR$/i.test(v.lang))||null;
}
async function requestVoice(input, signal){
  const result=await fetch("/__orbita-studio-voice",{method:"POST",headers:{"Content-Type":"application/json","X-Orbita-Studio":"1"},body:JSON.stringify(input),signal,cache:"no-store"});
  if(!result.ok){let details;try{details=await result.json();}catch{/* non-JSON */}throw new Error(details?.error||"Não foi possível gerar voz local.");}
  return result;
}
export async function listNativeStudioVoices(signal){
  const response=await requestVoice({action:"list"},signal);
  const result=await response.json();return Array.isArray(result.voices)?result.voices:[];
}
export async function generateNativeStudioVoice(project,scene,choice,nativeVoices,signal) {
  const match=matchNativeVoice(choice,nativeVoices);
  if(!match)throw new Error("A voz '"+(choice?.name||"não selecionada")+"' não está disponível para gerar WAV no Windows. Selecione uma voz com indicação de exportação ou vincule um áudio próprio.");
  const settings=studioVoiceFor(project,scene);
  const response=await requestVoice({action:"synthesize",voiceId:match.id,text:scene.narration,rate:settings.rate,pitch:settings.pitch},signal);
  if(!response.headers.get("content-type")?.startsWith("audio/wav"))throw new Error("O serviço local não retornou áudio WAV.");
  const blob=await response.blob();
  if(blob.size<44)throw new Error("O Windows retornou um áudio vazio.");
  return blob;
}
