import { Button, Card, Field } from "./ui";
import StudioVideoCuts from "./StudioVideoCuts";
import { sceneSeconds, formatStudioTime, STUDIO_LAYOUTS } from "../domain/orbitStudio";
import { normalizeStudioTimeline, sceneVideoWindow, sceneVideoSegments, sceneAudioWindow, cuesFromSrt, cuesToSrt, MAX_CUES } from "../domain/studioTimeline";
import { studioDemoSegments } from "../domain/studioDemo";
import { downloadStudioFile } from "../application/orbitStudioRender";
const input="w-full rounded-lg border border-slate-300 bg-surface px-2 py-2 text-sm dark:border-slate-600";
const number=(seconds)=>Number(seconds.toFixed(2));
const lane="relative h-8 overflow-hidden rounded-md bg-slate-200/70 dark:bg-slate-800";
function Segment({start,end,total,color,label}) {
  if(end<=start)return null;
  return <div title={label} className={"absolute inset-y-1 overflow-hidden rounded px-1 text-[11px] leading-6 text-white "+color} style={{left:(100*start/total)+"%",width:(100*(end-start)/total)+"%"}}>{label}</div>;
}
export default function StudioTimeline({project,scene,busy,cursor=0,onSelect,onAddVideo,canAddVideo,onChange,onSeek,onTranscribe,onCancel,onError}) {
  const t=scene.timeline||normalizeStudioTimeline();
  const duration=sceneSeconds(scene),total=project.scenes.reduce((sum,item)=>sum+sceneSeconds(item),0);
  const video=sceneVideoWindow(scene),videoParts=sceneVideoSegments(scene),audio=sceneAudioWindow(scene);
  const generated=STUDIO_LAYOUTS[scene.layout]?.generated, activeVideo=STUDIO_LAYOUTS[scene.layout]?.requiresMedia&&scene.mediaType==="video";
  const update=(change,extra={})=>{
    const next=normalizeStudioTimeline({...t,...change});
    if(activeVideo&&("videoIn" in change||"videoOut" in change)&&sceneVideoWindow({...scene,timeline:next}).duration<.099){onError(new Error("Mantenha ao menos 0,1 segundo do vídeo."));return;}
    onChange({timeline:next,...extra});
  };
  function editCue(id,change){update({cues:t.cues.map(cue=>cue.id===id?{...cue,...change}:cue)});}
  const current=Math.min(cursor,duration);
  function seek(value){onSeek(value);}
  function addCue(){
    const start=Math.min(179.9,current);
    update({cues:[...t.cues,{start,end:Math.min(180,start+3),text:""}]});
  }
  const importSrt=async file=>{
    if(!file)return;
    try{if(file.size>1024*1024)throw new Error("Arquivo SRT acima de 1 MB.");const cues=cuesFromSrt(await file.text());if(t.cues.length&&!globalThis.confirm("Substituir as legendas desta cena?"))return;update({cues});}
    catch(error){onError(error);}
  };
  return <Card title="Linha do tempo · edição não destrutiva">
    <p className="mb-3 text-xs text-slate-500">Organize os clipes na ordem das cenas. Os cortes e faixas de áudio não modificam os arquivos originais.</p>
    <fieldset disabled={!!busy} className="min-w-0 space-y-3">
      <Button secondary disabled={!canAddVideo} onClick={onAddVideo}>Adicionar clipe de vídeo</Button>
      <div className="min-w-0 max-w-full overflow-x-auto pb-2">
        <div className="flex min-w-full gap-1" style={{width:Math.max(340,total*4)+"px"}}>
          {project.scenes.map((item,i)=><button type="button" key={item.id} aria-pressed={scene.id===item.id} title={item.title} onClick={()=>onSelect(item.id)} style={{flexGrow:sceneSeconds(item),flexBasis:0,minWidth:54}} className={"rounded-lg border p-2 text-left text-xs "+(scene.id===item.id?"border-cyan-500 bg-cyan-100 dark:bg-cyan-950":"border-slate-300 dark:border-slate-700")}><span className="block truncate font-semibold">{i+1}. {item.title}</span><span>{formatStudioTime(sceneSeconds(item))}</span></button>)}
        </div>
      </div>
      <div className="rounded-xl border border-slate-300 p-3 dark:border-slate-700">
        <div className="mb-2 flex justify-between text-xs"><span>0s</span><strong>{scene.title} · {number(current)}s</strong><span>{number(duration)}s</span></div>
        <div className="relative grid gap-1">
          <div className={lane}>{generated?studioDemoSegments(scene.demo).map(step=><Segment key={step.id} start={step.start} end={step.end} total={duration} color="bg-sky-700" label={step.text||"Ação gerada"}/>):activeVideo?videoParts.map((part,i)=><Segment key={part.start} start={part.offset} end={part.offset+part.duration} total={duration} color={i%2?"bg-cyan-700":"bg-sky-700"} label={"Trecho "+(i+1)}/>):<Segment start={0} end={duration} total={duration} color="bg-sky-700" label={scene.mediaType==="image"?"Foto / imagem":"Vídeo / cenário"}/>}</div>
          <div className={lane}>{t.originalAudio&&activeVideo&&<Segment start={0} end={video.duration} total={duration} color="bg-emerald-700" label="Áudio da captura"/>}</div>
          <div className={lane}>{t.mode==="scene"&&(scene.audio||scene.narration.trim())&&<Segment start={t.audioOffset} end={Math.min(duration,scene.audio?t.audioOffset+audio.duration:duration)} total={duration} color="bg-violet-700" label={scene.audio?"Áudio vinculado":"Voz do personagem (estimativa)"}/>}
          {t.mode==="cues"&&t.cues.map(cue=><Segment key={cue.id} start={cue.start} end={cue.end} total={duration} color="bg-violet-700" label={cue.text||"Fala"}/>)}</div>
          <div className={lane}>{t.cues.map(cue=><Segment key={cue.id} start={cue.start} end={cue.end} total={duration} color="bg-amber-700" label={cue.text||"Legenda"}/>)}</div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500" style={{left:100*current/duration+"%"}}/>
        </div>
        <input type="range" aria-label="Posição na linha do tempo" className="mt-2 w-full accent-cyan-600" min="0" max={duration} step=".1" value={current} onChange={event=>seek(Number(event.target.value))}/>
        <p className="text-xs text-slate-500">Azul: vídeo / foto / ações geradas · verde: áudio original · roxo: narração · amarelo: legendas. Mova o cursor para conferir o quadro.</p>
      </div>
      {activeVideo&&<div className="space-y-2 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
        <h3 className="font-semibold">Faixa de vídeo e áudio original</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Início do corte (s)"><input className={input} type="number" min="0" max={Math.max(0,scene.mediaSeconds-.1)} step=".1" value={t.videoIn} onChange={event=>update({videoIn:Math.min(Number(event.target.value),Math.max(0,scene.mediaSeconds-.1))})}/></Field>
          <Field label="Fim do corte (s)"><input className={input} type="number" min={t.videoIn+.1} max={scene.mediaSeconds} step=".1" value={t.videoOut??""} placeholder={String(number(scene.mediaSeconds))} onChange={event=>update({videoOut:event.target.value===""?null:Math.min(Number(event.target.value),scene.mediaSeconds)})}/></Field>
        </div>
        <Button secondary onClick={()=>onChange({timeline:normalizeStudioTimeline(t),duration:Math.max(2,video.duration)})}>Usar duração do corte</Button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={t.originalAudio} onChange={event=>update({originalAudio:event.target.checked})}/> Manter áudio original do vídeo</label>
        <Field label={"Volume original: "+Math.round(t.originalVolume*100)+"%"}><input type="range" min="0" max="1" step=".05" value={t.originalVolume} disabled={!t.originalAudio} onChange={event=>update({originalVolume:Number(event.target.value)})}/></Field>
      </div>}
      {activeVideo&&scene.mediaSeconds>0&&<StudioVideoCuts scene={scene} cursor={current} onChange={onChange} onSeek={onSeek} onError={onError}/>}
      <div className="space-y-2 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
        <h3 className="font-semibold">Faixa de narração</h3>
        <Field label="Fonte da narração"><select className={input} value={t.mode} onChange={event=>update({mode:event.target.value})}><option value="scene">Áudio vinculado ou texto da cena</option><option value="cues">Gerar voz a partir das legendas sincronizadas</option><option value="none">Desativar narração</option></select></Field>
        {t.mode==="scene"&&<div className="grid gap-2 sm:grid-cols-3">
          <Field label="Posição da narração (s)"><input className={input} type="number" min="0" max="179.9" step=".1" value={t.audioOffset} onChange={event=>update({audioOffset:Number(event.target.value)})}/></Field>
          <Field label="Corte inicial (s)"><input className={input} type="number" min="0" max="179.9" step=".1" value={t.audioIn} onChange={event=>update({audioIn:Number(event.target.value)})}/></Field>
          <Field label="Corte final (s)"><input className={input} type="number" min={t.audioIn+.1} max="180" step=".1" value={t.audioOut??""} placeholder="Até o fim" onChange={event=>update({audioOut:event.target.value})}/></Field>
        </div>}
        {t.mode!=="none"&&<Field label={"Volume da faixa: "+Math.round(t.narrationVolume*100)+"%"}><input type="range" min="0" max="1" step=".05" value={t.narrationVolume} onChange={event=>update({narrationVolume:Number(event.target.value)})}/></Field>}
        {t.mode==="cues"&&<p className="text-xs text-slate-500">A voz local escolhida em Direção de voz lê exatamente cada texto no horário definido. Se a fala não couber no intervalo, aumente o tempo ou encurte o texto.</p>}
      </div>
      <div className="space-y-3 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
        <h3 className="font-semibold">Legendas sincronizadas</h3>
        <div className="flex flex-wrap gap-2">
          <Button secondary disabled={t.cues.length>=MAX_CUES} onClick={addCue}>Adicionar legenda no cursor</Button>
          <Button secondary disabled={!activeVideo||!scene.media} onClick={()=>onTranscribe("video")}>Transcrever áudio do vídeo (Whisper)</Button>
          {scene.audio&&<Button secondary onClick={()=>onTranscribe("audio")}>Transcrever áudio vinculado</Button>}
          <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600">Importar SRT<input type="file" accept=".srt" className="sr-only" onChange={event=>{void importSrt(event.target.files[0]);event.target.value="";}}/></label>
          <Button secondary disabled={!t.cues.length} onClick={()=>downloadStudioFile(new Blob([cuesToSrt(t.cues)],{type:"text/plain;charset=utf-8"}),"legendas-cena.srt")}>Exportar SRT da cena</Button>
          <Button secondary disabled={!t.cues.some(cue=>cue.text.trim())} onClick={()=>update({mode:"cues",originalAudio:false})}>Substituir voz original</Button>
        </div>
        <p className="text-xs text-slate-500">Edite a transcrição para deixar a explicação mais clara. Os horários são relativos à cena editada. Whisper é opcional, local e precisa ser preparado uma vez. <a className="underline" href="https://github.com/lincomdistribuidora/comercio-cloud/blob/dev/docs/ESTUDIO_LINHA_DO_TEMPO.md" target="_blank" rel="noreferrer">Guia de instalação e edição</a>.</p>
        {t.cues.map((cue,i)=><div key={cue.id} className="grid items-end gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700 sm:grid-cols-[85px_85px_minmax(0,1fr)_auto]">
          <Field label={"Início "+(i+1)+" (s)"}><input className={input} type="number" min="0" max="179.9" step=".1" value={cue.start} onChange={event=>editCue(cue.id,{start:Number(event.target.value)})}/></Field>
          <Field label="Fim (s)"><input className={input} type="number" min={cue.start+.1} max="180" step=".1" value={cue.end} onChange={event=>editCue(cue.id,{end:Number(event.target.value)})}/></Field>
          <Field label="Texto da legenda"><textarea rows={2} className={input} maxLength={600} value={cue.text} onChange={event=>editCue(cue.id,{text:event.target.value})}/></Field>
          <Button secondary onClick={()=>update({cues:t.cues.filter(item=>item.id!==cue.id)})}>Excluir</Button>
        </div>)}
      </div>
    </fieldset>
    {busy==="transcribe"&&<div className="mt-2 flex items-center gap-2"><span role="status" className="text-sm">Transcrevendo no computador…</span><Button secondary onClick={onCancel}>Cancelar</Button></div>}
  </Card>;
}
