import { ref, uploadBytes, getBytes, getDownloadURL, deleteObject, listAll, getMetadata } from "firebase/storage";
import { firebase, isFirebase } from "./firebase";
import { mediaCache } from "./mediaCache";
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
export const firebaseMediaStore = {
  async upload(tenantId, file, category, isPublic = false, imagesOnly = false, scopeId = "") {
    validate(file, imagesOnly);
    const id = crypto.randomUUID(), date = new Date().toISOString();
    const target = ref(firebase.storage, path(tenantId,id,category,isPublic,scopeId));
    await uploadBytes(target, file, { contentType:file.type, customMetadata:{tenantId,id,category,name:file.name,date,scopeId} });
    return {id,name:file.name,size:file.size,type:file.type,date,category,public:isPublic};
  },
  async read(tenantId,id,category,isPublic = false,scopeId = "") {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    const cacheKey = mediaCache.makeKey(tenantId,id,category,isPublic,uid);
    const cached = await mediaCache.get(cacheKey);
    if (cached) return cached;
    const target = ref(firebase.storage,path(tenantId,id,category,isPublic,scopeId));
    const [metadata,bytes] = await Promise.all([getMetadata(target),getBytes(target)]);
    const blob = new Blob([bytes],{type:metadata.contentType || "application/octet-stream"});
    await mediaCache.put(cacheKey,tenantId,blob);
    return blob;
  },
  async url(tenantId,id,category,isPublic = false,scopeId = "") {
    return getDownloadURL(ref(firebase.storage,path(tenantId,id,category,isPublic,scopeId)));
  },
  async remove(tenantId,id,category,isPublic = false,scopeId = "") {
    await deleteObject(ref(firebase.storage,path(tenantId,id,category,isPublic,scopeId)));
    await mediaCache.removeObject(tenantId,id,category,isPublic);
    return true;
  },
  async list(tenantId,category) {
    const result = await listAll(ref(firebase.storage,`tenants/${tenantId}/private/${category}`));
    return Promise.all(result.items.map(async item => {
      const m = await getMetadata(item);
      return {id:item.name,name:m.customMetadata?.name || item.name,size:m.size,type:m.contentType,date:m.customMetadata?.date || m.timeCreated,category};
    })).then(rows => rows.sort((a,b)=>b.date.localeCompare(a.date)));
  },
  async snapshot(tenantId) {
    const categories = ["logo","products","menus","files","customer-attachments","property-attachments"];
    const groups = await Promise.all(categories.map(async category => {
      const isPublic = category === "logo" || category === "menus";
      const prefix = ref(firebase.storage,`tenants/${tenantId}/${isPublic ? "public" : "private"}/${category}`);
      const listing = await listAll(prefix);
      const entries = category === "property-attachments"
        ? [...listing.items.map(item => ({ item, scopeId: "" })), ...(await Promise.all(listing.prefixes.map(async folder => (await listAll(folder)).items.map(item => ({ item, scopeId: folder.name }))))).flat()]
        : listing.items.map(item => ({ item, scopeId: "" }));
      return Promise.all(entries.map(async ({ item, scopeId }) => {
        const [metadata, bytes] = await Promise.all([getMetadata(item),getBytes(item)]);
        return {tenantId,id:item.name,name:metadata.customMetadata?.name || item.name,size:metadata.size,type:metadata.contentType,date:metadata.customMetadata?.date || metadata.timeCreated,category,public:isPublic,scopeId,blob:new Blob([bytes],{type:metadata.contentType})};
      }));
    }));
    return groups.flat();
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
