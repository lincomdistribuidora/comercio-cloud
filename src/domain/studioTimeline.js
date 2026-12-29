// All timeline times are seconds relative to the start of a scene, except
// source trims, which are relative to the original, unmodified media.
export const MAX_CUES = 100;
const limit = (value, min, max, fallback = min) => {
  const n = Number(value);
  return value == null || value === "" || !Number.isFinite(n) ? fallback : Math.min(max, Math.max(min, n));
};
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
  return { videoIn, videoOut, audioIn, audioOut, audioOffset: limit(raw.audioOffset, 0, 179.9),
    originalAudio: raw.originalAudio === true, originalVolume: limit(raw.originalVolume,0,1,1),
    narrationVolume: limit(raw.narrationVolume,0,1,1),
    mode: ["scene","cues","none"].includes(raw.mode) ? raw.mode : "scene", cues };
}
export function sourceWindow(length, from = 0, to = null) {
  const start = Math.min(Math.max(0, length), from);
  const end = Math.max(start, Math.min(length, to ?? length));
  return { start, end, duration: end - start };
}
export function sceneVideoWindow(scene, duration = scene.mediaSeconds || 0) {
  return sourceWindow(duration, scene.timeline?.videoIn, scene.timeline?.videoOut);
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
