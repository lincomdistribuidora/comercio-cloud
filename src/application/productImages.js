import { repository } from "./repository";
import { localFileStore } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
/** Imagens ficam como blobs por empresa; nenhum base64 entra no cadastro ou CSV. */
export const productImages = {
  async read(tenantId, id) {
    if (isFirebase) return null;
    await repository.assertProductAccess(tenantId, false, id);
    return localFileStore.download(tenantId, id);
  },
  async upload(tenantId, file) {
    if (isFirebase) throw Error("Storage será integrado na etapa Firebase.");
    await repository.assertProductAccess(tenantId, true);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Use imagem PNG, JPEG ou WebP de até 5 MB.");
    return localFileStore.upload(tenantId, file);
  },
  async remove(tenantId, id) {
    await repository.assertProductAccess(tenantId, true);
    return localFileStore.remove(tenantId, id);
  },
};
