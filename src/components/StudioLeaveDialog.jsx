import { useEffect, useRef } from "react";
import { Button } from "./ui";
export default function StudioLeaveDialog({busy,pending,working,error,onSave,onDiscard,onCancel}){
  const dialog=useRef(null);
  useEffect(()=>{const el=dialog.current;el.showModal();return()=>el.close();},[]);
  const recording=["screenRecord","screenPaused","record"].includes(busy);
  const canLeave=!working&&(!busy||recording||["preview","voice","listen"].includes(busy));
  return <dialog ref={dialog} aria-labelledby="studio-leave-title" onCancel={event=>{event.preventDefault();if(!working)onCancel();}} className="m-auto w-[min(34rem,calc(100%-2rem))] rounded-2xl border border-amber-500/50 bg-surface p-5 text-ink shadow-2xl backdrop:bg-black/60">
    <h3 id="studio-leave-title" className="text-lg font-bold">Salvar antes de continuar?</h3>
    <p className="mt-2 text-sm">{pending.label||"Você está saindo do Estúdio do Órbit."} {recording?"A gravação está em andamento ou pausada. Finalize e salve para preservar o vídeo ou o áudio.":"O projeto pode ter alterações ou uma operação em andamento."}</p>
    <p className="mt-2 text-sm text-slate-500">Salvar conserva roteiro e mídias neste navegador. Descartar mantém somente o último projeto salvo. Você também pode continuar editando.</p>
    {!canLeave&&!working&&<p role="status" className="mt-2 text-sm text-amber-600">Aguarde a operação atual terminar ou volte ao Estúdio.</p>}
    {error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
    {working&&<p role="status" className="mt-3 text-sm">Finalizando e protegendo o projeto…</p>}
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <Button type="button" secondary disabled={working} onClick={onCancel}>Continuar editando</Button>
      <Button type="button" secondary className="text-red-600" disabled={!canLeave} onClick={onDiscard}>Descartar e continuar</Button>
      <Button type="button" disabled={!canLeave} onClick={onSave}>{recording?"Finalizar, salvar e continuar":"Salvar e continuar"}</Button>
    </div>
  </dialog>;
}
