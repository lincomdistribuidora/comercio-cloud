import { repository } from "./repository";
import { localFileStore, validateFile } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
/** Blobs separados dos cadastros, reutilizados no ZIP com mídias da empresa. */
export const companyLogo = {
  async read(tenantId, id) {
    if (!id) return null;
    if (isFirebase) return firebaseMediaStore.read(tenantId,id,"logo",true);
    await repository.assertLogoAccess(tenantId, false, id);
    return localFileStore.download(tenantId, id);
  },
  async upload(tenantId, file) {
    
    if (!isFirebase) await repository.assertLogoAccess(tenantId, true);
    validateFile(file);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Use uma logo PNG, JPEG ou WebP de até 5 MB.");
    // Evita salvar arquivo com extensão de imagem que não possa ser exibido.
    const bitmap = await createImageBitmap(file).catch(() => {
      throw Error("Não foi possível abrir esta imagem. Escolha outra logo.");
    });
    bitmap.close();
    return isFirebase
      ? firebaseMediaStore.upload(tenantId,file,"logo",true,true)
      : localFileStore.upload(tenantId, file);
  },
  async discard(tenantId, id) {
    if (!isFirebase) await repository.assertLogoAccess(tenantId, true);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId,id,"logo",true)
      : localFileStore.remove(tenantId, id);
  },
};
