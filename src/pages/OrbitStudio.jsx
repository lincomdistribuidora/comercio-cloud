import { useEffect, useRef, useState } from "react";
import { AudioLines, ChevronDown, ChevronUp, Clapperboard, Download, Film, Mic, Play, Plus, Save, Square, Trash2, Upload } from "lucide-react";
import { Button, Card, Field } from "../components/ui";
import { createStudioProject, makeScene, normalizeStudioProject, moveStudioScene, portableStudioProject, formatStudioTime, sceneSeconds, STUDIO_SCENES, MAX_SCENES, MAX_AUDIO_BYTES } from "../domain/orbitStudio";
import { readStudioProject, writeStudioProject } from "../application/orbitStudioStorage";
import { decodeStudioAudio, drawStudioFrame, downloadStudioFile, exportStudioVideo, supportedStudioFormat } from "../application/orbitStudioRender";

const control = "w-full rounded-xl border border-slate-300 bg-surface px-3 py-2 text-sm dark:border-slate-600";
const info = "text-xs leading-relaxed text-slate-600 dark:text-slate-300";
function StudioEditor({ uid }) {
  const [project, setProject] = useState(createStudioProject);
  const [selected, setSelected] = useState("");
  const [voices, setVoices] = useState([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [progress, setProgress] = useState(0);
  const canvas = useRef(null);
  const runtime = useRef({ mounted: false, stream: null, recorder: null, audio: null, url: null, animation: null, controller: null, timer: null, utterance: null });
  const scene = project.scenes.find(item => item.id === selected) || project.scenes[0];
  const index = project.scenes.indexOf(scene);
  const total = project.scenes.reduce((sum, item) => sum + sceneSeconds(item), 0);
  const format = supportedStudioFormat();
  const missing = project.scenes.filter(item => item.narration.trim() && !item.audio).length;
  const ptVoices = voices.filter(voice => /^pt[-_]BR$/i.test(voice.lang));
  const otherPt = voices.filter(voice => /^pt/i.test(voice.lang) && !/^pt[-_]BR$/i.test(voice.lang));
  const chosen = ptVoices.find(voice => voice.voiceURI === project.voice.uri) || otherPt.find(voice => voice.voiceURI === project.voice.uri) || ptVoices.find(voice => voice.localService) || ptVoices[0] || null;
  useEffect(() => {
    const resources = runtime.current; resources.mounted = true;
    let active = true;
    readStudioProject(uid).then(saved => {
      if (active && saved) { const restored=normalizeStudioProject(saved); setProject(restored); setSelected(restored.scenes[0].id); }
    }).catch(() => { if (active) setError("Não foi possível ler o projeto local. Você pode criar um novo e usar a exportação do roteiro."); }).finally(() => { if (active) setReady(true); });
    const synth=globalThis.speechSynthesis;
    const refresh = () => setVoices(synth?.getVoices() || []);
    refresh(); synth?.addEventListener("voiceschanged",refresh);
    return () => {
      active=false; resources.mounted=false; synth?.removeEventListener("voiceschanged",refresh);
      resources.controller?.abort(); synth?.cancel(); resources.audio?.pause();
      if(resources.url)URL.revokeObjectURL(resources.url);
      clearTimeout(resources.timer);cancelAnimationFrame(resources.animation);
      if(resources.recorder?.state==="recording"){resources.recorder.onstop=null;resources.recorder.stop();}
      resources.stream?.getTracks().forEach(track=>track.stop());
    };
  }, [uid]);
  useEffect(() => {
    if (canvas.current && !["preview","export"].includes(busy)) drawStudioFrame(canvas.current,project,scene);
  },[project,scene,busy]);
  function update(change) { setProject(current => ({ ...current, ...change })); setDirty(true); }
  function patchVoice(change) {setProject(current=>({...current,voice:{...current.voice,...change}}));setDirty(true);}
  function patchScene(id, change) {setProject(current=>({...current,scenes:current.scenes.map(item=>item.id===id?{...item,...change}:item)}));setDirty(true);}
  function message(value) {setStatus(value);setError("");}
  function failure(cause) {setError(cause?.message||String(cause));setStatus("");}
  function clearPlayback() {
    const r=runtime.current;r.utterance=null;globalThis.speechSynthesis?.cancel();
    r.audio?.pause();r.audio=null;if(r.url)URL.revokeObjectURL(r.url);r.url=null;
    cancelAnimationFrame(r.animation);
  }
  function stopPlayback() {clearPlayback();setBusy("");}
  function addScene() {
    if(project.scenes.length>=MAX_SCENES)return;
    const item=makeScene();update({scenes:[...project.scenes,item]});setSelected(item.id);
  }
  function removeScene() {
    if(project.scenes.length<=1 || !globalThis.confirm("Remover esta cena e sua narração?"))return;
    const scenes=project.scenes.filter(item=>item.id!==scene.id);update({scenes});setSelected(scenes[Math.max(0,index-1)].id);
  }
  async function save() {
    setBusy("save");try{await writeStudioProject(uid,normalizeStudioProject(project));setDirty(false);message("Projeto e áudios salvos neste navegador.");}catch(cause){failure(cause);}finally{setBusy("");}
  }
  function exportScript() {
    downloadStudioFile(new Blob([JSON.stringify(portableStudioProject(project),null,2)],{type:"application/json"}),"orbita-roteiro.json");message("Roteiro exportado (sem os arquivos de áudio).");
  }
  async function importScript(file) {
    if(!file)return;
    if(!globalThis.confirm("Substituir o roteiro atual? Os áudios vinculados do projeto atual serão removidos."))return;
    try{if(file.size>1024*1024)throw new Error("O roteiro deve ter até 1 MB.");const next=normalizeStudioProject(JSON.parse(await file.text()));setProject(next);setSelected(next.scenes[0].id);setDirty(true);message("Roteiro importado. Vincule os áudios das cenas.");}catch(cause){failure(cause);}
  }
  async function attachAudio(id,file) {
    if(!file?.size || file.size>MAX_AUDIO_BYTES)throw new Error("Escolha um áudio válido de até 25 MB.");
    const context=new AudioContext();
    try{const buffer=await decodeStudioAudio(file,context);if(!runtime.current.mounted)return;patchScene(id,{audio:file,audioName:file.name||"Gravação do microfone",audioSeconds:buffer.duration});}
    finally{await context.close();}
  }
  async function loadAudio(files, matchById = false) {
    if(!files.length)return;setBusy("audio");let count=0;const failures=[];
    for(const file of files){
      const id=!matchById?scene.id:project.scenes.find(item=>file.name.replace(/\.[^.]+$/,"")===item.id)?.id;
      if(!id){failures.push(file.name+": não corresponde a uma cena");continue;}
      try{await attachAudio(id,file);count++;}catch(cause){failures.push(file.name+": "+cause.message);}
    }
    if(runtime.current.mounted){setBusy("");if(failures.length)failure(new Error(count+" áudio(s) vinculado(s). "+failures.join("; ")));else message(count+" áudio(s) vinculado(s).");}
  }
  function speak(onEnd=()=>{}) {
    if(!scene.narration.trim())throw new Error("Escreva a fala do Órbit.");
    if(!chosen)throw new Error("Nenhuma voz pt-BR disponível. Instale uma voz em português no Windows ou escolha uma voz em português disponível.");
    if(!globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance)throw new Error("Síntese de fala indisponível neste navegador.");
    const utterance=new SpeechSynthesisUtterance(scene.narration);utterance.voice=chosen;utterance.lang=chosen.lang;
    utterance.rate=project.voice.rate;utterance.pitch=project.voice.pitch;utterance.volume=project.voice.volume;
    runtime.current.utterance=utterance;
    utterance.onend=()=>{if(runtime.current.utterance===utterance){runtime.current.utterance=null;onEnd();}};
    utterance.onerror=event=>{if(runtime.current.utterance===utterance){runtime.current.utterance=null;failure(new Error("Não foi possível reproduzir a voz: "+event.error));stopPlayback();}};
    speechSynthesis.speak(utterance);
  }
  function playAudio(onEnd=()=>{}) {
    const r=runtime.current;r.url=URL.createObjectURL(scene.audio);const audio=new Audio(r.url);r.audio=audio;audio.volume=project.voice.volume;
    audio.onended=()=>{if(r.audio===audio)onEnd();};
    audio.play().catch(cause=>{if(r.audio===audio){failure(cause);stopPlayback();}});
  }
  function testVoice() {clearPlayback();setError("");setBusy("voice");try{speak(stopPlayback);}catch(cause){failure(cause);stopPlayback();}}
  function preview() {
    clearPlayback();setError("");setBusy("preview");
    try {
      if(scene.audio)playAudio();else if(scene.narration.trim())speak();
      const start=performance.now(), duration=sceneSeconds(scene);const r=runtime.current;
      const frame=now=>{
        const elapsed=(now-start)/1000;
        if(canvas.current)drawStudioFrame(canvas.current,project,scene,elapsed,!!(r.utterance||r.audio&&!r.audio.ended),elapsed/duration);
        if(elapsed<duration || r.utterance)r.animation=requestAnimationFrame(frame);else stopPlayback();
      }; r.animation=requestAnimationFrame(frame);
    } catch(cause){failure(cause);stopPlayback();}
  }
  async function record() {
    if(!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder){failure(new Error("Microfone indisponível neste navegador ou contexto inseguro."));return;}
    setBusy("micPending");setError("");
    const r=runtime.current;
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!r.mounted){stream.getTracks().forEach(track=>track.stop());return;}
      r.stream=stream;
      const recorder=new MediaRecorder(stream);r.recorder=recorder;const chunks=[];const id=scene.id;
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      recorder.onerror=()=>{clearTimeout(r.timer);stream.getTracks().forEach(track=>track.stop());if(r.mounted){failure(new Error("Falha na gravação do microfone."));setBusy("");}};
      recorder.onstop=async()=>{
        clearTimeout(r.timer);stream.getTracks().forEach(track=>track.stop());r.stream=null;r.recorder=null;
        if(!r.mounted)return;
        setBusy("audio");
        try{await attachAudio(id,new File(chunks,"microfone."+ (recorder.mimeType.includes("mp4")?"m4a":"webm"),{type:recorder.mimeType}));if(r.mounted)message("Narração gravada e vinculada.");}catch(cause){if(r.mounted)failure(cause);}finally{if(r.mounted)setBusy("");}
      };
      recorder.start();setBusy("record");r.timer=setTimeout(()=>{if(recorder.state==="recording")recorder.stop();},175000);
    } catch(cause){r.stream?.getTracks().forEach(track=>track.stop());if(r.mounted){failure(cause);setBusy("");}}
  }
  async function exportVideo() {
    clearPlayback();setBusy("export");setProgress(0);setError("");
    const controller=new AbortController();runtime.current.controller=controller;
    try {
      const result=await exportStudioVideo(project,{signal:controller.signal,onProgress:setProgress});
      if(runtime.current.mounted){downloadStudioFile(result.blob,"orbita-video."+result.extension);message("Vídeo "+result.extension.toUpperCase()+" exportado.");}
    } catch(cause){if(runtime.current.mounted){if(cause.name==="AbortError")message("Exportação cancelada.");else failure(cause);}}
    finally{runtime.current.controller=null;if(runtime.current.mounted)setBusy("");}
  }
  if(!ready)return <Card><p role="status">Carregando estúdio local…</p></Card>;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-2xl font-bold"><Clapperboard className="text-brand"/> Estúdio do Órbit</h2><p className="text-sm text-slate-500">Dirija, narre e produza vídeos animados do Órbita.</p></div>
      <Button disabled={!!busy} onClick={save}><Save size={17} className="mr-1 inline"/> Salvar no dispositivo</Button>
    </div>
    <p className={info}>{dirty?"Alterações não salvas — salve antes de sair.":"Projeto local por conta de administrador. Nenhum áudio é enviado ao Firebase."}</p>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
    {status&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{status}</p>}
    <Card title="Projeto">
      <fieldset disabled={!!busy} className="grid gap-3 sm:grid-cols-2">
        <Field label="Título do vídeo"><input className={control} value={project.name} maxLength={100} onChange={event=>update({name:event.target.value})}/></Field>
        <Field label="Empresa / cenário"><input className={control} value={project.company} maxLength={80} onChange={event=>update({company:event.target.value})}/></Field>
        <Field label="Cor do Órbit"><input type="color" value={project.accent} className="h-10 w-full rounded" onChange={event=>update({accent:event.target.value})}/></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={project.captions} onChange={event=>update({captions:event.target.checked})}/> Legendas no vídeo</label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button secondary onClick={exportScript}><Download size={16} className="inline"/> Exportar roteiro JSON</Button>
          <label className="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600"><Upload size={16} className="inline"/> Importar roteiro<input type="file" accept=".json,application/json" className="sr-only" onChange={event=>{const file=event.target.files[0];event.target.value="";void importScript(file);}}/></label>
          <Button secondary onClick={()=>{if(globalThis.confirm("Carregar o exemplo Play Bebidas? Isso substitui o roteiro atual.")){const next=createStudioProject();update(next);setSelected(next.scenes[0].id);}}}>Carregar exemplo Play Bebidas</Button>
        </div>
      </fieldset>
    </Card>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(215px,1fr)_minmax(0,2.5fr)]">
      <Card title="Roteiro por cenas">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500"><span>{project.scenes.length} cenas · {formatStudioTime(total)}</span><Button secondary disabled={!!busy||project.scenes.length>=MAX_SCENES} onClick={addScene}><Plus size={16} className="inline"/> Nova</Button></div>
        <ol className="space-y-2">
          {project.scenes.map((item,i)=><li key={item.id}><button type="button" disabled={!!busy} onClick={()=>setSelected(item.id)} aria-current={item.id===scene.id?"step":undefined} className={"w-full rounded-xl border p-3 text-left "+(item.id===scene.id?"border-cyan-500 bg-cyan-50 dark:bg-cyan-950":"border-slate-200 dark:border-slate-700")}>
            <span className="block truncate text-sm font-semibold">{i+1}. {item.title||"Sem título"}</span>
            <span className="mt-1 block text-xs text-slate-500">{formatStudioTime(sceneSeconds(item))} · {item.audio?"Áudio vinculado":item.narration?"Sem áudio exportável":"Sem narração"}</span>
          </button></li>)}
        </ol>
      </Card>
      <div className="min-w-0 space-y-4">
        <Card title={"Cena "+(index+1)+" · direção"}>
          <canvas ref={canvas} width={1280} height={720} aria-label="Prévia animada da cena, com robô Órbit e conteúdo ilustrativo" className="aspect-video w-full rounded-xl bg-slate-950"/>
          <div className="mt-3 flex flex-wrap gap-2">
            {busy==="preview"||busy==="voice"||busy==="listen"?<Button onClick={stopPlayback}><Square size={16} className="inline"/> Parar</Button>:<Button disabled={!!busy} onClick={preview}><Play size={16} className="inline"/> Prévia animada</Button>}
            <Button secondary disabled={!!busy||index===0} onClick={()=>update({scenes:moveStudioScene(project.scenes,scene.id,-1)})}><ChevronUp size={16} className="inline"/> Subir</Button>
            <Button secondary disabled={!!busy||index===project.scenes.length-1} onClick={()=>update({scenes:moveStudioScene(project.scenes,scene.id,1)})}><ChevronDown size={16} className="inline"/> Descer</Button>
            <Button secondary className="text-red-600" disabled={!!busy||project.scenes.length===1} onClick={removeScene}><Trash2 size={16} className="inline"/> Excluir</Button>
          </div>
          <fieldset disabled={!!busy} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Título da cena"><input className={control} maxLength={100} value={scene.title} onChange={event=>patchScene(scene.id,{title:event.target.value})}/></Field>
            <Field label="Modelo de cena"><select className={control} value={scene.kind} onChange={event=>{const kind=event.target.value;patchScene(scene.id,{kind,visual:STUDIO_SCENES[kind].items.join("\n")});}}>{Object.entries(STUDIO_SCENES).map(([id,model])=><option key={id} value={id}>{model.label}</option>)}</select></Field>
            <div className="sm:col-span-2"><Field label="Fala do Órbit"><textarea rows={4} maxLength={1500} value={scene.narration} className={control} onChange={event=>patchScene(scene.id,{narration:event.target.value})}/></Field></div>
            <div className="sm:col-span-2"><Field label="Conteúdo visual (até 4 linhas)"><textarea rows={4} maxLength={500} value={scene.visual} className={control} onChange={event=>patchScene(scene.id,{visual:event.target.value})}/></Field></div>
            <Field label={"Duração mínima: "+scene.duration+" segundos"}><input type="range" min="2" max="180" step="1" value={scene.duration} onChange={event=>patchScene(scene.id,{duration:Number(event.target.value)})}/></Field>
            <p className={info}>Duração efetiva: {formatStudioTime(sceneSeconds(scene))}. Se o áudio for maior, a cena acompanha a duração do áudio.</p>
          </fieldset>
        </Card>
        <Card title="Direção de voz">
          <p className={info}>Ouça as vozes em português do navegador antes de escolher. Vozes online dependem do fornecedor; a prévia de voz não é capturável pelo exportador.</p>
          <fieldset disabled={!!busy} className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Voz do Órbit"><select className={control} value={chosen?.voiceURI||""} onChange={event=>patchVoice({uri:event.target.value})}>
              {!chosen&&<option value="">Nenhuma voz pt-BR instalada</option>}
              {ptVoices.map(voice=><option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang} {voice.localService?"(local)":"(online)"}</option>)}
              {otherPt.map(voice=><option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang} (alternativa)</option>)}
            </select></Field></div>
            {[["rate","Velocidade",.65,1.4],["pitch","Tom (grave/agudo)",.5,1.6],["volume","Volume",0,1]].map(([key,label,min,max])=><Field key={key} label={label+": "+project.voice[key].toFixed(2)}><input type="range" min={min} max={max} step=".05" value={project.voice[key]} onChange={event=>patchVoice({[key]:Number(event.target.value)})}/></Field>)}
            <Button secondary onClick={()=>patchVoice({rate:1,pitch:1,volume:1})}>Restaurar ajustes</Button>
          </fieldset>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={!!busy||!chosen||!scene.narration.trim()} onClick={testVoice}><AudioLines size={16} className="inline"/> Ouvir voz de teste</Button>
            {busy==="voice"&&<Button secondary onClick={stopPlayback}>Parar voz</Button>}
          </div>
          <hr className="my-4 border-slate-200 dark:border-slate-700"/>
          <h3 className="mb-2 text-sm font-bold">Narração definitiva da cena</h3>
          <p className={info}>Importe um áudio natural (WAV, MP3, M4A ou WebM compatível), produzido por você ou por um sintetizador local, como Piper. Também pode gravar diretamente no microfone. O vídeo usa apenas este áudio, e não a voz de teste.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={"rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600 "+(busy?"opacity-50":"cursor-pointer")}><Upload size={16} className="inline"/> Vincular áudio<input aria-label="Vincular áudio" type="file" accept="audio/*,.wav,.mp3,.m4a,.webm" disabled={!!busy} className="sr-only" onChange={event=>{const files=Array.from(event.target.files);event.target.value="";void loadAudio(files);}}/></label>
            <label className={"rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600 "+(busy?"opacity-50":"cursor-pointer")}><Upload size={16} className="inline"/> Importar WAVs do roteiro<input aria-label="Vincular áudios em lote pelo ID" type="file" multiple accept="audio/*,.wav,.mp3,.m4a,.webm" disabled={!!busy} className="sr-only" onChange={event=>{const files=Array.from(event.target.files);event.target.value="";void loadAudio(files,true);}}/></label>
            {busy==="record"?<Button onClick={()=>runtime.current.recorder?.stop()}><Square size={16} className="inline"/> Parar gravação</Button>:<Button secondary disabled={!!busy} onClick={record}><Mic size={16} className="inline"/> Gravar narração</Button>}
            {scene.audio&&<><Button secondary disabled={!!busy} onClick={()=>{clearPlayback();setBusy("listen");playAudio(stopPlayback);}}><Play size={16} className="inline"/> Ouvir áudio</Button><Button secondary disabled={!!busy} className="text-red-600" onClick={()=>patchScene(scene.id,{audio:null,audioName:"",audioSeconds:0})}>Remover áudio</Button></>}
          </div>
          {scene.audio&&<p className="mt-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{scene.audioName} · {formatStudioTime(scene.audioSeconds)}</p>}
          {busy==="record"&&<p role="status" className="mt-2 text-sm text-red-600">● Gravando microfone… máximo de 175 segundos.</p>}
          <p className={"mt-3 "+info}>Para gerar várias falas offline no Windows: exporte o roteiro JSON, use o script <code>scripts/studio-voice.ps1</code> e importe os WAVs gerados pelo ID da cena. O tom é exclusivo da prévia; o script utiliza voz e velocidade disponíveis no Windows. O volume é aplicado pelo estúdio.</p>
        </Card>
      </div>
    </div>
    <Card title="Exportação do filme">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold">1280 × 720 · 24 fps · {formatStudioTime(total)} · {format?.extension.toUpperCase()||"Indisponível"}</p><p className={info}>{missing?missing+" cena(s) com fala ainda precisam de áudio vinculado.": "Todas as cenas narradas possuem áudio."} Exportação em tempo real; mantenha esta página aberta e visível.</p></div>
        {busy==="export"?<Button secondary onClick={()=>runtime.current.controller?.abort()}>Cancelar exportação</Button>:<Button disabled={!!busy||!format||missing>0} onClick={exportVideo}><Film size={17} className="inline"/> Exportar vídeo</Button>}
      </div>
      {busy==="export"&&<div className="mt-3"><progress max={1} value={progress} className="w-full"/><p role="status" className={info}>{Math.round(progress*100)}% renderizado</p></div>}
      <p className={"mt-3 "+info}>A disponibilidade de MP4 depende do navegador; se sair em WebM, converta para MP4 com FFmpeg. O desenho 2D e as telas são ilustrativos, sem acesso aos dados comerciais reais.</p>
    </Card>
  </div>;
}
export function OrbitStudio({ user }) {
  if(user?.platformAdmin!==true||!user.uid)return null;
  return <StudioEditor key={user.uid} uid={user.uid}/>;
}
