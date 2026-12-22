const DB_NAME = "orbita-director-studio-v1";
function openStudioDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("projects");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readStudioProject(uid) {
  const db = await openStudioDb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("projects", "readonly").objectStore("projects").get(uid);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export async function writeStudioProject(uid, project) {
  const db = await openStudioDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction("projects", "readwrite");
      tx.objectStore("projects").put(project, uid);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Gravação local interrompida."));
    });
  } finally { db.close(); }
}
