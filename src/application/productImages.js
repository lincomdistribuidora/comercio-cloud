import { repository } from "./repository";
import { localFileStore } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
/** Imagens ficam como blobs por empresa; nenhum base64 entra no cadastro ou CSV. */
export const productImages = {
  async read(tenantId, id) {
    if (isFirebase) return id ? firebaseMediaStore.read(tenantId,id,"products",false) : null;
    await repository.assertProductAccess(tenantId, false, id);
    return localFileStore.download(tenantId, id);
  },
  async upload(tenantId, file) {
    
    if (!isFirebase) await repository.assertProductAccess(tenantId, true);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Use imagem PNG, JPEG ou WebP de até 5 MB.");
    return isFirebase
      ? firebaseMediaStore.upload(tenantId,file,"products",false,true)
      : localFileStore.upload(tenantId, file);
  },
  async remove(tenantId, id) {
    if (!isFirebase) await repository.assertProductAccess(tenantId, true);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId,id,"products",false)
      : localFileStore.remove(tenantId, id);
  },
};
