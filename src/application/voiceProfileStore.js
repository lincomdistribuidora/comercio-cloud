const databaseName = "orbita-private-profiles";
const databaseVersion = 1;
const objectStoreName = "voiceProfiles";

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("O navegador não oferece armazenamento local seguro para este perfil."));
      return;
    }
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(objectStoreName))
        request.result.createObjectStore(objectStoreName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function operate(mode, key, value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(objectStoreName, mode);
    const store = transaction.objectStore(objectStoreName);
    const request = mode === "readonly" ? store.get(key) : value === undefined ? store.delete(key) : store.put(value, key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => reject(transaction.error);
  });
}

export const voiceProfileKey = (tenantId, uid) => `${tenantId}:${uid}`;
export const readLocalVoiceProfile = (key) => operate("readonly", key);
export const saveLocalVoiceProfile = (key, profile) => operate("readwrite", key, profile);
export const deleteLocalVoiceProfile = (key) => operate("readwrite", key);
