const DB = "orbita-sync-v1";
let connection;
function open() {
  if (!globalThis.indexedDB) return Promise.reject(Error("IndexedDB indisponível neste navegador."));
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("queue", { keyPath: "seq", autoIncrement: true });
      request.result.createObjectStore("meta", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { connection = null; reject(request.error); };
    request.onblocked = () => { connection = null; reject(Error("Feche outras abas para abrir o armazenamento.")); };
  });
  return connection;
}
export async function syncTransaction(storeName, mode, operation) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    let value;
    try {
      const request = operation(tx.objectStore(storeName));
      if (request) request.onsuccess = () => { value = request.result; };
    } catch (error) { tx.abort(); reject(error); return; }
    tx.oncomplete = () => resolve(value);
    tx.onerror = tx.onabort = () => reject(tx.error || Error("Falha no armazenamento local."));
  });
}
export const syncStore = {
  get: (key) => syncTransaction("meta", "readonly", (s) => s.get(key)),
  put: (key, value) => syncTransaction("meta", "readwrite", (s) => s.put({ key, value })),
  delete: (key) => syncTransaction("meta", "readwrite", (s) => s.delete(key)),
  add: (value) => syncTransaction("queue", "readwrite", (s) => s.add(value)),
  item: (seq) => syncTransaction("queue", "readonly", (s) => s.get(seq)),
  update: (value) => syncTransaction("queue", "readwrite", (s) => s.put(value)),
  remove: (seq) => syncTransaction("queue", "readwrite", (s) => s.delete(seq)),
  all: () => syncTransaction("queue", "readonly", (s) => s.getAll()),
};
