import { repository } from "../application/repository";
import { localFileStore } from "./localFileStore";
import { isFirebase } from "./firebase";
import { firebaseMediaStore } from "./firebaseMediaStore";

async function authorize(tenantId) {
  if (!isFirebase) await repository.assertFileAccess(tenantId);
}

/** Mídias privadas de captação e modelos 3D públicos de imóveis publicados. */
export const propertyAttachmentStore = {
  async upload(tenantId, file, propertyId = "") {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.upload(tenantId, file, "property-attachments", false, false, propertyId)
      : localFileStore.upload(tenantId, file);
  },
  async download(tenantId, id, propertyId = "") {
    await authorize(tenantId);
    if (!isFirebase) return localFileStore.download(tenantId, id);
    if (!propertyId) return firebaseMediaStore.read(tenantId, id, "property-attachments", false);
    try { return await firebaseMediaStore.read(tenantId, id, "property-attachments", false, propertyId); }
    catch { return firebaseMediaStore.read(tenantId, id, "property-attachments", false); }
  },
  async url(tenantId, id, propertyId = "") {
    await authorize(tenantId);
    if (isFirebase) {
      if (!propertyId) return firebaseMediaStore.url(tenantId, id, "property-attachments", false);
      try { return await firebaseMediaStore.url(tenantId, id, "property-attachments", false, propertyId); }
      catch { return firebaseMediaStore.url(tenantId, id, "property-attachments", false); }
    }
    const blob = await localFileStore.download(tenantId, id);
    return blob ? URL.createObjectURL(blob) : "";
  },
  async uploadScene(tenantId, propertyId, file) {
    await authorize(tenantId);
    const sceneFile = file.type === "model/gltf-binary" ? file : new File([file], file.name, { type: "model/gltf-binary" });
    return isFirebase
      ? firebaseMediaStore.upload(tenantId, sceneFile, "property-scenes", true, false, propertyId)
      : localFileStore.upload(tenantId, sceneFile);
  },
  async uploadTourPanorama(tenantId, propertyId, file) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.upload(tenantId, file, "property-tours", true, true, propertyId)
      : localFileStore.upload(tenantId, file);
  },
  async tourPanoramaUrl(tenantId, propertyId, id, isPublic = false) {
    if (isFirebase) return firebaseMediaStore.url(tenantId, id, "property-tours", isPublic, propertyId);
    const blob = await localFileStore.download(tenantId, id);
    return blob ? URL.createObjectURL(blob) : "";
  },
  async removeTourPanorama(tenantId, propertyId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId, id, "property-tours", true, propertyId)
      : localFileStore.remove(tenantId, id);
  },
  async sceneUrl(tenantId, propertyId, id, isPublic = false) {
    if (isFirebase) return firebaseMediaStore.url(tenantId, id, "property-scenes", isPublic, propertyId);
    const blob = await localFileStore.download(tenantId, id);
    return blob ? URL.createObjectURL(blob) : "";
  },
  async removeScene(tenantId, propertyId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId, id, "property-scenes", true, propertyId)
      : localFileStore.remove(tenantId, id);
  },
  async remove(tenantId, id, propertyId = "") {
    await authorize(tenantId);
    if (!isFirebase) return localFileStore.remove(tenantId, id);
    if (!propertyId) return firebaseMediaStore.remove(tenantId, id, "property-attachments", false);
    try { return await firebaseMediaStore.remove(tenantId, id, "property-attachments", false, propertyId); }
    catch { return firebaseMediaStore.remove(tenantId, id, "property-attachments", false); }
  },
};
