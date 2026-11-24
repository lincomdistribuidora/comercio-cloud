import { repository } from "../application/repository";
import { localFileStore } from "./localFileStore";
import { isFirebase } from "./firebase";
import { firebaseMediaStore } from "./firebaseMediaStore";

/** Arquivos privados exclusivos do histórico de atendimento imobiliário. */
async function authorize(tenantId) {
  if (!isFirebase) await repository.assertFileAccess(tenantId);
}

export const customerAttachmentStore = {
  async upload(tenantId, file) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.upload(tenantId, file, "customer-attachments", false, false)
      : localFileStore.upload(tenantId, file);
  },
  async download(tenantId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.read(tenantId, id, "customer-attachments", false)
      : localFileStore.download(tenantId, id);
  },
  async remove(tenantId, id) {
    await authorize(tenantId);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId, id, "customer-attachments", false)
      : localFileStore.remove(tenantId, id);
  },
};
