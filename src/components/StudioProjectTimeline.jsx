import { Card } from "./ui";
import { formatStudioTime, sceneSeconds, sceneNeedsMedia, STUDIO_LAYOUTS } from "../domain/orbitStudio";

export default function StudioProjectTimeline({scenes,selected,excluded,busy,onSelect}){
  const durations=scenes.map(sceneSeconds);
  const elapsed=durations.reduce((sum,duration)=>sum+duration,0);
  const ranges=scenes.map((scene,i)=>{
    const start=durations.slice(0,i).reduce((sum,duration)=>sum+duration,0),duration=durations[i];
    return {scene,i,start,end:start+duration,duration};
  });
  return <Card title="Linha do tempo · roteiro completo" defaultOpen>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>{scenes.length} cenas · duração prevista {formatStudioTime(elapsed)}</span><span>Selecione uma cena para dirigir</span></div>
    {!ranges.length?<p className="text-sm text-slate-500">Crie uma cena para iniciar a linha do tempo.</p>:<div className="max-w-full overflow-x-auto pb-2" aria-label="Linha do tempo de todas as cenas">
      <div className="flex min-w-full gap-1" style={{width:Math.max(360,ranges.length*100,elapsed*4)+"px"}}>
        {ranges.map(({scene,i,start,end,duration})=><button key={scene.id} type="button" disabled={!!busy} onClick={()=>onSelect(scene.id)} aria-current={selected===scene.id?"step":undefined} aria-label={"Dirigir cena "+(i+1)+": "+(scene.title||"Sem título")} title={(scene.title||"Sem título")+" · "+formatStudioTime(start)+" – "+formatStudioTime(end)} style={{flexGrow:duration,flexBasis:0,minWidth:100}} className={"min-w-0 rounded-lg border p-2 text-left text-xs focus-visible:ring-2 focus-visible:ring-brand "+(selected===scene.id?"border-cyan-500 bg-cyan-100 dark:bg-cyan-950":"border-current/20 bg-mist")}>
          <span className="block truncate font-semibold">{i+1}. {scene.title||"Sem título"}</span>
          <span className="block tabular-nums">{formatStudioTime(start)} – {formatStudioTime(end)}</span>
          <span className={"mt-1 block h-2 rounded-full "+(sceneNeedsMedia(scene)?"bg-amber-500":scene.media?"bg-sky-600":STUDIO_LAYOUTS[scene.layout]?.generated?"bg-violet-600":"bg-emerald-600")}/>
          <span className="mt-1 block truncate">{excluded.includes(scene.id)?"Fora da seleção":sceneNeedsMedia(scene)?"Sem captura":scene.media?(scene.mediaType==="image"?"Foto vinculada":"Vídeo vinculado"):STUDIO_LAYOUTS[scene.layout]?.generated?"Gerada":"Cenário"}</span>
        </button>)}
      </div>
    </div>}
  </Card>;
}
