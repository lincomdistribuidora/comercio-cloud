import { useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, ChevronDown, ChevronUp, Clapperboard, Camera, Download, Eraser, Film, ListChecks, Maximize, RotateCcw, RotateCw, Monitor, Pause, WandSparkles, Mic, Play, Plus, Save, Square, Trash2, Upload } from "lucide-react";
import { Button, Card, Field } from "../components/ui";
import StudioTimeline from "../components/StudioTimeline";
import StudioScenePanel from "../components/StudioScenePanel";
import StudioProjectTimeline from "../components/StudioProjectTimeline";
import StudioLeaveDialog from "../components/StudioLeaveDialog";
import StudioDemoEditor from "../components/StudioDemoEditor";
import { makeStudioDemo } from "../domain/studioDemo";
import { normalizeStudioTimeline, sceneVideoSegments, sceneVideoWindow, sceneAudioWindow, remapVideoCues } from "../domain/studioTimeline";
import { prepareStudioTracks, trackSceneLength, talkingAt, transcribeStudioMedia } from "../application/studioTimelineAudio";
import { createStudioProject, createBlankStudioProject, makeScene, normalizeStudioProject, moveStudioScene, removeStudioScenes, portableStudioProject, formatStudioTime, sceneSeconds, STUDIO_SCENES, MAX_SCENES, MAX_AUDIO_BYTES, STUDIO_LAYOUTS, AVATAR_SKINS, studioVoiceFor, sceneNeedsMedia, studioExportScenes, MAX_MEDIA_BYTES } from "../domain/orbitStudio";
import { createStudioDraftSession } from "../application/studioDraftSession";
import { createStudioBackup, importStudioBackup, STUDIO_BACKUP_EXTENSION } from "../application/studioProjectBackup";
import { registerStudioNavigation } from "../application/studioNavigation";
import { decodeStudioAudio, drawStudioFrame, downloadStudioFile, exportStudioVideo, supportedStudioFormat } from "../application/orbitStudioRender";

import { studioMp4Available } from "../application/orbitStudioVideoFile";
import { listNativeStudioVoices, studioVoiceChoices, chooseStudioVoice, matchNativeVoice, generateNativeStudioVoice, studioVoiceSource, studioNarrationSource } from "../application/orbitStudioVoice";
import { createStudioUtterance } from "../application/orbitStudioSpeechCapture";
import { normalizeStudioVoice } from "../application/orbitStudioLoudness";
import { openStudioMedia, studioMediaType, pauseStudioMedia, displayRecordingFormat, mixStudioCapture, captureStudioScreenImage } from "../application/orbitStudioMedia";

import { createStudioCaptureClock, STUDIO_CAPTURE_LIMIT_MS } from "../application/studioCaptureClock";

import { syncStudioVideo } from "../application/studioVideoPlayback";
import { createStudioPreviewTransport } from "../application/studioPreviewTransport";

const control = "w-full rounded-xl border border-slate-300 bg-surface px-3 py-2 text-sm dark:border-slate-600";
const info = "text-xs leading-relaxed text-slate-600 dark:text-slate-300";
function StudioEditor({ uid }) {
  const scenePanelKey = "orbita:studio-scene-panel-collapsed:" + uid;
  const [scenePanelCollapsed,setScenePanelCollapsed] = useState(() => {
    try { return localStorage.getItem(scenePanelKey) === "true"; }
    catch { return false; }
  });
  useEffect(()=>{
    try { localStorage.setItem(scenePanelKey,String(scenePanelCollapsed)); }
    catch { /* Keep the current choice when browser storage is unavailable. */ }
  },[scenePanelKey,scenePanelCollapsed]);
  const [draftStatus,setDraftStatus]=useState("");
  const [draftSession]=useState(()=>createStudioDraftSession(uid,createStudioProject(),setDraftStatus));
  const [project, setProject] = useState(()=>draftSession.project());
  const [pendingLeave,setPendingLeave]=useState(null);
  const [leaveWorking,setLeaveWorking]=useState(false);
  const [leaveError,setLeaveError]=useState("");
  const editorLayout=useRef(null);
  const [selected, setSelected] = useState("");
  const [excludedScenes,setExcludedScenes]=useState([]);
  const [exportFeedback,setExportFeedback]=useState(null);
  const [exportWarning,setExportWarning]=useState("");
  const [voices, setVoices] = useState([]);
  const [nativeVoices,setNativeVoices]=useState([]);
  const [voiceLoading,setVoiceLoading]=useState(import.meta.env.DEV);
  const [voiceError,setVoiceError]=useState("");
  const [voiceRefresh,setVoiceRefresh]=useState(0);
  const [renderPhase,setRenderPhase]=useState("");
  const [mp4Ready,setMp4Ready]=useState(false);
  const [mp4Refresh,setMp4Refresh]=useState(0);
  const [mp4Checking,setMp4Checking]=useState(import.meta.env.DEV);
  const [outputFormat,setOutputFormat]=useState("webm");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [progress, setProgress] = useState(0);
  const [captureElapsed,setCaptureElapsed]=useState(0);
  const screenRecording=busy==="screenRecord"||busy==="screenPaused";
  const [captureMic,setCaptureMic]=useState(true);
  const [captureSystem,setCaptureSystem]=useState(false);
  const [mediaLoad, setMediaLoad] = useState(null);
  const mediaResource=useRef(null);
  const canvas = useRef(null);
  const previewContainer=useRef(null);
  const [previewInfo,setPreviewInfo]=useState({sceneId:"",position:0,duration:0,phase:"idle"});
  const runtime = useRef({ mounted: false, stream: null, recorder: null, audio: null, url: null, animation: null, controller: null, timer: null, utterance: null });
  const scene = project.scenes.find(item => item.id === selected) || project.scenes[0];
  const index = project.scenes.indexOf(scene);
  const previewActive=busy==="preview";
  const previewDuration=scene?Math.max(sceneSeconds(scene),previewActive&&previewInfo.sceneId===scene.id?previewInfo.duration:0):0;
  const previewPosition=scene&&previewInfo.sceneId===scene.id?Math.min(previewDuration,previewInfo.position):0;
  const previewPhase=previewActive?previewInfo.phase:"idle";
  const total = project.scenes.reduce((sum, item) => sum + sceneSeconds(item), 0);
  const format = supportedStudioFormat();
  
  const missingMedia=project.scenes.filter(sceneNeedsMedia).length;
  const exportSelection=studioExportScenes(project.scenes,excludedScenes,"selection");
  const selectionSeconds=exportSelection.reduce((sum,item)=>sum+sceneSeconds(item),0);
  const selectedMissing=exportSelection.filter(sceneNeedsMedia);
  const exportDisabled=!!busy||!project.scenes.length||!format||voiceLoading||mp4Checking;
  const voiceSettings=studioVoiceFor(project,scene);
  const speakerName=scene?.speaker==="owner"?project.ownerName:"Órbit";
  const choices=studioVoiceChoices(voices,nativeVoices);
  const chosen=chooseStudioVoice(voiceSettings,choices);
  const nativeChoice=matchNativeVoice(chosen,nativeVoices);
  const source=studioVoiceSource(chosen,nativeVoices);
  const kokoroReady=nativeVoices.some(voice=>voice.engine==="kokoro");
  const kokoroSelected=nativeChoice?.engine==="kokoro";
  const windowsChoices=choices.filter(voice=>voice.engine!=="kokoro");
  const kokoroChoices=choices.filter(voice=>voice.engine==="kokoro");
  const sources=project.scenes.map(item=>studioNarrationSource(project,item,choices,nativeVoices));
  const nativeCount=sources.filter(value=>value==="native").length;
  const customCount=sources.filter(value=>value==="custom").length;
  const unavailableCount=sources.filter(value=>value==="unavailable").length;
  const substituteVoices=[["Órbit",project.voice],[project.ownerName,project.ownerVoice]].flatMap(([name,settings])=>{
    const voice=chooseStudioVoice(settings,choices);
    return settings?.uri&&voice&&settings.uri!==voice.voiceURI&&matchNativeVoice(voice,nativeVoices)?[name+": "+voice.name]:[];
  });
  useEffect(()=>{
    const controller=new AbortController();
    if(!import.meta.env.DEV)return ()=>controller.abort();
    studioMp4Available(controller.signal).then(value=>{if(!controller.signal.aborted){setMp4Ready(value);setOutputFormat(value?"mp4":"webm");}}).catch(()=>{if(!controller.signal.aborted){setMp4Ready(false);setOutputFormat("webm");}}).finally(()=>{if(!controller.signal.aborted)setMp4Checking(false);});
    return ()=>controller.abort();
  },[mp4Refresh]);
  useEffect(()=>{
    const controller=new AbortController();
    if(!import.meta.env.DEV)return ()=>controller.abort();
    listNativeStudioVoices(controller.signal).then(result=>{if(!controller.signal.aborted){setNativeVoices(result);setVoiceError(result.length?"":"Nenhuma voz local portuguesa foi encontrada. Confira a instalação do Windows ou Kokoro.");}}).catch(cause=>{if(!controller.signal.aborted){setNativeVoices([]);setVoiceError(cause.message);}}).finally(()=>{if(!controller.signal.aborted)setVoiceLoading(false);});
    return ()=>controller.abort();
  },[voiceRefresh]);
  useEffect(() => {
    const resources = runtime.current; resources.mounted = true;
    let active = true;
    draftSession.load().then(({project:restored,recovered}) => {
      if (active) { setProject(restored); setDirty(recovered); setExcludedScenes([]); setSelected(restored.scenes[0]?.id || ""); if(recovered)setStatus("Rascunho recuperado automaticamente, incluindo as mídias já protegidas."); }
    }).catch(() => { if (active) setError("Não foi possível ler o projeto local. Você pode criar um novo e usar a exportação do roteiro."); }).finally(() => { if (active) setReady(true); });
    const synth=globalThis.speechSynthesis;
    const refresh = () => setVoices(synth?.getVoices() || []);
    refresh(); synth?.addEventListener("voiceschanged",refresh);
    return () => {
      active=false; resources.mounted=false; draftSession.dispose(); synth?.removeEventListener("voiceschanged",refresh);
      resources.previewTransport?.dispose(); resources.controller?.abort(); resources.voiceController?.abort(); resources.photoController?.abort(); synth?.cancel(); resources.audio?.pause();
      if(resources.url)URL.revokeObjectURL(resources.url);
      clearTimeout(resources.timer);cancelAnimationFrame(resources.animation);
      resources.captureClock?.finish();
      if(resources.recorder&&resources.recorder.state!=="inactive"){resources.recorder.onstop=null;resources.recorder.stop();}
      resources.captureDispose?.();
      resources.stream?.getTracks().forEach(track=>track.stop());
      if(resources.timelineContext?.state!=="closed")void resources.timelineContext?.close().catch(()=>{});
    };
  }, [draftSession]);
  useEffect(()=>{
    if(!screenRecording)return;
    const timer=setInterval(()=>{
      const clock=runtime.current.captureClock;
      if(clock)setCaptureElapsed(clock.elapsed()/1000);
    },250);
    return ()=>clearInterval(timer);
  },[screenRecording]);
  useEffect(()=>{
    if(!ready)return;
    const unregister=registerStudioNavigation({
      blocked:()=>!runtime.current.leaveApproved&&(draftSession.isDirty()||!!busy),
      prompt:action=>{setLeaveError("");setPendingLeave(current=>current||{action});}
    });
    const checkpoint=()=>{void draftSession.checkpoint().catch(()=>{});};
    window.addEventListener("pagehide",checkpoint);
    document.addEventListener("visibilitychange",checkpoint);
    return ()=>{unregister();window.removeEventListener("pagehide",checkpoint);document.removeEventListener("visibilitychange",checkpoint);};
  },[ready,busy,draftSession]);
  useEffect(()=>{
    if(!ready)return;
    const layout=editorLayout.current,header=document.querySelector(".orbita-workspace-header");
    if(!layout)return;
    const measure=()=>layout.style.setProperty("--studio-sticky-top",((header&&getComputedStyle(header).position==="sticky"?header.getBoundingClientRect().height:0)+12)+"px");
    measure();
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
    if(header)observer?.observe(header);
    window.addEventListener("resize",measure);
    return()=>{observer?.disconnect();window.removeEventListener("resize",measure);};
  },[ready]);
  const sceneMedia=scene?.media, sceneMediaType=scene?.mediaType, sceneMediaSeconds=scene?.mediaSeconds, sceneLayout=scene?.layout;
  const mediaRequest=useMemo(()=>({blob:sceneMedia,type:sceneMediaType,seconds:sceneMediaSeconds,layout:sceneLayout}),[sceneMedia,sceneMediaType,sceneMediaSeconds,sceneLayout]);
  const mediaReady=mediaLoad?.request===mediaRequest&&mediaLoad.ready;
  const mediaError=mediaLoad?.request===mediaRequest?mediaLoad.error:"";
  useEffect(()=>{
    let active=true, resource;
    mediaResource.current=null;
    if(mediaRequest.blob&&STUDIO_LAYOUTS[mediaRequest.layout]?.requiresMedia){
      openStudioMedia(mediaRequest.blob,mediaRequest.type,mediaRequest.seconds).then(result=>{
        if(!active){result.dispose();return;}resource=result;mediaResource.current=result;
        setMediaLoad({request:mediaRequest,ready:true,error:""});
      }).catch(cause=>{if(active)setMediaLoad({request:mediaRequest,ready:false,error:cause.message});});
    }
    return ()=>{active=false;resource?.dispose();if(mediaResource.current===resource)mediaResource.current=null;};
  },[mediaRequest]);
  useEffect(() => {
    if(!scene||!canvas.current||["preview","export"].includes(busy))return;
    const resource=mediaResource.current,at=previewPosition;
    const draw=()=>{if(canvas.current)drawStudioFrame(canvas.current,project,scene,at,false,at/Math.max(1,sceneSeconds(scene)),resource);};
    if(resource?.type==="video"){
      syncStudioVideo(resource,sceneVideoSegments(scene,resource.seconds),at,false,{index:-1});
      if(resource.element.seeking){
        resource.element.addEventListener("seeked",draw,{once:true});
        return ()=>resource.element.removeEventListener("seeked",draw);
      }
    }
    draw();
  },[project,scene,busy,mediaReady,ready,previewPosition]);
  function edit(transform,immediate=false){setProject(draftSession.edit(transform,immediate));setDirty(true);}
  function update(change) { edit(current=>({...current,...change})); }
  function patchVoice(change) {const key=scene.speaker==="owner"?"ownerVoice":"voice";edit(current=>({...current,[key]:{...studioVoiceFor(current,scene),...change}}));}
  function patchScene(id, change) {edit(current=>({...current,scenes:current.scenes.map(item=>item.id===id?{...item,...change}:item)}),change.media instanceof Blob||change.audio instanceof Blob);}
  function message(value) {setStatus(value);setError("");}
  function failure(cause) {setError(cause?.message||String(cause));setStatus("");}
  function clearPlayback(reset=true) {
    const r=runtime.current;r.previewTransport?.dispose();r.previewTransport=null;r.previewBrowserVoice=false;r.utterance=null;globalThis.speechSynthesis?.cancel();
    r.audio?.pause();r.audio=null;if(r.url)URL.revokeObjectURL(r.url);r.url=null;
    if(r.timelineContext?.state!=="closed")void r.timelineContext?.close().catch(()=>{});r.timelineContext=null;
    cancelAnimationFrame(r.animation);pauseStudioMedia(mediaResource.current,reset);
  }
  function stopPlayback() {runtime.current.voiceController?.abort();runtime.current.voiceController=null;clearPlayback();setPreviewInfo({sceneId:scene?.id||"",position:0,duration:0,phase:"idle"});setBusy("");}
  function addScene(video=false) {
    if(busy || project.scenes.length>=MAX_SCENES)return;
    const item={...makeScene(),...(video===true?{layout:"screen",timeline:normalizeStudioTimeline({mode:"none"}),title:"Novo clipe"}:video==="generated"?{layout:"generatedScreen",demo:makeStudioDemo(),duration:2,title:"Demonstração gerada",timeline:normalizeStudioTimeline()}:{})};
    update({scenes:[...project.scenes,item]});setSelected(item.id);setExportFeedback(null);setExportWarning("");
  }
  function chooseLayout(layout) {
    patchScene(scene.id,{layout,...(STUDIO_LAYOUTS[layout]?.generated&&!scene.demo?{demo:makeStudioDemo()}: {})});
  }
  function previewDemoStep(seconds) {
    const details=canvas.current?.closest("details");
    if(details&&!details.open)details.open=true;
    seekTimeline(seconds);
    canvas.current?.scrollIntoView({behavior:"smooth",block:"center"});
  }
  async function fullscreenPreview() {
    try{
      if(!previewContainer.current?.requestFullscreen)throw new Error("Tela cheia indisponível neste navegador.");
      await previewContainer.current.requestFullscreen();
    }catch(cause){failure(cause);}
  }
  function setSceneIncluded(id,checked) {
    setExcludedScenes(current=>checked?current.filter(value=>value!==id):[...new Set([...current,id])]);
  }
  function deleteScenes(ids, action="seleção") {
    if(busy)return;
    const next=removeStudioScenes(project.scenes,ids,scene?.id,excludedScenes);
    if(!next.removedCount)return;
    const prompt=action==="roteiro"?"Limpar todo o roteiro ("+next.removedCount+" cenas)?":
      next.removedCount===1?"Excluir a cena "+(project.scenes.findIndex(item=>ids.includes(item.id))+1)+"?":"Excluir "+next.removedCount+" cenas selecionadas?";
    if(!globalThis.confirm(prompt+" Os áudios, capturas e legendas vinculados às cenas removidas sairão deste projeto. Esta alteração só substituirá o projeto salvo quando você clicar em Salvar no dispositivo."))return;
    clearPlayback();update({scenes:next.scenes});setSelected(next.selectedId);setExcludedScenes(next.excludedIds);
    setExportFeedback(null);setExportWarning("");
    message(next.scenes.length ? next.removedCount+" cena(s) excluída(s) do roteiro." : "Roteiro vazio. Adicione suas próprias cenas ou carregue o modelo.");
  }
  function removeScene(id=scene?.id) { if(id)deleteScenes([id]); }
  function removeSelectedScenes() { deleteScenes(exportSelection.map(item=>item.id)); }
  function clearScript() { deleteScenes(project.scenes.map(item=>item.id),"roteiro"); }
  function replaceProject(next, statusMessage) {
    clearPlayback();edit(()=>next,true);setExcludedScenes([]);setSelected(next.scenes[0]?.id || "");
    setExportFeedback(null);setExportWarning("");message(statusMessage);
  }
  function requestReplacement(action,label){
    if(draftSession.isDirty()){setLeaveError("");setPendingLeave({action,label});}
    else if(globalThis.confirm(label))action();
  }
  function startBlankProject() {
    if(busy)return;
    requestReplacement(()=>replaceProject(createBlankStudioProject(),"Projeto em branco pronto para suas próprias cenas."),"Começar um projeto em branco? Isso substitui o roteiro, as configurações e as mídias do projeto em edição.");
  }
  function clearSceneText() {
    if(!scene || busy || !globalThis.confirm("Limpar o título, o texto visual, a narração escrita e as legendas da cena atual? As mídias vinculadas, os cortes e os volumes serão mantidos."))return;
    patchScene(scene.id,{kind:"custom",title:"",visual:"",narration:"",...(scene.timeline?{timeline:normalizeStudioTimeline({...scene.timeline,cues:[]})}:{})});
    message("Textos da cena limpos. As mídias vinculadas foram preservadas.");
  }
  async function save() {
    setBusy("save");
    try{await draftSession.save();setDirty(draftSession.isDirty());message("Projeto, capturas e áudios salvos neste navegador.");return true;}
    catch(cause){failure(cause);return false;}finally{setBusy("");}
  }
  async function finishLeave(keep){
    if(leaveWorking||!pendingLeave)return;
    setLeaveWorking(true);setLeaveError("");
    try{
      const r=runtime.current;
      if(["preview","voice","listen"].includes(busy))stopPlayback();
      if(["screenRecord","screenPaused","record"].includes(busy)){
        if(keep){
          const done=r.recordingDone;
          if(!done)throw new Error("Não foi possível finalizar a gravação. Continue no Estúdio e tente novamente.");
          if(r.recorder&&r.recorder.state!=="inactive"){if(r.stopCapture)r.stopCapture();else r.recorder.stop();}
          if(!await done)throw new Error("A gravação não foi vinculada. Confira a mensagem no Estúdio antes de sair.");
        }else if(r.recorder&&r.recorder.state!=="inactive"){
          r.recorder.onstop=null;r.captureClock?.finish();r.recorder.stop();clearTimeout(r.timer);
          r.captureClock=null;r.stopCapture=null;
          r.captureDispose?.();r.stream?.getTracks().forEach(track=>track.stop());r.captureDispose=null;r.stream=null;r.recorder=null;setBusy("");
        }
      }
      if(keep){if(!await save())throw new Error("Não foi possível salvar. O projeto continua aberto; libere espaço ou exporte o backup completo.");}
      else{await draftSession.discard();setDirty(false);}
      const action=pendingLeave.action;
      setPendingLeave(null);
      if(!pendingLeave.label){runtime.current.leaveApproved=true;setTimeout(()=>{runtime.current.leaveApproved=false;},1000);}
      action();
    }catch(cause){setLeaveError(cause.message||String(cause));}
    finally{setLeaveWorking(false);}
  }
  function exportScript() {
    downloadStudioFile(new Blob([JSON.stringify(portableStudioProject(project),null,2)],{type:"application/json"}),"orbita-roteiro.json");message("Roteiro JSON exportado (somente texto e configurações). Para levar as mídias, exporte o backup completo.");
  }
  function exportBackup(){
    try{const blob=createStudioBackup(draftSession.project());downloadStudioFile(blob,"orbita-projeto-"+new Date().toISOString().slice(0,10)+STUDIO_BACKUP_EXTENSION);message("Backup completo preparado com roteiro e mídias. Confira o arquivo nos downloads antes de apagar o projeto.");}
    catch(cause){failure(cause);}
  }
  async function importScript(file) {
    if(!file)return;
    setBusy("import");
    try{
      const json=/\.json$/i.test(file.name);
      if(json&&file.size>1024*1024)throw new Error("O roteiro JSON deve ter até 1 MB.");
      const next=json?normalizeStudioProject(JSON.parse(await file.text())):await importStudioBackup(file);
      requestReplacement(()=>replaceProject(next,json?"Roteiro JSON importado. Vincule as mídias das cenas.":"Backup completo restaurado, incluindo capturas e áudios."),"Importar este projeto e substituir o roteiro em edição?");
    }catch(cause){failure(cause);}finally{setBusy("");}
  }
  async function attachAudio(id,file) {
    if(!file?.size || file.size>MAX_AUDIO_BYTES)throw new Error("Escolha um áudio válido de até 25 MB.");
    const context=new AudioContext();
    try{const buffer=await decodeStudioAudio(file,context);if(!runtime.current.mounted)return;const previous=project.scenes.find(item=>item.id===id);
      patchScene(id,{audio:file,audioName:file.name||"Gravação do microfone",audioSeconds:buffer.duration,...(previous?.timeline?{timeline:normalizeStudioTimeline({...previous.timeline,mode:"scene",audioIn:0,audioOut:null})}:{})});}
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
  async function attachMedia(file, id=scene.id, knownSeconds=0, capturedAudio=null) {
    if(!file)return;
    setBusy("media");setError("");
    try {
      const type=studioMediaType(file), resource=await openStudioMedia(file,type,knownSeconds);
      const seconds=resource.seconds;resource.dispose();
      if(runtime.current.mounted){
        const previous=project.scenes.find(item=>item.id===id);
        const timeline=normalizeStudioTimeline({...previous?.timeline,videoIn:0,videoOut:null,videoCuts:[],...(capturedAudio!==null?{originalAudio:capturedAudio,mode:"none",cues:[]}: {originalAudio:false})});
        patchScene(id,{media:file,mediaType:type,mediaName:file.name||"Captura do sistema",mediaSeconds:seconds,timeline,...(capturedAudio!==null?{duration:Math.max(2,seconds)}:{})});
        message(type==="image"?"Foto vinculada à cena. Revise as legendas e informações sensíveis antes de publicar.":"Captura vinculada à cena. Revise se há informações sensíveis antes de publicar.");return true;
      }
    }catch(cause){if(runtime.current.mounted){failure(cause);if(capturedAudio!==null&&file.size)downloadStudioFile(file,file.name);}}
    finally{if(runtime.current.mounted)setBusy("");}
  }
  function confirmCaptureReplacement() {
    return !scene.media||globalThis.confirm("Substituir a captura vinculada nesta cena? O último projeto salvo e os backups existentes permanecem disponíveis.");
  }
  async function capturePhoto() {
    if(busy||!confirmCaptureReplacement())return;
    const r=runtime.current,id=scene.id;
    const controller=new AbortController();r.photoController=controller;
    setBusy("photoPending");setError("");
    try{
      const photo=await captureStudioScreenImage({signal:controller.signal});
      if(r.mounted&&!controller.signal.aborted)await attachMedia(photo,id);
    }catch(cause){if(r.mounted&&!controller.signal.aborted)failure(cause);}
    finally{if(r.photoController===controller)r.photoController=null;if(r.mounted)setBusy("");}
  }
  function toggleScreenCapture() {
    const r=runtime.current,recorder=r.recorder,clock=r.captureClock;
    if(!recorder||!clock)return;
    try{
      if(recorder.state==="recording"){
        recorder.pause();clock.pause();setCaptureElapsed(clock.elapsed()/1000);setBusy("screenPaused");
      }else if(recorder.state==="paused"){
        recorder.resume();clock.resume();setBusy("screenRecord");
      }
    }catch(cause){failure(cause);}
  }
  async function recordScreen() {
    if(busy||!confirmCaptureReplacement())return;
    const mime=displayRecordingFormat();
    if(!navigator.mediaDevices?.getDisplayMedia||!mime){failure(new Error("Captura de tela indisponível. Use Chrome/Edge atualizado ou importe uma gravação."));return;}
    setBusy("screenPending");setError("");
    const r=runtime.current;
    let display,mic,mixed;
    try {
      display=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:24,max:30}},audio:captureSystem});
      if(!r.mounted){display.getTracks().forEach(track=>track.stop());return;}
      if(captureMic)mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!r.mounted||display.getVideoTracks()[0]?.readyState!=="live"){display.getTracks().forEach(track=>track.stop());mic?.getTracks().forEach(track=>track.stop());if(r.mounted)throw new Error("A janela deixou de ser compartilhada.");return;}
      mixed=await mixStudioCapture(display,mic);const stream=mixed.stream;
      if(!r.mounted){mixed.dispose();return;}
      r.stream=stream;r.captureDispose=mixed.dispose;
      const hasAudio=stream.getAudioTracks().length>0;
      if((captureSystem||captureMic)&&!hasAudio)throw new Error("Nenhuma faixa de áudio foi autorizada. Selecione o microfone ou compartilhe uma aba com áudio.");
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});r.recorder=recorder;
      let finish; r.recordingDone=new Promise(resolve=>{finish=resolve;});
      const chunks=[];let bytes=0,oversized=false;
      const id=scene.id;
      const clock=createStudioCaptureClock({onLimit:()=>stop()});
      const stop=()=>{clock.finish();if(recorder.state!=="inactive")recorder.stop();};
      r.captureClock=clock;r.stopCapture=stop;
      stream.getVideoTracks()[0]?.addEventListener("ended",stop,{once:true});
      recorder.ondataavailable=event=>{bytes+=event.data.size;if(bytes>MAX_MEDIA_BYTES){oversized=true;stop();return;}if(event.data.size)chunks.push(event.data);};
      const cleanup=()=>{clock.finish();mixed.dispose();r.captureDispose=null;r.stream=null;r.recorder=null;r.captureClock=null;r.stopCapture=null;};
      recorder.onerror=()=>{recorder.onstop=null;cleanup();finish(false);if(r.mounted){failure(new Error("Falha na gravação da tela."));setBusy("");}};
      recorder.onstop=()=>{
        const seconds=clock.finish();cleanup();if(!r.mounted){finish(false);return;}
        if(oversized){failure(new Error("Captura excedeu 100 MB. Grave um trecho menor."));setBusy("");finish(false);return;}
        const type=recorder.mimeType||mime;
        if(!chunks.length){failure(new Error("O navegador não gerou dados para a captura. Confira o compartilhamento e as fontes de áudio; o projeto anterior foi preservado."));setBusy("");finish(false);return;}
        void attachMedia(new File(chunks,"captura-orbita."+(type.includes("mp4")?"mp4":"webm"),{type}),id,seconds,hasAudio).then(value=>finish(value===true),()=>finish(false));
      };
      recorder.start(500);clock.resume();setCaptureElapsed(0);setBusy("screenRecord");
      message("Gravação iniciada"+(hasAudio?" com áudio.":".")+(captureSystem&&!display.getAudioTracks().length?" O navegador não compartilhou áudio da janela; somente o microfone foi gravado.":" Opere a janela compartilhada e volte para finalizar."));
    }catch(cause){r.captureClock?.finish();r.captureClock=null;r.stopCapture=null;r.recorder=null;mixed?.dispose();display?.getTracks().forEach(track=>track.stop());mic?.getTracks().forEach(track=>track.stop());r.captureDispose=null;r.stream=null;if(r.mounted){failure(cause);setBusy("");}}
  }
  function seekTimeline(seconds) {
    if(!scene)return;
    const r=runtime.current,transport=r.previewTransport;
    if(previewActive&&transport){
      if(r.previewBrowserVoice){r.previewBrowserVoice=false;r.utterance=null;globalThis.speechSynthesis?.cancel();message("A voz do navegador não permite buscar trechos. Use uma voz local ou áudio vinculado para navegar com narração.");}
      transport.seek(seconds);
      if(r.previewTransport===transport)setPreviewInfo({sceneId:scene.id,position:transport.current(),duration:transport.duration,phase:transport.isPlaying()?"playing":"paused"});
      return;
    }
    if(busy)return;
    setPreviewInfo({sceneId:scene.id,position:Math.max(0,Math.min(sceneSeconds(scene),seconds)),duration:sceneSeconds(scene),phase:"idle"});
  }
  async function transcribe(kind) {
    const isVideo=kind==="video";
    const blob=isVideo?scene.media:scene.audio;
    if(!blob)return failure(new Error("Vincule uma gravação de vídeo ou áudio."));
    if(scene.timeline?.cues.length&&!globalThis.confirm("Substituir as legendas desta cena pela transcrição?"))return;
    const controller=new AbortController();runtime.current.voiceController=controller;
    setBusy("transcribe");setError("");setStatus("");
    try{
      const result=await transcribeStudioMedia(blob,controller.signal);
      if(controller.signal.aborted)return;
      const t=normalizeStudioTimeline(scene.timeline);
      const window=isVideo?sceneVideoWindow(scene):sceneAudioWindow(scene);
      const offset=isVideo?0:t.audioOffset;
      const sourceCues=normalizeStudioTimeline({cues:result.cues}).cues;
      const cues=isVideo?remapVideoCues(sourceCues.filter(cue=>cue.start<scene.mediaSeconds),[{start:0,end:scene.mediaSeconds,offset:0,duration:scene.mediaSeconds}],sceneVideoSegments(scene))
        :sourceCues.filter(cue=>cue.end>window.start&&cue.start<window.end).map(cue=>({...cue,start:Math.max(0,cue.start-window.start)+offset,end:Math.min(window.end,cue.end)-window.start+offset}));
      if(!cues.length)throw new Error("Nenhuma fala detectada no intervalo selecionado.");
      patchScene(scene.id,{timeline:normalizeStudioTimeline({...t,cues})});
      message("Transcrição pronta. Revise o texto e os horários; depois selecione Substituir voz original.");
    }catch(cause){if(!controller.signal.aborted&&runtime.current.mounted)failure(cause);}
    finally{if(runtime.current.voiceController===controller)runtime.current.voiceController=null;if(runtime.current.mounted)setBusy("");}
  }
  function speak(onEnd=()=>{}) {
    if(!scene.narration.trim())throw new Error("Escreva a fala do personagem.");
    if(!chosen)throw new Error("Nenhuma voz pt-BR disponível. Instale ou escolha uma voz em português (Windows ou Kokoro).");
    if(!globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance)throw new Error("Síntese de fala indisponível neste navegador.");
    const utterance=createStudioUtterance(scene.narration,chosen,voiceSettings);
    runtime.current.utterance=utterance;
    utterance.onend=()=>{if(runtime.current.utterance===utterance){runtime.current.utterance=null;onEnd();}};
    utterance.onerror=event=>{if(runtime.current.utterance===utterance){runtime.current.utterance=null;failure(new Error("Não foi possível reproduzir a voz: "+event.error));stopPlayback();}};
    speechSynthesis.speak(utterance);
  }
  function playAudio(onEnd=()=>{},blob=scene.audio) {
    const r=runtime.current;r.url=URL.createObjectURL(blob);const audio=new Audio(r.url);r.audio=audio;audio.volume=voiceSettings.volume;
    audio.onended=()=>{if(r.audio===audio)onEnd();};
    audio.play().catch(cause=>{if(r.audio===audio){failure(cause);stopPlayback();}});
  }
  async function prepareAutomaticVoice(item,voice,signal){
    const raw=await generateNativeStudioVoice(project,item,voice,nativeVoices,signal);
    if(signal?.aborted)throw new DOMException("Cancelado.","AbortError");
    return normalizeStudioVoice(raw);
  }
  async function testVoice() {
    clearPlayback();setError("");setBusy("voice");
    const controller=new AbortController();runtime.current.voiceController=controller;
    try{
      if(source==="native"){
        const blob=await prepareAutomaticVoice(scene,chosen,controller.signal);
        if(controller.signal.aborted)return;
        playAudio(stopPlayback,blob);
      }else speak(stopPlayback);
    }catch(cause){if(!controller.signal.aborted&&runtime.current.mounted){failure(cause);stopPlayback();}}
  }
  function togglePreview(){
    const r=runtime.current,transport=r.previewTransport;
    if(!transport)return;
    if(transport.isPlaying()){
      transport.pause();
      if(r.previewBrowserVoice)globalThis.speechSynthesis?.pause();
    }else{
      if(r.previewBrowserVoice)globalThis.speechSynthesis?.resume();
      transport.play();
    }
  }
  async function preview() {
    if(!scene)return;
    clearPlayback();setError("");setBusy("preview");
    const r=runtime.current,controller=new AbortController();r.voiceController=controller;
    const initial=previewPosition>=previewDuration-.001?0:previewPosition;
    setPreviewInfo({sceneId:scene.id,position:initial,duration:previewDuration,phase:"preparing"});
    try{
      const context=new AudioContext();r.timelineContext=context;
      await context.resume();
      const browserVoice=source!=="native"&&!scene.audio&&(!scene.timeline||scene.timeline.mode==="scene")&&!!scene.narration.trim();
      const audioScene=browserVoice?{...scene,narration:""}:scene;
      const tracks=await prepareStudioTracks(audioScene,project,context,(item,signal)=>prepareAutomaticVoice(item,chosen,signal),controller.signal);
      if(controller.signal.aborted)return;
      const resource=mediaResource.current,parts=sceneVideoSegments(scene,resource?.seconds||0);
      if(resource?.type==="video"&&!parts.length)throw new Error("Mantenha pelo menos um trecho do vídeo na cena.");
      const duration=trackSceneLength(scene,tracks,resource?.seconds||0);
      const videoState={index:-1,playing:false};
      let lastPosition=-Infinity,lastPhase="";
      const draw=(at,playing)=>{
        if(controller.signal.aborted)return;
        syncStudioVideo(resource,parts,at,playing,videoState,cause=>{if(!controller.signal.aborted){failure(cause);stopPlayback();}});
        const paint=()=>{if(canvas.current&&!controller.signal.aborted)drawStudioFrame(canvas.current,project,{...scene,duration},at,talkingAt(tracks,at)||!!r.utterance,at/duration,resource);};
        if(!playing&&resource?.type==="video"&&resource.element.seeking){
          // Only paint the latest requested position after the decoder finishes seeking.
          const token=r.previewSeekToken=(r.previewSeekToken||0)+1;
          resource.element.addEventListener("seeked",()=>{if(r.previewSeekToken===token)paint();},{once:true});
        }else{r.previewSeekToken=(r.previewSeekToken||0)+1;paint();}
        const phase=playing?"playing":"paused";
        if(phase!==lastPhase||!playing||Math.abs(at-lastPosition)>=.1){
          lastPhase=phase;lastPosition=at;
          setPreviewInfo({sceneId:scene.id,position:at,duration,phase});
        }
      };
      const transport=createStudioPreviewTransport({context,tracks,duration,onFrame:draw,onEnd:()=>{
        controller.abort();r.voiceController=null;clearPlayback(false);
        setPreviewInfo({sceneId:scene.id,position:duration,duration,phase:"idle"});setBusy("");
      }});
      r.previewTransport=transport;
      transport.seek(initial);
      if(browserVoice){
        if(initial<.01&&chosen){r.previewBrowserVoice=true;speak(()=>{r.previewBrowserVoice=false;});}
        else message("Prévia visual: a voz do navegador não permite buscar trechos. Use voz local ou áudio vinculado para navegar com narração.");
      }
      transport.play();
    }catch(cause){if(!controller.signal.aborted&&r.mounted){failure(cause);stopPlayback();}}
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
      let finish; r.recordingDone=new Promise(resolve=>{finish=resolve;});
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      recorder.onerror=()=>{finish(false);clearTimeout(r.timer);stream.getTracks().forEach(track=>track.stop());if(r.mounted){failure(new Error("Falha na gravação do microfone."));setBusy("");}};
      recorder.onstop=async()=>{
        clearTimeout(r.timer);stream.getTracks().forEach(track=>track.stop());r.stream=null;r.recorder=null;
        if(!r.mounted){finish(false);return;}
        setBusy("audio");
        const file=new File(chunks,"microfone."+ (recorder.mimeType.includes("mp4")?"m4a":"webm"),{type:recorder.mimeType});
        try{await attachAudio(id,file);if(r.mounted)message("Narração gravada e vinculada.");finish(true);}catch(cause){finish(false);if(r.mounted){failure(cause);downloadStudioFile(file,file.name);}}finally{if(r.mounted)setBusy("");}
      };
      recorder.start();setBusy("record");r.timer=setTimeout(()=>{if(recorder.state==="recording")recorder.stop();},175000);
    } catch(cause){r.stream?.getTracks().forEach(track=>track.stop());if(r.mounted){failure(cause);setBusy("");}}
  }
  async function exportVideo(scope="all",draft=false) {
    if(runtime.current.controller)return;
    setExportFeedback(null);setExportWarning("");
    const target={...project,scenes:studioExportScenes(project.scenes,excludedScenes,scope,scene?.id)};
    const pending=target.scenes.filter(sceneNeedsMedia);
    const plan=target.scenes.map(item=>({item,source:studioNarrationSource(project,item,choices,nativeVoices)}));
    const unavailable=plan.filter(entry=>entry.source==="unavailable");
    if(!target.scenes.length){setExportFeedback({error:true,text:"Selecione pelo menos uma cena para exportar."});return;}
    if(unavailable.length){setExportFeedback({error:true,text:"Não foi possível preparar a voz em: "+unavailable.map(entry=>entry.item.title).join(", ")+". Atualize ou selecione as vozes locais (Windows ou Kokoro) na seção Direção de voz. Não haverá solicitação de compartilhamento de tela."});return;}
    const warnings=[];
    if(pending.length)warnings.push("O vídeo incluirá as cenas sem captura, exatamente com o quadro reservado da prévia: "+pending.map(item=>item.title).join(", ")+".");
    if(substituteVoices.length)warnings.push("Voz salva indisponível; a prévia e o filme usarão a alternativa local exibida: "+substituteVoices.join("; ")+".");
    setExportWarning(warnings.join(" "));
    clearPlayback();setBusy("export");setProgress(0);setRenderPhase("Preparando vídeo…");setError("");setStatus("");
    const controller=new AbortController();runtime.current.controller=controller;
    let audioContext;
    try {
      // Unlock Web Audio in the original export click.
      audioContext=new AudioContext();
      const audioReady=audioContext.resume();
      audioReady.catch(()=>{});
      const result=await exportStudioVideo(target,{signal:controller.signal,outputFormat,audioContext,audioReady,onPhase:setRenderPhase,generateAudio:async(item,signal)=>{
        const voice=chooseStudioVoice(studioVoiceFor(project,item),choices);
        const number=target.scenes.findIndex(entry=>entry.id===item.id)+1, prefix="Cena "+number+"/"+target.scenes.length+" · "+item.title;
        setRenderPhase(prefix+" — gerando e nivelando a voz local…");
        return prepareAutomaticVoice(item,voice,signal);
      },onProgress:setProgress});
      if(runtime.current.mounted){
        const filename="orbita-"+(draft?"rascunho":scope==="selection"?"selecao":scope==="scene"?"cena":"video")+"."+result.extension;
        downloadStudioFile(result.blob,filename);
        setExportFeedback({error:false,text:"Vídeo "+result.extension.toUpperCase()+" gerado: "+filename+" ("+target.scenes.length+" cena(s)). Confira os downloads."});
      }
    } catch(cause){if(runtime.current.mounted){
      setExportFeedback(controller.signal.aborted?{error:false,text:"Exportação cancelada."}:{error:true,text:cause.message||"Não foi possível exportar o vídeo."});
    }}
    finally{
      if(audioContext&&audioContext.state!=="closed")void audioContext.close().catch(()=>{});
      runtime.current.controller=null;
      if(runtime.current.mounted){setBusy("");setRenderPhase("");}
    }
  }
  function exportFeedbackPanel(){
    return <div className="space-y-2">
      {exportWarning&&<p role="status" className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">{exportWarning}</p>}
      {busy==="export"&&<div role="status" aria-live="polite" className="rounded-xl border border-cyan-500/50 p-3"><p className="text-sm font-semibold">{renderPhase}</p><progress aria-label="Progresso de renderização" max={1} value={progress} className="mt-2 w-full"/><p className={info}>{Math.round(progress*100)}% renderizado · mantenha esta aba aberta</p><Button secondary onClick={()=>runtime.current.controller?.abort()}>Cancelar exportação</Button></div>}
      {exportFeedback&&<p role={exportFeedback.error?"alert":"status"} className={"rounded-xl p-3 text-sm "+(exportFeedback.error?"bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200":"bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200")}>{exportFeedback.text}</p>}
    </div>;
  }
  if(!ready)return <Card><p role="status">Carregando estúdio local…</p></Card>;
  const sceneActions = <div className="flex flex-wrap items-center gap-2">
    <span className={info}>{project.scenes.length} cenas · {formatStudioTime(total)}</span>
    <Button secondary disabled={!!busy||project.scenes.length>=MAX_SCENES} onClick={()=>addScene()}><Plus size={16} className="inline"/> Nova</Button>
    <Button secondary disabled={!!busy||project.scenes.length>=MAX_SCENES} onClick={()=>addScene("generated")}><WandSparkles size={16} className="inline"/> Cena gerada</Button>
    <Button secondary className="text-red-600" disabled={!!busy||!exportSelection.length} onClick={removeSelectedScenes}><Trash2 size={16} className="inline"/> Excluir selecionadas ({exportSelection.length})</Button>
    <Button secondary className="text-red-600" disabled={!!busy||!project.scenes.length} onClick={clearScript}><Eraser size={16} className="inline"/> Limpar roteiro</Button>
  </div>;
  const compactControl="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-300 text-ink hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 dark:border-slate-700";
  const compactScenes = <>
    <div className="studio-scene-compact-actions flex flex-wrap justify-center gap-1 pb-2">
      <button type="button" className={compactControl} title="Nova cena" aria-label="Nova cena" disabled={!!busy||project.scenes.length>=MAX_SCENES} onClick={()=>addScene()}><Plus size={17} aria-hidden="true"/></button>
      <button type="button" className={compactControl} title="Nova cena gerada" aria-label="Nova cena gerada" disabled={!!busy||project.scenes.length>=MAX_SCENES} onClick={()=>addScene("generated")}><WandSparkles size={17} aria-hidden="true"/></button>
      {!!project.scenes.length&&<button type="button" className={compactControl} title={excludedScenes.length?"Selecionar todas as cenas":"Desmarcar todas as cenas"} aria-label={excludedScenes.length?"Selecionar todas as cenas":"Desmarcar todas as cenas"} disabled={!!busy} onClick={()=>setExcludedScenes(excludedScenes.length?[]:project.scenes.map(item=>item.id))}><ListChecks size={17} aria-hidden="true"/></button>}
      <button type="button" className={compactControl+" text-red-600"} title={"Excluir cenas selecionadas ("+exportSelection.length+")"} aria-label={"Excluir cenas selecionadas ("+exportSelection.length+")"} disabled={!!busy||!exportSelection.length} onClick={removeSelectedScenes}><Trash2 size={17} aria-hidden="true"/></button>
    </div>
    <ol className="studio-scene-compact-list">
      {project.scenes.map((item,i)=><li key={item.id} className={"studio-scene-tile rounded-lg border "+(item.id===scene?.id?"border-cyan-500 bg-cyan-50 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200":"border-slate-200 dark:border-slate-700")}>
        <button type="button" className="flex w-full flex-col items-center rounded-md px-1 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" title={"Cena "+(i+1)+" — "+(item.title||"Sem título")} aria-label={"Cena "+(i+1)+": "+(item.title||"Sem título")} aria-current={item.id===scene?.id?"step":undefined} disabled={!!busy} onClick={()=>setSelected(item.id)}>
          <span className="text-xs leading-tight">Cena</span><strong className="text-base tabular-nums leading-tight">{i+1}</strong>
        </button>
        <label className="flex justify-center pb-2" title={"Incluir cena "+(i+1)+" na seleção"}><input type="checkbox" className="accent-cyan-600" checked={!excludedScenes.includes(item.id)} disabled={!!busy} aria-label={"Incluir cena "+(i+1)+" na seleção"} onChange={event=>setSceneIncluded(item.id,event.target.checked)}/></label>
      </li>)}
    </ol>
  </>;
  return <div className="space-y-4">
    {pendingLeave&&<StudioLeaveDialog pending={pendingLeave} busy={busy} working={leaveWorking} error={leaveError} onSave={()=>void finishLeave(true)} onDiscard={()=>void finishLeave(false)} onCancel={()=>{setPendingLeave(null);setLeaveError("");}}/>}
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-2xl font-bold"><Clapperboard className="text-brand"/> Estúdio do Órbit</h2><p className="text-sm text-slate-500">Dirija, narre e produza vídeos animados do Órbita.</p></div>
      <div className="flex flex-wrap gap-2"><Button secondary disabled={!!busy} onClick={exportBackup}><Download size={16} className="inline"/> Exportar backup completo</Button><Button disabled={!!busy} onClick={save}><Save size={17} className="mr-1 inline"/> Salvar no dispositivo</Button></div>
    </div>
    <p className={info}>{dirty?(draftStatus==="protected"?"Rascunho protegido neste navegador · salve para atualizar o projeto definitivo.":draftStatus==="error"?"Não foi possível proteger o rascunho. Salve ou exporte o backup completo antes de sair.":"Protegendo alterações do rascunho…"):"Projeto local por conta de administrador. Nenhum áudio ou captura é enviado ao Firebase."}</p>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
    {status&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{status}</p>}
    <Card title="Projeto">
      <fieldset disabled={!!busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Field label="Título do vídeo"><input className={control} value={project.name} maxLength={100} onChange={event=>update({name:event.target.value})}/></Field>
        <Field label="Empresa / cenário"><input className={control} value={project.company} maxLength={80} onChange={event=>update({company:event.target.value})}/></Field>
        <Field label="Nome do proprietário / avatar"><input className={control} value={project.ownerName} maxLength={60} onChange={event=>update({ownerName:event.target.value})}/></Field>
        <Field label="Tom de pele do avatar"><select className={control} value={project.ownerSkin} onChange={event=>update({ownerSkin:event.target.value})}>{Object.keys(AVATAR_SKINS).map((key,i)=><option key={key} value={key}>{["Claro","Médio","Escuro"][i]}</option>)}</select></Field>
        <Field label="Cor da roupa do proprietário"><input type="color" value={project.ownerShirt} className="h-10 w-full rounded" onChange={event=>update({ownerShirt:event.target.value})}/></Field>
        <Field label="Cor do Órbit"><input type="color" value={project.accent} className="h-10 w-full rounded" onChange={event=>update({accent:event.target.value})}/></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={project.captions} onChange={event=>update({captions:event.target.checked})}/> Legendas no vídeo</label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button secondary onClick={exportScript}><Download size={16} className="inline"/> Exportar roteiro JSON</Button>
          <label className="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600"><Upload size={16} className="inline"/> Importar backup ou roteiro<input aria-label="Importar backup ou roteiro" type="file" accept=".orbita-studio,.json,application/json,application/octet-stream" className="sr-only" onChange={event=>{const file=event.target.files[0];event.target.value="";void importScript(file);}}/></label>
          <Button secondary onClick={startBlankProject}><Eraser size={16} className="inline"/> Novo projeto em branco</Button>
          <Button secondary onClick={()=>requestReplacement(()=>replaceProject(createStudioProject(),"Modelo Play Bebidas carregado."),"Carregar o exemplo com dois personagens da Play Bebidas? Isso substitui o roteiro atual, áudios e capturas.")}>Carregar exemplo em dupla · Play Bebidas</Button>
        </div>
      </fieldset>
    </Card>
    <StudioProjectTimeline scenes={project.scenes} selected={scene?.id} excluded={excludedScenes} busy={busy} onSelect={setSelected}/>
    <div ref={editorLayout} className="studio-editor-layout">
    <div className="studio-editor-grid grid min-w-0 items-start gap-4" data-scenes-collapsed={scenePanelCollapsed}>
      <StudioScenePanel collapsed={scenePanelCollapsed} onToggle={()=>setScenePanelCollapsed(value=>!value)} actions={sceneActions} compactContent={compactScenes}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className={info}>{exportSelection.length} de {project.scenes.length} selecionadas</span>
          <div className="flex gap-2"><button type="button" className="text-xs font-semibold text-cyan-600 dark:text-cyan-300" disabled={!!busy||!excludedScenes.length} onClick={()=>setExcludedScenes([])}>Todas</button><button type="button" className="text-xs font-semibold text-slate-500" disabled={!!busy||!exportSelection.length} onClick={()=>setExcludedScenes(project.scenes.map(item=>item.id))}>Nenhuma</button></div>
        </div>
        <ol className="space-y-2">
          {project.scenes.map((item,i)=><li key={item.id} className={"flex items-center gap-2 rounded-xl border p-2 "+(item.id===scene?.id?"border-cyan-500 bg-cyan-50 dark:bg-cyan-950":"border-slate-200 dark:border-slate-700")}>
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-cyan-600" aria-label={"Incluir "+(item.title||"cena "+(i+1))+" na exportação"} checked={!excludedScenes.includes(item.id)} disabled={!!busy} onChange={event=>setSceneIncluded(item.id,event.target.checked)}/>
            <button type="button" disabled={!!busy} onClick={()=>setSelected(item.id)} aria-current={item.id===scene?.id?"step":undefined} className="min-w-0 flex-1 py-1 text-left">
              <span className="block truncate text-sm font-semibold">{i+1}. {item.title||"Sem título"}</span>
              <span className="mt-1 block text-xs text-slate-500">{STUDIO_LAYOUTS[item.layout]?.label} · {item.speaker==="owner"?project.ownerName:"Órbit"}<br/>{formatStudioTime(sceneSeconds(item))} · {STUDIO_LAYOUTS[item.layout]?.generated?"Gerada · ":sceneNeedsMedia(item)?"Sem captura · ":""}{item.timeline?.mode==="none"?"Narração desativada":item.timeline?.mode==="cues"?"Narração por legendas":item.audio?"Áudio vinculado":item.narration?(sources[i]==="unavailable"?"Voz indisponível":"Voz automática"):"Sem narração"}</span>
            </button>
            <button type="button" className={compactControl+" text-red-600"} disabled={!!busy} title={"Excluir cena "+(i+1)+": "+(item.title||"Sem título")} aria-label={"Excluir cena "+(i+1)+": "+(item.title||"Sem título")} onClick={()=>removeScene(item.id)}><Trash2 size={16} aria-hidden="true"/></button>
          </li>)}
        </ol>
        {!project.scenes.length&&<p className={info}>Nenhuma cena no roteiro. Use Nova para criar sua primeira cena.</p>}
        <div className="mt-3 space-y-2">
          <p className={info}>{exportSelection.length} selecionada(s) · {formatStudioTime(selectionSeconds)}{selectedMissing.length>0?" · "+selectedMissing.length+" sem captura":""}</p>
          <Button className="w-full" disabled={exportDisabled||!exportSelection.length} onClick={()=>void exportVideo("selection")}><Film size={16} className="inline"/> Exportar seleção</Button>
          {selectedMissing.length>0&&<p className={info}>Cenas sem captura serão exportadas com o espaço reservado que aparece na prévia.</p>}
          
          {exportFeedbackPanel()}
        </div>
      </StudioScenePanel>
      <div className="min-w-0 space-y-4">
        {!scene ? <section className="company-card rounded-2xl border border-slate-200 bg-surface p-6 text-center dark:border-slate-700">
          <h3 className="font-semibold">Seu roteiro está vazio</h3>
          <p className="mt-1 mb-4 text-sm text-slate-500">Crie uma cena personalizada, uma demonstração gerada ou adicione um clipe de vídeo.</p>
          <div className="flex flex-wrap justify-center gap-2"><Button disabled={!!busy} onClick={()=>addScene()}><Plus size={16} className="inline"/> Criar primeira cena</Button><Button secondary disabled={!!busy} onClick={()=>addScene("generated")}><WandSparkles size={16} className="inline"/> Criar cena gerada</Button><Button secondary disabled={!!busy} onClick={()=>addScene(true)}><Monitor size={16} className="inline"/> Adicionar clipe de vídeo</Button></div>
        </section> : <>
        <Card title={"Cena "+(index+1)+" · direção"}>
          <div ref={previewContainer} className="group min-w-0 fullscreen:flex fullscreen:flex-col fullscreen:justify-center fullscreen:bg-surface fullscreen:p-3">
            <canvas ref={canvas} width={1280} height={720} aria-label="Prévia da composição da cena e da tela demonstrada" className="aspect-video w-full rounded-xl bg-slate-950 object-contain group-fullscreen:max-h-[calc(100dvh-9rem)]"/>
            <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
              {previewActive?<><Button disabled={previewPhase==="preparing"} onClick={togglePreview}>{previewPhase==="playing"?<Pause size={16} className="inline"/>:<Play size={16} className="inline"/>} {previewPhase==="playing"?"Pausar prévia":previewPhase==="preparing"?"Preparando prévia…":"Retomar prévia"}</Button><Button secondary onClick={stopPlayback}><Square size={16} className="inline"/> Parar</Button></>:busy==="voice"||busy==="listen"?<Button onClick={stopPlayback}><Square size={16} className="inline"/> Parar</Button>:<Button disabled={!!busy||voiceLoading||!!scene.media&&STUDIO_LAYOUTS[scene.layout]?.requiresMedia&&!mediaReady} onClick={preview}><Play size={16} className="inline"/> Prévia animada</Button>}
              <Button secondary disabled={!!busy&&(!previewActive||previewPhase==="preparing")} onClick={()=>seekTimeline(previewPosition-5)}><RotateCcw size={16} className="inline"/> Voltar 5 s</Button>
              <Button secondary disabled={!!busy&&(!previewActive||previewPhase==="preparing")} onClick={()=>seekTimeline(previewPosition+5)}><RotateCw size={16} className="inline"/> Avançar 5 s</Button>
              <span className="text-sm tabular-nums" aria-label="Tempo da prévia">{formatStudioTime(Math.floor(previewPosition))} / {formatStudioTime(previewDuration)}</span>
              <Button secondary disabled={!!busy&&!previewActive} onClick={()=>void fullscreenPreview()}><Maximize size={16} className="inline"/> Tela cheia da prévia</Button>
            </div>
            <input type="range" aria-label="Posição da prévia" className="mt-3 w-full accent-cyan-600" min="0" max={previewDuration} step=".01" value={previewPosition} disabled={!!busy&&(!previewActive||previewPhase==="preparing")} onChange={event=>seekTimeline(Number(event.target.value))}/>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button secondary disabled={!!busy||index===0} onClick={()=>update({scenes:moveStudioScene(project.scenes,scene.id,-1)})}><ChevronUp size={16} className="inline"/> Subir</Button>
            <Button secondary disabled={!!busy||index===project.scenes.length-1} onClick={()=>update({scenes:moveStudioScene(project.scenes,scene.id,1)})}><ChevronDown size={16} className="inline"/> Descer</Button>
            <Button secondary className="text-red-600" disabled={!!busy} onClick={()=>removeScene()}><Trash2 size={16} className="inline"/> Excluir cena</Button>
            <Button secondary disabled={!!busy} onClick={clearSceneText}><Eraser size={16} className="inline"/> Limpar textos da cena</Button>
          </div>
          <fieldset disabled={!!busy} className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label="Título da cena"><input className={control} maxLength={100} value={scene.title} onChange={event=>patchScene(scene.id,{title:event.target.value})}/></Field>
            <Field label="Modelo de cena"><select className={control} value={scene.kind} onChange={event=>{const kind=event.target.value;patchScene(scene.id,{kind,visual:STUDIO_SCENES[kind].items.join("\n")});}}>{Object.entries(STUDIO_SCENES).map(([id,model])=><option key={id} value={id}>{model.label}</option>)}</select></Field>
            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-semibold">Layout da apresentação</p>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
                {Object.entries(STUDIO_LAYOUTS).map(([id,layout])=><button type="button" key={id} aria-pressed={scene.layout===id} onClick={()=>chooseLayout(id)} className={"rounded-xl border p-2 text-left "+(scene.layout===id?"border-cyan-500 bg-cyan-50 dark:bg-cyan-950":"border-slate-200 dark:border-slate-700")}>
                  <div className="mb-2 flex aspect-video items-center justify-center gap-1 rounded-md bg-slate-900 p-1.5" aria-hidden="true">
                    {!["screen","generatedScreen"].includes(id)&&<span className="h-4 w-4 shrink-0 rounded bg-cyan-400"/>}
                    {id==="dialogue"&&<span className="mx-1 h-3 w-5 rounded bg-slate-500"/>}
                    {!["dialogue","solo"].includes(id)&&<span className="h-4/5 flex-1 rounded-sm bg-slate-300"/>}
                    {["dialogue","coaching","generatedCoaching"].includes(id)&&<span className="h-4 w-4 shrink-0 rounded-full bg-amber-400"/>}
                  </div>
                  <span className="block text-xs font-semibold">{layout.label}</span>
                </button>)}
              </div>
              <p className={"mt-2 "+info}>{STUDIO_LAYOUTS[scene.layout]?.description}</p>
            </div>
            <Field label="Personagem que fala nesta cena"><select className={control} value={scene.speaker} onChange={event=>patchScene(scene.id,{speaker:event.target.value})}><option value="orbit">Órbit</option><option value="owner">{project.ownerName}</option></select></Field>
            <div className="sm:col-span-2"><Field label={"Fala de "+speakerName}><textarea rows={4} maxLength={1500} value={scene.narration} className={control} onChange={event=>patchScene(scene.id,{narration:event.target.value})}/></Field></div>
            {!STUDIO_LAYOUTS[scene.layout]?.requiresMedia&&!STUDIO_LAYOUTS[scene.layout]?.generated&&<div className="sm:col-span-2"><Field label="Conteúdo visual (até 4 linhas)"><textarea rows={4} maxLength={500} value={scene.visual} className={control} onChange={event=>patchScene(scene.id,{visual:event.target.value})}/></Field></div>}
            <Field label={"Duração mínima: "+scene.duration+" segundos"}><input type="range" min="2" max="180" step="1" value={scene.duration} onChange={event=>patchScene(scene.id,{duration:Number(event.target.value)})}/></Field>
            <p className={info}>Duração efetiva: {formatStudioTime(sceneSeconds(scene))}. A cena acompanha a maior duração entre o áudio, vídeo vinculado, ações geradas e tempo mínimo.</p>
          </fieldset>
        </Card>
        {STUDIO_LAYOUTS[scene.layout]?.generated&&<StudioDemoEditor key={scene.id} scene={scene} busy={busy} onChange={change=>patchScene(scene.id,change)} onSeek={previewDemoStep} onMessage={message}/>}
        {STUDIO_LAYOUTS[scene.layout]?.requiresMedia&&<Card title="Tela real do Órbita">
          <p className={info}>Abra o sistema em outra aba, entre com o perfil adequado e use dados de teste. Grave apenas a aba desejada. Escolha o microfone e/ou o áudio compartilhado pelo navegador. Pause e retome a gravação para pular esperas ou capture somente uma foto da tela. Você poderá silenciar a faixa original ou substituí-la na linha do tempo. Evite mostrar dados pessoais, credenciais ou informações reais de clientes.</p>
          <fieldset disabled={!!busy} className="mt-3 flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={captureMic} onChange={event=>setCaptureMic(event.target.checked)}/> Microfone</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={captureSystem} onChange={event=>setCaptureSystem(event.target.checked)}/> Áudio da janela/aba (se autorizado pelo navegador)</label>
          </fieldset>
          <div className="mt-3 flex flex-wrap gap-2">
            {screenRecording?<><Button secondary onClick={toggleScreenCapture}>{busy==="screenPaused"?<Play size={16} className="inline"/>:<Pause size={16} className="inline"/>} {busy==="screenPaused"?"Retomar gravação":"Pausar gravação"}</Button><Button onClick={()=>runtime.current.stopCapture?.()}><Square size={16} className="inline"/> Finalizar captura</Button></>:<Button disabled={!!busy} onClick={recordScreen}><Monitor size={16} className="inline"/> Gravar tela / aba</Button>}
            <Button secondary disabled={!!busy} onClick={capturePhoto}><Camera size={16} className="inline"/> Capturar foto da tela</Button>
            <label className={"rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600 "+(busy?"opacity-50":"cursor-pointer")}><Upload size={16} className="inline"/> Importar captura<input type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,.mov" aria-label="Importar imagem ou vídeo da tela" disabled={!!busy} className="sr-only" onChange={event=>{const file=event.target.files[0];event.target.value="";void attachMedia(file);}}/></label>
            {scene.media&&<Button secondary disabled={!!busy} onClick={()=>patchScene(scene.id,{media:null,mediaName:"",mediaType:"",mediaSeconds:0,...(scene.timeline?{timeline:normalizeStudioTimeline({...scene.timeline,originalAudio:false,videoIn:0,videoOut:null,videoCuts:[]})}:{})})}>Remover captura</Button>}
          </div>
          {screenRecording&&<div className={"mt-3 rounded-xl border p-3 text-sm "+(busy==="screenPaused"?"border-amber-500/50 text-amber-700 dark:text-amber-300":"border-red-500/50 text-red-600 dark:text-red-300")}>
            <strong role="status">{busy==="screenPaused"?"Gravação pausada":"● Gravando tela"}</strong>
            <span className="ml-2 tabular-nums" aria-label="Tempo gravado">{formatStudioTime(Math.floor(Math.min(captureElapsed,STUDIO_CAPTURE_LIMIT_MS/1000)))} / {formatStudioTime(STUDIO_CAPTURE_LIMIT_MS/1000)}</span>
            <p className="mt-1">{busy==="screenPaused"?"O vídeo e o áudio estão pausados. O compartilhamento continua autorizado; retome quando estiver pronto.":"Pause durante carregamentos ou finalize pelo Estúdio. Parar o compartilhamento no navegador também finaliza o vídeo."}</p>
          </div>}
          {busy==="photoPending"&&<p role="status" className="mt-2 text-sm">Selecione a tela, janela ou aba. A foto será capturada e o compartilhamento encerrado automaticamente, sem áudio.</p>}
          {scene.media&&<p className="mt-2 text-sm font-semibold">{scene.mediaName} · {scene.mediaType==="image"?"Imagem":formatStudioTime(scene.mediaSeconds)} {mediaReady?"· Pronta para prévia":""}</p>}
          {mediaError&&<p role="alert" className="mt-2 text-sm text-red-600">{mediaError}</p>}
          {!scene.media&&<p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Sem captura vinculada: a cena será exportada com o espaço reservado da prévia.</p>}
        </Card>}
        <StudioTimeline key={scene.id} project={project} scene={scene} busy={busy} cursor={previewPosition} onSelect={setSelected} onAddVideo={()=>addScene(true)} canAddVideo={project.scenes.length<MAX_SCENES} onChange={change=>patchScene(scene.id,change)} onSeek={seekTimeline} onTranscribe={transcribe} onCancel={()=>runtime.current.voiceController?.abort()} onError={failure}/>
        <Card title={"Direção de voz · "+speakerName}>
          <p className={info}>Escolha uma voz do Windows ou Kokoro-82M para cada personagem. A voz local é gerada e nivelada da mesma forma na prévia e nos vídeos, sem compartilhar tela.</p>
          <fieldset disabled={!!busy} className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label={"Voz de "+speakerName}><select className={control} value={chosen?.voiceURI||""} onChange={event=>patchVoice({uri:event.target.value})}>
              {!chosen&&<option value="">{voiceSettings.uri?"Voz salva indisponível — selecione uma voz":"Nenhuma voz pt-BR disponível"}</option>}
              {windowsChoices.length>0&&<optgroup label="Windows / navegador">{windowsChoices.map(voice=><option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang} {studioVoiceSource(voice,nativeVoices)==="native"?"(geração direta)": "(somente prévia)"}</option>)}</optgroup>}
              {kokoroChoices.length>0&&<optgroup label="Kokoro-82M · Português (Brasil)">{kokoroChoices.map(voice=><option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · pt-BR (geração direta)</option>)}</optgroup>}
            </select></Field></div>
            {[["rate","Velocidade",.65,1.4],["pitch","Tom (grave/agudo)",.5,1.6],["volume","Volume",0,1]].map(([key,label,min,max])=><Field key={key} label={label+": "+voiceSettings[key].toFixed(2)}><input type="range" min={min} max={max} step=".05" disabled={key==="pitch"&&kokoroSelected} value={voiceSettings[key]} onChange={event=>patchVoice({[key]:Number(event.target.value)})}/></Field>)}
            <Button secondary onClick={()=>patchVoice({rate:1,pitch:1,volume:1})}>Restaurar ajustes</Button>
          </fieldset>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={!!busy||voiceLoading||!chosen||!scene.narration.trim()} onClick={testVoice}><AudioLines size={16} className="inline"/> Ouvir voz de teste</Button>
            {busy==="voice"&&<Button secondary onClick={stopPlayback}>Parar voz</Button>}
          </div>
          <p className={"mt-2 "+info}>{voiceLoading?"Verificando as vozes locais…":source==="native"?(kokoroSelected?"Kokoro-82M pronto. Velocidade e volume disponíveis; tom não é ajustável neste motor.":nativeChoice?.engine==="winrt"?"Voz local pronta, com velocidade e tom.":"Voz SAPI pronta; ajuste de tom depende do motor de voz."):"Voz do navegador disponível apenas para prévia. Para exportar sem compartilhamento, configure Windows ou Kokoro no ambiente local."}{voiceError&&<span className="block">Diagnóstico: {voiceError}</span>}</p>
          {import.meta.env.DEV&&<div className="mt-3 rounded-xl border border-slate-300 p-3 dark:border-slate-600"><p className="text-sm font-semibold">Kokoro-82M · Motor neural local</p><p className={info}>{kokoroReady?"Alex, Santa e Dora disponíveis para prévia e exportação offline.":"Opcional: instale Python 3.12, prepare o modelo conforme docs/ESTUDIO_KOKORO.md e clique em Atualizar vozes locais. As vozes Windows continuam disponíveis."} A preparação faz download do modelo; a narração ocorre no computador, sem enviar o roteiro.</p></div>}
          {!voiceLoading&&voiceSettings.uri&&!chosen&&<p role="alert" className="mt-2 text-xs text-amber-700 dark:text-amber-300">A voz salva não está disponível. Prepare o motor correspondente ou selecione outra voz manualmente.</p>}
          {!voiceLoading&&voiceSettings.uri&&chosen&&voiceSettings.uri!==chosen.voiceURI&&<p role="status" className="mt-2 text-xs text-amber-700 dark:text-amber-300">A voz salva não está disponível para geração direta. A prévia e o filme usam {chosen.name}, exibida acima. Selecione outra voz local se desejar.</p>}
          {import.meta.env.DEV&&<Button secondary disabled={!!busy||voiceLoading} onClick={()=>{setVoiceLoading(true);setVoiceError("");setVoiceRefresh(value=>value+1);}}>Atualizar vozes locais</Button>}
          <hr className="my-4 border-slate-200 dark:border-slate-700"/>
          <h3 className="mb-2 text-sm font-bold">Áudio personalizado (opcional)</h3>
          <p className={info}>Só vincule ou grave se desejar substituir a voz selecionada por uma narração própria. Na linha do tempo, escolha a fonte e o volume da narração; desative a faixa para ocultar o áudio sem excluir o arquivo.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={"rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600 "+(busy?"opacity-50":"cursor-pointer")}><Upload size={16} className="inline"/> Vincular áudio<input aria-label="Vincular áudio" type="file" accept="audio/*,.wav,.mp3,.m4a,.webm" disabled={!!busy} className="sr-only" onChange={event=>{const files=Array.from(event.target.files);event.target.value="";void loadAudio(files);}}/></label>
            <label className={"rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600 "+(busy?"opacity-50":"cursor-pointer")}><Upload size={16} className="inline"/> Importar WAVs do roteiro<input aria-label="Vincular áudios em lote pelo ID" type="file" multiple accept="audio/*,.wav,.mp3,.m4a,.webm" disabled={!!busy} className="sr-only" onChange={event=>{const files=Array.from(event.target.files);event.target.value="";void loadAudio(files,true);}}/></label>
            {busy==="record"?<Button onClick={()=>runtime.current.recorder?.stop()}><Square size={16} className="inline"/> Parar gravação</Button>:<Button secondary disabled={!!busy} onClick={record}><Mic size={16} className="inline"/> Gravar narração</Button>}
            {scene.audio&&<><Button secondary disabled={!!busy} onClick={()=>{clearPlayback();setBusy("listen");playAudio(stopPlayback);}}><Play size={16} className="inline"/> Ouvir áudio</Button><Button secondary disabled={!!busy} className="text-red-600" onClick={()=>patchScene(scene.id,{audio:null,audioName:"",audioSeconds:0})}>Remover áudio</Button></>}
          </div>
          {scene.audio&&<p className="mt-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{scene.audioName} · {formatStudioTime(scene.audioSeconds)}</p>}
          {busy==="record"&&<p role="status" className="mt-2 text-sm text-red-600">● Gravando microfone… máximo de 175 segundos.</p>}
          <p className={"mt-3 "+info}>Para gerar várias falas offline no Windows: exporte o roteiro JSON, use o script <code>scripts/studio-voice.ps1</code> e importe os WAVs gerados pelo ID da cena. O script SAPI utiliza voz e velocidade disponíveis no Windows; use -VozProprietario para escolher uma segunda voz. O volume é aplicado pelo estúdio.</p>
        </Card>
        </>}
      </div>
    </div>
    </div>
    <Card title="Exportação do filme">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold">1280 × 720 · 24 fps · {formatStudioTime(total)} · {format?outputFormat.toUpperCase():"Indisponível"}</p><p className={info}>{nativeCount} cena(s) com voz automática local; {customCount} personalizada(s). {unavailableCount>0?unavailableCount+" sem voz disponível.":""} {missingMedia?missingMedia+" cena(s) sem captura serão exportadas com o quadro reservado da prévia.":"Nenhuma captura necessária está pendente."} Exportação em tempo real; mantenha esta página aberta e visível.</p></div>
        <Button disabled={exportDisabled} onClick={()=>void exportVideo()}><Film size={17} className="inline"/> Exportar vídeo completo</Button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Field label="Formato de saída"><select className={control} value={outputFormat} onChange={event=>setOutputFormat(event.target.value)} disabled={!!busy||mp4Checking}>
          <option value="webm">WebM (reprodução no navegador)</option>
          <option value="mp4" disabled={!mp4Ready}>MP4 · H.264/AAC (WhatsApp / FFmpeg local)</option>
        </select></Field>
        <div><p className={info}>{mp4Checking?"Verificando FFmpeg…":mp4Ready?"FFmpeg e FFprobe encontrados. MP4 H.264/AAC é indicado para compartilhamento, inclusive no WhatsApp; tamanho e duração ainda podem limitar o envio.":"Para MP4, instale FFmpeg e FFprobe, reabra o terminal e reinicie o Vite. WebM continua disponível para reprodução no navegador."}</p>{import.meta.env.DEV&&<div className="mt-2 flex flex-wrap items-center gap-2"><Button secondary disabled={!!busy||mp4Checking} onClick={()=>{setMp4Checking(true);setMp4Refresh(value=>value+1);}}>Verificar FFmpeg</Button><a className="text-xs underline" href="https://github.com/lincomdistribuidora/comercio-cloud/blob/dev/docs/estudio-orbit.md" target="_blank" rel="noreferrer">Como instalar</a></div>}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={exportDisabled||!exportSelection.length} onClick={()=>void exportVideo("selection")}>Exportar seleção ({exportSelection.length})</Button>
        <Button secondary disabled={exportDisabled} onClick={()=>void exportVideo("scene")}>Exportar cena em edição</Button>
        <Button secondary disabled={exportDisabled} onClick={()=>void exportVideo("all",true)}>Exportar rascunho</Button>
      </div>
      {substituteVoices.length>0&&<p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Voz salva indisponível; prévia e vídeo usam a alternativa local: {substituteVoices.join("; ")}.</p>}
      <p className={"mt-3 "+info}>A narração automática usa Windows ou Kokoro local, sem pedir captura de tela. Se nenhuma voz direta estiver disponível, atualize as vozes em Direção de voz.</p>
      <div className="mt-3">{exportFeedbackPanel()}</div>
      <p className={"mt-3 "+info}>Rascunho, cena e vídeo final incluem a narração da prévia. Todos os modos permitem capturas de tela pendentes, mantendo a composição da prévia. A gravação usa WebM e verifica a duração; com FFmpeg local, o MP4 é finalizado em H.264/AAC. Não é baixado um arquivo que falhar na validação. Os personagens são ilustrativos. Demonstrações geradas usam telas ilustrativas e dados fictícios configuráveis; a interface exata continua disponível por captura. O estúdio não executa operações nem consulta dados comerciais automaticamente.</p>
    </Card>
  </div>;
}
export function OrbitStudio({ user }) {
  if(user?.platformAdmin!==true||!user.uid)return null;
  return <StudioEditor key={user.uid} uid={user.uid}/>;
}
