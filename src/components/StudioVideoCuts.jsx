import { useState } from "react";
import { Scissors, Undo2 } from "lucide-react";
import { Button, Field } from "./ui";
import { editStudioVideoCuts, normalizeStudioTimeline, removeStudioVideoInterval, sceneVideoSegments, sceneVideoWindow } from "../domain/studioTimeline";
const number=value=>Number(value.toFixed(2));
const input="w-full rounded-lg border border-slate-300 bg-surface px-2 py-2 text-sm dark:border-slate-600";
export default function StudioVideoCuts({scene,cursor,onChange,onSeek,onError}){
  const [from,setFrom]=useState(""),[to,setTo]=useState(""),[undo,setUndo]=useState(null);
  const timeline=normalizeStudioTimeline(scene.timeline),cuts=timeline.videoCuts;
  const parts=sceneVideoSegments(scene),length=sceneVideoWindow(scene).duration;
  const signature=JSON.stringify({timeline,duration:scene.duration});
  const canUndo=undo?.after===signature;
  const begin=from===""?0:Number(from),end=to===""?length:Math.min(length,Number(to));
  const valid=Number.isFinite(begin)&&Number.isFinite(end)&&begin>=0&&end<=length+.001&&Number(to||length)<=length+.005&&end-begin>=.099&&length-(end-begin)>=.099;
  function apply(next,position){
    setUndo({before:{timeline,duration:scene.duration},after:JSON.stringify(next)});
    onChange(next);setFrom("");setTo("");onSeek(position);
  }
  function cut(){
    try{apply(removeStudioVideoInterval(scene,begin,end),begin);}
    catch(error){onError(error);}
  }
  function restore(index){
    try{apply(editStudioVideoCuts(scene,index===null?[]:cuts.filter((_,i)=>i!==index)),0);}
    catch(error){onError(error);}
  }
  return <section aria-label="Recortar trechos do vídeo" className="space-y-3 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-semibold"><Scissors size={16}/> Remover trechos do vídeo</h3>
      <span className="text-xs tabular-nums">Original: {number(scene.mediaSeconds)} s · Editado: {number(length)} s</span>
    </div>
    <p className="text-xs text-slate-500">Mova o cursor na prévia ou na linha do tempo e marque os dois pontos. O trecho será retirado da imagem e do áudio original. As legendas sincronizadas acompanham o corte; a narração independente mantém seus horários.</p>
    <div className="relative h-8 overflow-hidden rounded-md bg-slate-200/70 dark:bg-slate-800" aria-label="Mapa do vídeo original">
      {parts.map(part=><span key={part.start} title={"Mantido: "+number(part.start)+"–"+number(part.end)+" s"} className="absolute inset-y-1 rounded bg-sky-700" style={{left:100*part.start/scene.mediaSeconds+"%",width:100*part.duration/scene.mediaSeconds+"%"}}/>)}
      {cuts.map(cut=><span key={cut.start} title={"Removido: "+number(cut.start)+"–"+number(cut.end)+" s"} className="absolute inset-y-1 rounded bg-red-600/80" style={{left:100*cut.start/scene.mediaSeconds+"%",width:100*(cut.end-cut.start)/scene.mediaSeconds+"%"}}/>)}
    </div>
    <p className="text-xs text-slate-500">Fonte original · azul: mantido · vermelho: removido</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <div>
        <Field label="Início do trecho (s)"><input type="number" min="0" max={length} step=".01" className={input} value={from} placeholder="0" onChange={event=>setFrom(event.target.value)}/></Field>
        <Button secondary className="mt-1 w-full" onClick={()=>setFrom(String(number(Math.min(cursor,length))))}>Marcar início no cursor</Button>
      </div>
      <div>
        <Field label="Fim do trecho (s)"><input type="number" min="0" max={length} step=".01" className={input} value={to} placeholder={String(number(length))} onChange={event=>setTo(event.target.value)}/></Field>
        <Button secondary className="mt-1 w-full" onClick={()=>setTo(String(number(Math.min(cursor,length))))}>Marcar fim no cursor</Button>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button secondary disabled={!valid} onClick={()=>onSeek(begin)}>Ver início</Button>
      <Button secondary disabled={!valid} onClick={()=>onSeek(end)}>Ver fim</Button>
      <Button className="bg-red-700 hover:bg-red-800" disabled={!valid} onClick={cut}><Scissors size={16} className="inline"/> Remover trecho{valid?" ("+number(end-begin)+" s)":""}</Button>
      {canUndo&&<Button secondary onClick={()=>{onChange(undo.before);setUndo(null);onSeek(0);}}><Undo2 size={16} className="inline"/> Desfazer último corte</Button>}
    </div>
    {cuts.length>0&&<div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Trechos removidos · tempo original</strong><Button secondary onClick={()=>restore(null)}>Restaurar todos os trechos</Button></div>
      {cuts.map((cut,index)=><div key={cut.start} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 px-2 py-1 text-sm"><span>{number(cut.start)} – {number(cut.end)} s ({number(cut.end-cut.start)} s)</span><Button secondary onClick={()=>restore(index)}>Restaurar trecho {index+1}</Button></div>)}
      <p className="text-xs text-slate-500">Restaurar o vídeo reposiciona as legendas restantes; textos inteiramente removidos só voltam ao desfazer o último corte durante esta edição. O vídeo original permanece intacto.</p>
    </div>}
  </section>;
}
