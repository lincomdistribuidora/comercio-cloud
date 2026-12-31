import { normalizeStudioProject } from "../domain/orbitStudio.js";
import { readStudioProject, readStudioDraft, writeStudioDraft, deleteStudioDraft, writeStudioProject } from "./orbitStudioStorage.js";

// One serial queue per editor: a delayed checkpoint can never recreate a
// discarded draft or overwrite a successful explicit save.
export function createStudioDraftSession(uid,initial,notify=()=>{},delay=500) {
  let current=initial,dirty=false,timer,queue=Promise.resolve(),lastCheckpoint=null,stopped=false;
  function enqueue(task){const result=queue.then(task);queue=result.catch(()=>{});return result;}
  function cancel(){clearTimeout(timer);timer=undefined;}
  function status(value){if(!stopped)notify(value);}
  function checkpoint(){
    cancel();
    if(!dirty||lastCheckpoint===current)return queue;
    const value=current;
    status("pending");
    return enqueue(async()=>{
      if(lastCheckpoint===value)return;
      try{
        await writeStudioDraft(uid,normalizeStudioProject(value));
        lastCheckpoint=value;
        if(current===value&&dirty)status("protected");
      }catch(error){if(current===value&&dirty)status("error");throw error;}
    });
  }
  return {
    project:()=>current, isDirty:()=>dirty,
    async load(){
      stopped=false;
      const saved=await readStudioProject(uid),draft=await readStudioDraft(uid);
      if(draft?.project){current=normalizeStudioProject(draft.project);dirty=true;lastCheckpoint=current;status("protected");}
      else if(saved){current=normalizeStudioProject(saved);dirty=false;}
      return {project:current,recovered:dirty};
    },
    edit(transform,immediate=false){
      current=transform(current);dirty=true;status("pending");cancel();
      if(immediate)void checkpoint().catch(()=>{});
      else timer=setTimeout(()=>void checkpoint().catch(()=>{}),delay);
      return current;
    },
    checkpoint,
    async save(){
      cancel();
      const value=current;
      await enqueue(()=>writeStudioProject(uid,normalizeStudioProject(value)));
      if(current===value){dirty=false;lastCheckpoint=null;status("saved");}
    },
    async discard(){
      cancel();
      await enqueue(()=>deleteStudioDraft(uid));
      dirty=false;lastCheckpoint=null;status("saved");
    },
    dispose(){stopped=true;void checkpoint().catch(()=>{});}
  };
}
