const DATABASE = "orbita-files-v1";
const STORE = "files";
const MAX_FILE = 200 * 1024 * 1024;
const MAX_TOTAL = 500 * 1024 * 1024;
const TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "model/gltf-binary",
];
/** Valida anexos locais. Firebase terá validação independente nas regras e no backend. */
export function validateFile(file) {
  if (!file || !TYPES.includes(file.type))
    throw new Error("Use PNG, JPEG, WebP, PDF, TXT, DOC, DOCX, MP4, WebM, MOV ou GLB.");
  const limit = file.type.startsWith("video/") || file.type === "model/gltf-binary" ? MAX_FILE : 20 * 1024 * 1024;
  if (file.size <= 0 || file.size > limit)
    throw new Error(`O arquivo precisa ter entre 1 byte e ${Math.round(limit / 1024 / 1024)} MB.`);
}
/** Abre o banco de blobs local sem carregar arquivos para o localStorage. */
function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DATABASE, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, {
        keyPath: ["tenantId", "id"],
      });
      store.createIndex("tenant", "tenantId");
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(
        new Error("Feche outras abas para liberar o armazenamento local."),
      );
    req.onsuccess = () => resolve(req.result);
  });
}
/** Executa uma transação e só confirma ao concluir a persistência. */
async function transaction(mode, task) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    let result;
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(
        result instanceof Error
          ? result
          : tx.error ||
              new Error(
                "Não foi possível salvar o arquivo. Verifique espaço e permissões do navegador.",
              ),
      );
    };
    try {
      task(
        tx.objectStore(STORE),
        (value) => {
          result = value;
        },
        tx,
      );
    } catch (error) {
      tx.abort();
      db.close();
      reject(error);
    }
  });
}
/** Remove o blob do resultado para que tabelas não carreguem dados binários. */
const metadata = ({ blob: _blob, ...data }) => data;
export const localFileStore = {
  /** Lê blobs exclusivamente da unidade para o ZIP ou compensação de restauração. */
  async snapshot(tenantId) {
    return transaction("readonly", (store, done) => {
      const req = store.index("tenant").getAll(tenantId);
      req.onsuccess = () => done(req.result);
    });
  },
  /** Substitui mídias da unidade em uma transação IndexedDB; outras unidades não são tocadas. */
  async replace(tenantId, records) {
    if (
      !Array.isArray(records) ||
      records.length > 100 ||
      records.reduce((n, r) => n + r.blob.size, 0) > MAX_TOTAL
    )
      throw Error("Limite de 100 mídias/50 MB.");
    for (const r of records) {
      validateFile(r.blob);
      if (
        typeof r.id !== "string" ||
        typeof r.name !== "string" ||
        r.size !== r.blob.size
      )
        throw Error("Metadados de mídia inválidos.");
    }
    return transaction("readwrite", (store, done) => {
      const req = store.index("tenant").getAllKeys(tenantId);
      req.onsuccess = () => {
        for (const key of req.result) store.delete(key);
        for (const r of records) {
          const { path: _path, ...record } = r;
          store.put({ ...record, tenantId });
        }
        done(true);
      };
    });
  },
  /** Persiste arquivo por estabelecimento com limites locais explícitos. */
  async upload(tenantId, file) {
    validateFile(file);
    const record = {
      tenantId,
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      type: file.type,
      date: new Date().toISOString(),
      blob: file.slice(0, file.size, file.type),
    };
    return transaction("readwrite", (store, done, tx) => {
      const read = store.index("tenant").getAll(tenantId);
      read.onsuccess = () => {
        const rows = read.result;
        if (
          rows.length >= 100 ||
          rows.reduce((sum, f) => sum + f.size, 0) + file.size > MAX_TOTAL
        ) {
          done(
            new Error(
              "Limite local de 100 arquivos ou 500 MB por estabelecimento atingido.",
            ),
          );
          tx.abort();
          return;
        }
        store.add(record);
        done(metadata(record));
      };
    });
  },
  /** Lista metadados somente do estabelecimento solicitado. */
  async list(tenantId) {
    return transaction("readonly", (store, done) => {
      const req = store.index("tenant").getAll(tenantId);
      req.onsuccess = () =>
        done(
          req.result.map(metadata).sort((a, b) => b.date.localeCompare(a.date)),
        );
    });
  },
  /** Recupera o blob do mesmo escopo; IDs de outro estabelecimento não resolvem. */
  async download(tenantId, id) {
    return transaction("readonly", (store, done) => {
      const req = store.get([tenantId, id]);
      req.onsuccess = () => done(req.result?.blob || null);
    });
  },
  /** Exclui exclusivamente um arquivo do estabelecimento informado. */
  async remove(tenantId, id) {
    return transaction("readwrite", (store, done) => {
      store.delete([tenantId, id]);
      done(true);
    });
  },
};
