const DB_NAME = "orbita-director-studio-v1";
function openStudioDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      for (const name of ["projects","drafts"]) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Feche outras abas do Estúdio para atualizar o armazenamento local."));
  });
}
async function transact(stores, mode, operation) {
  const db = await openStudioDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx=db.transaction(stores,mode);
      let read;
      try { read=operation(tx); } catch(error) { tx.abort(); reject(error); return; }
      tx.oncomplete=()=>resolve(read?.result??null);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error||new Error("Gravação local interrompida."));
    });
  } finally { db.close(); }
}
export const readStudioProject=uid=>transact(["projects"],"readonly",tx=>tx.objectStore("projects").get(uid));
export const readStudioDraft=uid=>transact(["drafts"],"readonly",tx=>tx.objectStore("drafts").get(uid));
export const writeStudioDraft=(uid,project)=>transact(["drafts"],"readwrite",tx=>{tx.objectStore("drafts").put({project,updatedAt:new Date().toISOString()},uid);});
export const deleteStudioDraft=uid=>transact(["drafts"],"readwrite",tx=>{tx.objectStore("drafts").delete(uid);});
export const writeStudioProject=(uid,project)=>transact(["projects","drafts"],"readwrite",tx=>{
  tx.objectStore("projects").put(project,uid);
  tx.objectStore("drafts").delete(uid);
});
