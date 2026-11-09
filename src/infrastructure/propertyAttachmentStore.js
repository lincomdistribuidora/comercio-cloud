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
  async url(tenantId, id) {\n    await authorize(tenantId);\n    if (isFirebase) return firebaseMediaStore.url(tenantId, id, "property-attachments", false);\n    const blob = await localFileStore.download(tenantId, id);\n    return blob ? URL.createObjectURL(blob) : "";\n  },\n  async remove(tenantId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId, id, "property-attachments", false)
      : localFileStore.remove(tenantId, id);
  },
};
