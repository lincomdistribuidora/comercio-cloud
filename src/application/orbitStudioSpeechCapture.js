// SpeechSynthesis exposes playback, not PCM. With explicit browser permission,
// capture only the audio track of the shared system output; never record its video.
export function supportsStudioSpeechCapture(env=globalThis){
  return !!(env.navigator?.mediaDevices?.getDisplayMedia&&env.MediaRecorder&&env.speechSynthesis&&env.SpeechSynthesisUtterance&&env.AudioContext);
}
const abortError=()=>new DOMException("Exportação cancelada.","AbortError");
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function openStudioSpeechCapture(signal){
  if(!supportsStudioSpeechCapture())throw new Error("Use Chrome ou Edge atualizado para capturar a voz da prévia.");
  const stream=await navigator.mediaDevices.getDisplayMedia({
    video:{displaySurface:"monitor",frameRate:{ideal:1,max:3}},
    audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,suppressLocalAudioPlayback:false},
    systemAudio:"include",windowAudio:"system",surfaceSwitching:"exclude"
  });
  const stop=()=>stream.getTracks().forEach(track=>track.stop());
  const track=stream.getAudioTracks()[0];
  if(signal?.aborted){stop();throw abortError();}
  if(!track||track.readyState!=="live"){
    stop();throw new Error("A captura não contém áudio. Escolha Tela inteira e marque Compartilhar áudio do sistema.");
  }
  signal?.addEventListener("abort",stop,{once:true});
  return {track,dispose(){signal?.removeEventListener("abort",stop);stop();}};
}
export function createStudioUtterance(text,voice,settings,volume=settings.volume){
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=settings.rate;utterance.pitch=settings.pitch;utterance.volume=volume;
  return utterance;
}
export function hasStudioSpeechSignal(buffer){
  // Reject silence (including unsupported OS output capture), not just empty files.
  let samples=0;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<data.length;i+=4)if(Math.abs(data[i])>.003&&++samples>Math.max(30,buffer.sampleRate*.015/4))return true;
  }
  return false;
}
export async function captureStudioSpeech(capture,text,voice,settings,signal){
  if(signal?.aborted)throw abortError();
  if(!capture?.track||capture.track.readyState!=="live")throw new Error("O compartilhamento do áudio foi interrompido.");
  const mime=["audio/webm;codecs=opus","audio/webm","audio/mp4"].find(type=>MediaRecorder.isTypeSupported(type));
  if(!mime)throw new Error("Este navegador não permite gravar áudio da prévia.");
  const recorder=new MediaRecorder(new MediaStream([capture.track]),{mimeType:mime,audioBitsPerSecond:128000});
  const chunks=[];
  const completed=new Promise((resolve,reject)=>{
    recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
    recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||mime}));
    recorder.onerror=()=>reject(new Error("Falha ao gravar o áudio do Windows."));
  });
  completed.catch(()=>{});
  const utterance=createStudioUtterance(text,voice,settings,1); // rendered volume is applied once by the mixer
  try{
    recorder.start();
    await delay(180);
    if(signal?.aborted)throw abortError();
    await new Promise((resolve,reject)=>{
      let finished=false;
      const finish=error=>{
        if(finished)return;finished=true;clearTimeout(timer);
        signal?.removeEventListener("abort",abort);capture.track.removeEventListener("ended",ended);
        utterance.onend=null;utterance.onerror=null;
        if(error){speechSynthesis.cancel();reject(error);}else resolve();
      };
      const abort=()=>finish(abortError());
      const ended=()=>finish(new Error("O compartilhamento de áudio foi encerrado antes do fim da fala."));
      const timer=setTimeout(()=>finish(new Error("A voz do navegador não terminou em tempo hábil. Divida a fala em cenas menores.")),175000);
      signal?.addEventListener("abort",abort,{once:true});capture.track.addEventListener("ended",ended,{once:true});
      utterance.onend=()=>finish();utterance.onerror=e=>finish(new Error("Falha na voz da prévia: "+e.error));
      if(signal?.aborted){abort();return;}
      if(capture.track.readyState!=="live"){ended();return;}
      try{speechSynthesis.speak(utterance);}catch(error){finish(error);}
    });
    await delay(300);
    if(signal?.aborted)throw abortError();
    if(capture.track.readyState!=="live")throw new Error("O compartilhamento de áudio foi interrompido.");
    if(recorder.state!=="recording")throw new Error("O navegador interrompeu a gravação da voz.");
    recorder.stop();
    const blob=await completed;
    if(!blob.size)throw new Error("A captura da voz ficou vazia.");
    const context=new AudioContext();
    try{
      const buffer=await context.decodeAudioData(await blob.arrayBuffer());
      if(!hasStudioSpeechSignal(buffer))throw new Error("A voz não foi capturada. Escolha Tela inteira com Compartilhar áudio do sistema, confirme que o som está ativo e tente novamente.");
    }finally{await context.close();}
    return blob;
  }finally{
    if(recorder.state==="recording")recorder.stop();
    if(signal?.aborted)speechSynthesis.cancel();
  }
}
