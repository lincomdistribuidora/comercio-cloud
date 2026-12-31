// All timeline times are seconds relative to the start of a scene, except
// source trims, which are relative to the original, unmodified media.
export const MAX_CUES = 100;
export const MAX_VIDEO_CUTS = 40;
const limit = (value, min, max, fallback = min) => {
  const n = Number(value);
  return value == null || value === "" || !Number.isFinite(n) ? fallback : Math.min(max, Math.max(min, n));
};
// Excluded ranges are stored in original-media seconds, never in edited time.
export function normalizeVideoCuts(raw) {
  const ranges = (Array.isArray(raw) ? raw : []).slice(0, MAX_VIDEO_CUTS * 2)
    .map(cut => ({start:limit(cut?.start,0,180),end:limit(cut?.end,0,180)}))
    .filter(cut => cut.end-cut.start>=.001).sort((a,b)=>a.start-b.start);
  const merged=[];
  for(const cut of ranges){
    const last=merged.at(-1);
    if(last&&cut.start<=last.end+.001)last.end=Math.max(last.end,cut.end);
    else merged.push({...cut});
  }
  return merged.slice(0,MAX_VIDEO_CUTS);
}
export function normalizeStudioTimeline(raw = {}) {
  raw = raw && typeof raw === "object" ? raw : {};
  const range = (start, end) => {
    const from = limit(start, 0, 179.9);
    return [from, end == null || end === "" ? null : limit(end, from + .1, 180)];
  };
  const [videoIn, videoOut] = range(raw.videoIn, raw.videoOut);
  const [audioIn, audioOut] = range(raw.audioIn, raw.audioOut);
  const seen = new Set();
  const cues = (Array.isArray(raw.cues) ? raw.cues : []).slice(0, MAX_CUES).map(cue => {
    const start = limit(cue?.start, 0, 179.9);
    const end = limit(cue?.end, start + .1, 180, Math.min(180, start + 3));
    let id = String(cue?.id || "");
    if (!id || seen.has(id)) id = crypto.randomUUID();
    seen.add(id);
    return { id, start, end, text: String(cue?.text || "").slice(0, 600) };
  }).sort((a,b) => a.start-b.start);
  return { videoIn, videoOut, videoCuts:normalizeVideoCuts(raw.videoCuts), audioIn, audioOut, audioOffset: limit(raw.audioOffset, 0, 179.9),
    originalAudio: raw.originalAudio === true, originalVolume: limit(raw.originalVolume,0,1,1),
    narrationVolume: limit(raw.narrationVolume,0,1,1),
    mode: ["scene","cues","none"].includes(raw.mode) ? raw.mode : "scene", cues };
}
export function sourceWindow(length, from = 0, to = null) {
  const start = Math.min(Math.max(0, length), from);
  const end = Math.max(start, Math.min(length, to ?? length));
  return { start, end, duration: end - start };
}
export function sceneVideoSegments(scene, duration = scene.mediaSeconds || 0) {
  const {start,end}=sourceWindow(duration,scene.timeline?.videoIn,scene.timeline?.videoOut);
  let cursor=start,offset=0;
  const segments=[];
  const keep=to=>{
    if(to-cursor>=.001){segments.push({start:cursor,end:to,offset,duration:to-cursor});offset+=to-cursor;}
  };
  for(const cut of normalizeVideoCuts(scene.timeline?.videoCuts)){
    if(cut.end<=cursor||cut.start>=end)continue;
    keep(Math.min(end,Math.max(cursor,cut.start)));
    cursor=Math.max(cursor,Math.min(end,cut.end));
  }
  keep(end);
  return segments;
}
export function sceneVideoWindow(scene, duration = scene.mediaSeconds || 0) {
  const window=sourceWindow(duration,scene.timeline?.videoIn,scene.timeline?.videoOut);
  return {...window,duration:sceneVideoSegments(scene,duration).reduce((sum,part)=>sum+part.duration,0)};
}
export function videoSourceAt(segments, seconds) {
  if(!segments.length)return null;
  const time=Math.max(0,seconds);
  const index=segments.findIndex(part=>time<part.offset+part.duration-.000001);
  const part=segments[index<0?segments.length-1:index];
  return {index:index<0?segments.length-1:index,seconds:Math.min(part.end,part.start+Math.max(0,time-part.offset))};
}
// Map source captions to the edited timeline; join adjacent pieces of the
// same cue, and move any captions beyond the video by the duration difference.
export function remapVideoCues(cues, before, after) {
  const oldLength=before.reduce((sum,part)=>sum+part.duration,0);
  const newLength=after.reduce((sum,part)=>sum+part.duration,0);
  const result=[];
  for(const cue of cues){
    const intervals=[];
    for(const old of before){
      const start=old.start+Math.max(0,cue.start-old.offset);
      const end=old.start+Math.min(old.duration,cue.end-old.offset);
      if(end<=start)continue;
      for(const part of after){
        const from=Math.max(start,part.start),to=Math.min(end,part.end);
        if(to-from>=.001)intervals.push({start:part.offset+from-part.start,end:part.offset+to-part.start});
      }
    }
    if(cue.end>oldLength)intervals.push({start:newLength+Math.max(0,cue.start-oldLength),end:newLength+cue.end-oldLength});
    const joined=[];
    for(const range of intervals.sort((a,b)=>a.start-b.start)){
      const last=joined.at(-1);
      if(last&&range.start<=last.end+.001)last.end=Math.max(last.end,range.end);
      else joined.push({...range});
    }
    joined.filter(part=>part.end-part.start>=.1&&part.start<179.9).forEach((part,i)=>result.push({...cue,start:Math.round(part.start*1000)/1000,end:Math.round(part.end*1000)/1000,id:i?crypto.randomUUID():cue.id}));
  }
  if(result.length>MAX_CUES)throw new Error("O corte dividiria as legendas acima do limite. Revise as legendas antes de cortar.");
  return result;
}
export function editStudioVideoCuts(scene, cuts) {
  const old=normalizeStudioTimeline(scene.timeline);
  const next=normalizeStudioTimeline({...old,videoCuts:cuts});
  const before=sceneVideoSegments(scene),after=sceneVideoSegments({...scene,timeline:next});
  const oldLength=before.reduce((sum,p)=>sum+p.duration,0),length=after.reduce((sum,p)=>sum+p.duration,0);
  if(length<.099)throw new Error("Mantenha ao menos 0,1 segundo do vídeo.");
  return {timeline:normalizeStudioTimeline({...next,cues:remapVideoCues(old.cues,before,after)}),
    duration:Math.max(2,Math.min(180,scene.duration+length-oldLength))};
}
export function removeStudioVideoInterval(scene, from, to) {
  const parts=sceneVideoSegments(scene),length=parts.reduce((sum,p)=>sum+p.duration,0);
  if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to>length+.001||to-from<.099)
    throw new Error("Marque início e fim válidos (mínimo 0,1 s) dentro do vídeo editado.");
  const ranges=[...(scene.timeline?.videoCuts||[])];
  for(const part of parts){
    const start=Math.max(from,part.offset),end=Math.min(to,part.offset+part.duration);
    if(end-start>=.001)ranges.push({start:part.start+start-part.offset,end:part.start+end-part.offset});
  }
  // Normalize without truncation first, so a newly requested cut never vanishes silently.
  const sorted=ranges.sort((a,b)=>a.start-b.start),merged=[];
  for(const range of sorted){const last=merged.at(-1);if(last&&range.start<=last.end+.001)last.end=Math.max(last.end,range.end);else merged.push({...range});}
  if(merged.length>MAX_VIDEO_CUTS)throw new Error("Limite de "+MAX_VIDEO_CUTS+" trechos removidos nesta cena.");
  return editStudioVideoCuts(scene,merged);
}

export function sceneAudioWindow(scene, duration = scene.audioSeconds || 0) {
  return sourceWindow(duration, scene.timeline?.audioIn, scene.timeline?.audioOut);
}
export function timelineCueAt(scene, elapsed) {
  return (scene.timeline?.cues || []).filter(cue => elapsed >= cue.start && elapsed < cue.end && cue.text.trim()).map(cue => cue.text).join(" ");
}
export function validateCueVoice(cues) {
  const active = cues.filter(cue => cue.text.trim()).sort((a,b)=>a.start-b.start);
  for (let i=1;i<active.length;i++) if (active[i].start < active[i-1].end-.001) throw new Error("As legendas narradas não podem se sobrepor. Ajuste os horários na linha do tempo.");
  return active;
}
function srtTime(seconds) {
  const ms=Math.round(seconds*1000);
  return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,"0")).join(":")+","+String(ms%1000).padStart(3,"0");
}
export function cuesToSrt(cues) {
  return cues.filter(cue=>cue.text.trim()).map((cue,i)=>`${i+1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text.trim()}\n`).join("\n");
}
export function cuesFromSrt(text) {
  const parse = value => {const [h,m,s] = value.replace(",",".").split(":").map(Number);return h*3600+m*60+s;};
  const cues = [];
  for(const block of text.replace(/^\uFEFF/,"").trim().split(/\r?\n\s*\r?\n/)){
    const lines=block.split(/\r?\n/);
    const i=lines.findIndex(line=>line.includes("-->"));
    const match=lines[i]?.match(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/);
    if(!match)continue;
    const start=parse(match[1]),end=parse(match[2]);
    if(start>=0&&end>start&&end<=180&&lines.slice(i+1).join(" ").trim())cues.push({start,end,text:lines.slice(i+1).join(" ")});
  }
  if(!cues.length)throw new Error("Nenhuma legenda SRT válida de até 180 segundos.");
  return normalizeStudioTimeline({cues}).cues;
}
