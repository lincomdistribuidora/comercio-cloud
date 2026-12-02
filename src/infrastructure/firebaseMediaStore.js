import { ref, uploadBytes, getBytes, getDownloadURL, deleteObject, listAll, getMetadata } from "firebase/storage";
import { firebase, isFirebase } from "./firebase";
import { mediaCache } from "./mediaCache";
const LIMIT = 20 * 1024 * 1024;
const TYPES = ["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
function path(tenantId, id, category, isPublic = false) {
  if (!tenantId || tenantId.includes("/") || !id || !/^[a-zA-Z0-9-]{1,128}$/.test(id) || !["logo","products","menus","files","customer-attachments","property-attachments"].includes(category)) throw Error("Identificador de mídia inválido.");
  return `tenants/${tenantId}/${isPublic ? "public" : "private"}/${category}/${id}`;
}
function validate(file, imagesOnly = false) {
  if (!file || !(imagesOnly ? TYPES.slice(0,3) : TYPES).includes(file.type)) throw Error("Tipo de arquivo não permitido.");
  if (file.size < 1 || file.size > LIMIT) throw Error("O arquivo deve ter até 20 MB.");
}
export const firebaseMediaStore = {
  async upload(tenantId, file, category, isPublic = false, imagesOnly = false) {
    validate(file, imagesOnly);
    const id = crypto.randomUUID(), date = new Date().toISOString();
    const target = ref(firebase.storage, path(tenantId,id,category,isPublic));
    await uploadBytes(target, file, { contentType:file.type, customMetadata:{tenantId,id,category,name:file.name,date} });
    return {id,name:file.name,size:file.size,type:file.type,date,category,public:isPublic};
  },
  async read(tenantId,id,category,isPublic = false) {
    const uid = firebase.auth.currentUser?.uid || "anonymous";
    const cacheKey = mediaCache.makeKey(tenantId,id,category,isPublic,uid);
    const cached = await mediaCache.get(cacheKey);
    if (cached) return cached;
    const target = ref(firebase.storage,path(tenantId,id,category,isPublic));
    const [metadata,bytes] = await Promise.all([getMetadata(target),getBytes(target)]);
    const blob = new Blob([bytes],{type:metadata.contentType || "application/octet-stream"});
    await mediaCache.put(cacheKey,tenantId,blob);
    return blob;
  },
  async url(tenantId,id,category,isPublic = false) {
    return getDownloadURL(ref(firebase.storage,path(tenantId,id,category,isPublic)));
  },
  async remove(tenantId,id,category,isPublic = false) {
    await deleteObject(ref(firebase.storage,path(tenantId,id,category,isPublic)));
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
      return Promise.all(listing.items.map(async item => {
        const [metadata, bytes] = await Promise.all([getMetadata(item),getBytes(item)]);
        return {tenantId,id:item.name,name:metadata.customMetadata?.name || item.name,size:metadata.size,type:metadata.contentType,date:metadata.customMetadata?.date || metadata.timeCreated,category,public:isPublic,blob:new Blob([bytes],{type:metadata.contentType})};
      }));
    }));
    return groups.flat();
  },
  async replace(tenantId, records) {
    const previous = await this.snapshot(tenantId);
    try {
      for (const item of previous) await this.remove(tenantId,item.id,item.category,item.public);
      for (const item of records) {
        const target = ref(firebase.storage,path(tenantId,item.id,item.category,item.public));
        await uploadBytes(target,item.blob,{contentType:item.type,customMetadata:{tenantId,id:item.id,category:item.category,name:item.name,date:item.date}});
      }
      await mediaCache.removeTenant(tenantId);
      return true;
    } catch (error) {
      const current = await this.snapshot(tenantId).catch(()=>[]);
      await Promise.all(current.map(item=>this.remove(tenantId,item.id,item.category,item.public).catch(()=>{})));
      for (const item of previous) {
        const target = ref(firebase.storage,path(tenantId,item.id,item.category,item.public));
        await uploadBytes(target,item.blob,{contentType:item.type,customMetadata:{tenantId,id:item.id,category:item.category,name:item.name,date:item.date}}).catch(()=>{});
      }
      await mediaCache.removeTenant(tenantId);
      throw error;
    }
  },
};
export const firebaseMediaEnabled = isFirebase;