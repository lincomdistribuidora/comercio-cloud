import { ref, uploadBytes, getBytes, getDownloadURL, deleteObject, listAll, getMetadata } from "firebase/storage";
import { firebase, isFirebase } from "./firebase";
import { mediaCache } from "./mediaCache";
import { offlineMediaStore } from "./offlineMediaStore.js";
import { readFolderMedia } from "./folderReader.js";
import { isNetworkFailure } from "../application/offlineSync.js";
import { connectionState } from "../application/connectionMode.js";
const DEFAULT_LIMIT = 20 * 1024 * 1024;
const PROPERTY_MEDIA_LIMIT = 200 * 1024 * 1024;
const TYPES = ["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","video/mp4","video/webm","video/quicktime","model/gltf-binary"];
function path(tenantId, id, category, isPublic = false, scopeId = "") {
  if (!tenantId || tenantId.includes("/") || !id || !/^[a-zA-Z0-9-]{1,128}$/.test(id) || !["logo","products","menus","files","customer-attachments","property-attachments","property-scenes","property-tours"].includes(category)) throw Error("Identificador de mídia inválido.");
  if (category === "property-attachments" && scopeId) {
    if (!/^[a-zA-Z0-9-]{1,128}$/.test(scopeId)) throw Error("Identificador de imóvel inválido.");
    return `tenants/${tenantId}/private/property-attachments/${scopeId}/${id}`;
  }
  if (category === "property-scenes" || category === "property-tours") {
    if (!isPublic || !scopeId || !/^[a-zA-Z0-9-]{1,128}$/.test(scopeId)) throw Error("Identificador de imóvel inválido.");
    return `tenants/${tenantId}/public/${category}/${scopeId}/${id}`;
  }
  return `tenants/${tenantId}/${isPublic ? "public" : "private"}/${category}/${id}`;
}
function validate(file, imagesOnly = false) {
  if (!file || !(imagesOnly ? TYPES.slice(0,3) : TYPES).includes(file.type)) throw Error("Tipo de arquivo não permitido.");
  const limit = file.type.startsWith("video/") || file.type === "model/gltf-binary" ? PROPERTY_MEDIA_LIMIT : DEFAULT_LIMIT;
  if (file.size < 1 || file.size > limit) throw Error(`O arquivo deve ter até ${Math.round(limit / 1024 / 1024)} MB.`);
}
const currentUid = () => firebase.auth.currentUser?.uid || "";
const changed = () => globalThis.dispatchEvent?.(new Event("orbita:media-updated"));
async function sendMedia(tenantId, item) {
  const target = ref(firebase.storage, path(tenantId,item.id,item.category,item.public,item.scopeId));
  await uploadBytes(target, item.blob, { contentType:item.type, customMetadata:{
    tenantId,id:item.id,category:item.category,name:item.name,date:item.date,scopeId:item.scopeId || "",
  } });
}
export const isMediaNetworkFailure = (error) => isNetworkFailure(error) ||
  ["storage/retry-limit-exceeded", "storage/unknown", "storage/network-request-failed"].includes(error?.code);

export async function flushMedia(tenantId) {
  const uid = currentUid();
  if (!uid || connectionState() !== "online") return;
  // Serialize per account and tenant; uploads complete before records refer to them.
  const lock = JSON.stringify([uid, tenantId]);
  if (mediaRuns.has(lock)) return mediaRuns.get(lock);
  const task = (async () => {
    for (const item of await offlineMediaStore.list(uid, tenantId)) {
      if (currentUid() !== uid) return;
      if (!["upload", "delete"].includes(item.status)) continue;
      try {
        if (item.status === "upload") {
          await sendMedia(tenantId, item);
          await offlineMediaStore.put(uid, tenantId, { ...item, status: "saved" });
        } else {
          try { await deleteObject(ref(firebase.storage,path(tenantId,item.id,item.category,item.public,item.scopeId))); }
          catch (error) { if (error.code !== "storage/object-not-found") throw error; }
          await offlineMediaStore.remove(uid, tenantId, item.category, item.scopeId, item.id);
          await mediaCache.removeObject(tenantId,item.id,item.category,item.public);
        }
        changed();
      } catch (error) {
        if (isMediaNetworkFailure(error)) throw error;
        await offlineMediaStore.put(uid, tenantId, { ...item, error: error.message, failed: true });
        changed();
        throw error;
      }
    }
  })().finally(() => mediaRuns.delete(lock));
  mediaRuns.set(lock, task);
  return task;
}
const mediaRuns = new Map();

export const firebaseMediaStore = {
  async upload(tenantId, file, category, isPublic = false, imagesOnly = false, scopeId = "") {
    validate(file, imagesOnly);
    const id = crypto.randomUUID(), date = new Date().toISOString(), uid = currentUid();
    if (!uid) throw Error("Entre na conta para salvar a mídia.");
    path(tenantId,id,category,isPublic,scopeId);
    const item = {id,name:file.name,size:file.size,type:file.type,date,category,public:isPublic,scopeId,blob:file,status:"upload"};
    // Persistência concluída antes de confirmar o cadastro ao usuário.
    await offlineMediaStore.put(uid, tenantId, item);
    changed();
    if (connectionState() === "online") {
      try { await flushMedia(tenantId); }
      catch (error) {
        if (!isMediaNetworkFailure(error)) {
          const own = await offlineMediaStore.get(uid,tenantId,category,scopeId,id);
          if (own?.failed) {
            await offlineMediaStore.remove(uid, tenantId, category, scopeId, id);
            throw error;
          }
          // Outra mídia bloqueou a fila. A nova permanece salva localmente.
        }
      }
    }
    return {id,name:file.name,size:file.size,type:file.type,date,category,public:isPublic};
  },
  async read(tenantId,id,category,isPublic = false,scopeId = "") {
    const uid = currentUid();
    const local = uid && await offlineMediaStore.get(uid,tenantId,category,scopeId,id);
    if (local?.status === "delete") return null;
    if (local?.blob) return local.blob;
    if (uid && connectionState() !== "online") {
      const file = await readFolderMedia(uid,tenantId,category,scopeId,id);
      if (file) return file;
    }
    const cacheKey = mediaCache.makeKey(tenantId,id,category,isPublic,uid || "anonymous");
    const cached = await mediaCache.get(cacheKey);
    if (cached) {
      if (uid) await offlineMediaStore.put(uid,tenantId,{id,category,public:isPublic,scopeId,name:id,
        date:new Date().toISOString(),type:cached.type,size:cached.size,blob:cached,status:"saved"});
      return cached;
    }
    if (connectionState() !== "online") throw Error("Mídia ainda não disponível neste dispositivo.");
    const target = ref(firebase.storage,path(tenantId,id,category,isPublic,scopeId));
    const [metadata,bytes] = await Promise.all([getMetadata(target),getBytes(target)]);
    const blob = new Blob([bytes],{type:metadata.contentType || "application/octet-stream"});
    await mediaCache.put(cacheKey,tenantId,blob);
    if (uid) await offlineMediaStore.put(uid,tenantId,{
      id,category,public:isPublic,scopeId,name:metadata.customMetadata?.name || id,
      date:metadata.customMetadata?.date || metadata.timeCreated,type:blob.type,size:blob.size,blob,status:"saved",
    });
    return blob;
  },
  async url(tenantId,id,category,isPublic = false,scopeId = "") {
    const uid = currentUid();
    const local = uid && await offlineMediaStore.get(uid,tenantId,category,scopeId,id);
    if (local?.blob && (local.status === "upload" || connectionState() !== "online")) return URL.createObjectURL(local.blob);
    if (connectionState() !== "online") {
      const blob = await this.read(tenantId,id,category,isPublic,scopeId);
      return blob ? URL.createObjectURL(blob) : "";
    }
    return getDownloadURL(ref(firebase.storage,path(tenantId,id,category,isPublic,scopeId)));
  },
  async remove(tenantId,id,category,isPublic = false,scopeId = "") {
    const uid = currentUid();
    if (!uid) throw Error("Entre na conta para excluir a mídia.");
    path(tenantId,id,category,isPublic,scopeId);
    const local = await offlineMediaStore.get(uid,tenantId,category,scopeId,id);
    if (local?.status === "upload" && connectionState() !== "online") {
      await offlineMediaStore.remove(uid,tenantId,category,scopeId,id);
    } else {
      await offlineMediaStore.put(uid,tenantId,{id,category,public:isPublic,scopeId,status:"delete"});
      if (connectionState() === "online") await flushMedia(tenantId);
    }
    await mediaCache.removeObject(tenantId,id,category,isPublic);
    changed();
    return true;
  },
  async list(tenantId,category) {
    const result = await listAll(ref(firebase.storage,`tenants/${tenantId}/private/${category}`));
    return Promise.all(result.items.map(async item => {
      const m = await getMetadata(item);
      return {id:item.name,name:m.customMetadata?.name || item.name,size:m.size,type:m.contentType,date:m.customMetadata?.date || m.timeCreated,category};
    })).then(rows => rows.sort((a,b)=>b.date.localeCompare(a.date)));
  },
  async cacheAll(tenantId, backup) {
    const uid = currentUid();
    if (!uid) throw Error("Entre na conta para sincronizar mídias.");
    const flat = ["logo","products","menus","files","customer-attachments"];
    const scoped = ["property-attachments","property-scenes","property-tours"];
    const publicCategories = new Set(["logo","menus",...scoped.slice(1)]);
    const prefixes = flat.map(category => ({ category, scopeId:"" }));
    for (const property of backup.data.properties || []) {
      for (const category of scoped) prefixes.push({ category, scopeId:property.id });
    }
    // Instalações antigas podem ter anexos sem a pasta do imóvel.
    prefixes.push({ category:"property-attachments", scopeId:"" });
    const seen = new Set();
    for (const { category, scopeId } of prefixes) {
      if (currentUid() !== uid) throw Error("A sessão mudou durante a sincronização.");
      const isPublic = publicCategories.has(category);
      const base = `tenants/${tenantId}/${isPublic ? "public" : "private"}/${category}` + (scopeId ? "/" + scopeId : "");
      const listing = await listAll(ref(firebase.storage,base));
      for (const item of listing.items) {
        seen.add(JSON.stringify([category, scopeId, item.name]));
        const local = await offlineMediaStore.get(uid,tenantId,category,scopeId,item.name);
        if (local?.blob || local?.status === "delete") continue;
        await this.read(tenantId,item.name,category,isPublic,scopeId);
      }
    }
    if (currentUid() !== uid) return;
    for (const item of await offlineMediaStore.list(uid,tenantId)) {
      if (item.status === "saved" && !seen.has(JSON.stringify([item.category,item.scopeId || "",item.id])))
        await offlineMediaStore.remove(uid,tenantId,item.category,item.scopeId,item.id);
    }
  },
  async snapshot(tenantId, {maxFiles=Infinity,maxBytes=Infinity} = {}) {
    const categories = ["logo","products","menus","files","customer-attachments","property-attachments","property-scenes","property-tours"];
    const groups = await Promise.all(categories.map(async category => {
      const isPublic = ["logo","menus","property-scenes","property-tours"].includes(category);
      const prefix = ref(firebase.storage,`tenants/${tenantId}/${isPublic ? "public" : "private"}/${category}`);
      const listing = await listAll(prefix);
      const entries = ["property-attachments","property-scenes","property-tours"].includes(category)
        ? [...listing.items.map(item => ({ item, scopeId: "" })), ...(await Promise.all(listing.prefixes.map(async folder => (await listAll(folder)).items.map(item => ({ item, scopeId: folder.name }))))).flat()]
        : listing.items.map(item => ({ item, scopeId: "" }));
      return entries.map(({item,scopeId})=>({item,scopeId,category,isPublic}));
    }));
    const entries=groups.flat();
    if(entries.length>maxFiles) throw Error("Muitas mídias no ZIP (limite "+maxFiles+").");
    const meta=await Promise.all(entries.map(async entry=>({...entry,metadata:await getMetadata(entry.item)})));
    if(meta.reduce((sum,entry)=>sum+Number(entry.metadata.size||0),0)>maxBytes)
      throw Error("Mídias excedem o limite do ZIP. Nenhum backup parcial foi gerado.");
    const records=[];
    for(const {item,scopeId,category,isPublic,metadata} of meta) {
      const bytes=await getBytes(item,metadata.size);
      if(bytes.byteLength!==metadata.size) throw Error("Mídia alterada durante o backup. Tente novamente.");
      records.push({tenantId,id:item.name,name:metadata.customMetadata?.name || item.name,size:metadata.size,type:metadata.contentType,date:metadata.customMetadata?.date || metadata.timeCreated,category,public:isPublic,scopeId,blob:new Blob([bytes],{type:metadata.contentType})});
    }
    return records;
  },
  async replace(tenantId, records) {
    const previous = await this.snapshot(tenantId);
    try {
      for (const item of previous) await this.remove(tenantId,item.id,item.category,item.public,item.scopeId);
      for (const item of records) {
        const target = ref(firebase.storage,path(tenantId,item.id,item.category,item.public,item.scopeId || ""));
        await uploadBytes(target,item.blob,{contentType:item.type,customMetadata:{tenantId,id:item.id,category:item.category,name:item.name,date:item.date,scopeId:item.scopeId || ""}});
      }
      await mediaCache.removeTenant(tenantId);
      return true;
    } catch (error) {
      const current = await this.snapshot(tenantId).catch(()=>[]);
      await Promise.all(current.map(item=>this.remove(tenantId,item.id,item.category,item.public,item.scopeId).catch(()=>{})));
      for (const item of previous) {
        const target = ref(firebase.storage,path(tenantId,item.id,item.category,item.public,item.scopeId || ""));
        await uploadBytes(target,item.blob,{contentType:item.type,customMetadata:{tenantId,id:item.id,category:item.category,name:item.name,date:item.date,scopeId:item.scopeId || ""}}).catch(()=>{});
      }
      await mediaCache.removeTenant(tenantId);
      throw error;
    }
  },
};
export const firebaseMediaEnabled = isFirebase;


