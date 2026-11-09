import { repository } from "../application/repository";
import { localFileStore } from "./localFileStore";
import { isFirebase } from "./firebase";
import { firebaseMediaStore } from "./firebaseMediaStore";

async function authorize(tenantId) {
  if (!isFirebase) await repository.assertFileAccess(tenantId);
}

/** Fotos, documentos e contratos privados vinculados a imóveis. */
export const propertyAttachmentStore = {
  async upload(tenantId, file) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.upload(tenantId, file, "property-attachments", false, false)
      : localFileStore.upload(tenantId, file);
  },
  async download(tenantId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.read(tenantId, id, "property-attachments", false)
      : localFileStore.download(tenantId, id);
  },
  async remove(tenantId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId, id, "property-attachments", false)
      : localFileStore.remove(tenantId, id);
  },
};
