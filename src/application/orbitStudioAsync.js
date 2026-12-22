// Bound browser operations that may fail to emit events after permission changes.
export function waitStudioOperation(operation,{signal,timeout=12000,message="O navegador não concluiu esta etapa. Tente novamente."}={}){
  return new Promise((resolve,reject)=>{
    let done=false;
    const finish=(error,value)=>{
      if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener("abort",abort);
      if(error)reject(error);else resolve(value);
    };
    const abort=()=>finish(new DOMException("Exportação cancelada.","AbortError"));
    const timer=setTimeout(()=>finish(new Error(message)),timeout);
    Promise.resolve(operation).then(value=>finish(null,value),error=>finish(error));
    signal?.addEventListener("abort",abort,{once:true});
    if(signal?.aborted)abort();
  });
}
