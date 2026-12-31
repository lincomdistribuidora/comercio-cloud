import { normalizeStudioProject, MAX_SCENES, MAX_MEDIA_BYTES, MAX_IMAGE_BYTES, MAX_AUDIO_BYTES } from "../domain/orbitStudio.js";
const MAGIC="ORBITA01", HEADER=12, MAX_MANIFEST=8*1024*1024;
const encoder=new TextEncoder(),decoder=new TextDecoder("utf-8",{fatal:true});
export const STUDIO_BACKUP_EXTENSION=".orbita-studio";
const maxFor=(scene,key)=>key==="audio"?MAX_AUDIO_BYTES:scene.mediaType==="image"?MAX_IMAGE_BYTES:MAX_MEDIA_BYTES;
const validMime=(scene,key,mime)=>typeof mime==="string"&&mime.length<=150&&(!mime||mime==="application/octet-stream"||(key==="audio"?/^(audio|video)\//i.test(mime):mime.startsWith(scene.mediaType+"/")));

// Binary container: fixed magic, manifest length, JSON and consecutive original
// files. Blob slices avoid base64 inflation and whole-video ArrayBuffers.
export function createStudioBackup(raw){
  const project=normalizeStudioProject(raw),parts=[],files=[];
  project.scenes.forEach((scene,i)=>{
    for(const key of ["media","audio"]){
      const blob=scene[key];
      if(raw.scenes[i][key]&&!blob)throw new Error("Mídia inválida na cena "+(i+1)+". O backup não foi criado.");
      if(blob){
        if(!blob.size||!validMime(scene,key,blob.type))throw new Error("Tipo de mídia inválido na cena "+(i+1)+".");
        files.push({sceneId:scene.id,key,size:blob.size,mime:blob.type});parts.push(blob);
      }
      delete scene[key];
    }
  });
  const manifest=encoder.encode(JSON.stringify({format:"orbita-studio-backup",version:1,project,files}));
  if(manifest.byteLength>MAX_MANIFEST)throw new Error("Roteiro acima do limite de metadados do backup.");
  const header=new Uint8Array(HEADER);header.set(encoder.encode(MAGIC));
  new DataView(header.buffer).setUint32(8,manifest.byteLength);
  return new Blob([header,manifest,...parts],{type:"application/octet-stream"});
}
export async function importStudioBackup(file){
  if(!(file instanceof Blob)||file.size<HEADER||file.size>MAX_SCENES*(MAX_MEDIA_BYTES+MAX_AUDIO_BYTES)+MAX_MANIFEST+HEADER)throw new Error("Arquivo de backup inválido ou acima do limite.");
  const header=new Uint8Array(await file.slice(0,HEADER).arrayBuffer());
  if(decoder.decode(header.subarray(0,8))!==MAGIC)throw new Error("Este arquivo não é um backup do Estúdio.");
  const length=new DataView(header.buffer).getUint32(8);
  if(!length||length>MAX_MANIFEST||HEADER+length>file.size)throw new Error("Backup incompleto ou corrompido.");
  const m=JSON.parse(decoder.decode(await file.slice(HEADER,HEADER+length).arrayBuffer()));
  if(m?.format!=="orbita-studio-backup"||m.version!==1||!Array.isArray(m.project?.scenes)||m.project.scenes.length>MAX_SCENES||!Array.isArray(m.files)||m.files.length>MAX_SCENES*2)throw new Error("Formato de backup incompatível.");
  const scenes=new Map();
  for(const scene of m.project.scenes){
    if(!scene||typeof scene.id!=="string"||!(/^[a-zA-Z0-9_-]{1,80}$/).test(scene.id)||scenes.has(scene.id)||scene.media||scene.audio)throw new Error("Cenas inválidas no backup.");
    scenes.set(scene.id,scene);
  }
  let offset=HEADER+length;
  const used=new Set();
  for(const f of m.files){
    const scene=scenes.get(f?.sceneId),key=f?.key,identity=f?.sceneId+":"+key;
    if(!scene||!["media","audio"].includes(key)||used.has(identity)||key==="media"&&!["image","video"].includes(scene.mediaType)||!Number.isSafeInteger(f.size)||f.size<=0||f.size>maxFor(scene,key)||!validMime(scene,key,f.mime)||offset+f.size>file.size)throw new Error("Mídia inválida ou incompleta no backup.");
    scene[key]=file.slice(offset,offset+f.size,f.mime);offset+=f.size;used.add(identity);
  }
  if(offset!==file.size)throw new Error("Backup com dados excedentes ou incompletos.");
  for(const scene of scenes.values()){
    if((scene.mediaType&&!scene.media)||(scene.audioName&&!scene.audio))throw new Error("Mídia indicada no roteiro está ausente do backup.");
  }
  const result=normalizeStudioProject(m.project);
  for(const f of m.files)if(!result.scenes.find(s=>s.id===f.sceneId)?.[f.key])throw new Error("Não foi possível restaurar todas as mídias.");
  return result;
}
