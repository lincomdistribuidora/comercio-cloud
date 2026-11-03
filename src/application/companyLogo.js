import { repository } from "./repository";
import { localFileStore, validateFile } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
/** Blobs separados dos cadastros, reutilizados no ZIP com mídias da empresa. */
export const companyLogo = {
  async read(tenantId, id) {
    if (isFirebase || !id) return null;
    await repository.assertLogoAccess(tenantId, false, id);
    return localFileStore.download(tenantId, id);
  },
  async upload(tenantId, file) {
    if (isFirebase) throw Error("Storage será integrado na etapa Firebase.");
    await repository.assertLogoAccess(tenantId, true);
    validateFile(file);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Use uma logo PNG, JPEG ou WebP de até 5 MB.");
    // Evita salvar arquivo com extensão de imagem que não possa ser exibido.
    const bitmap = await createImageBitmap(file).catch(() => {
      throw Error("Não foi possível abrir esta imagem. Escolha outra logo.");
    });
    bitmap.close();
    return localFileStore.upload(tenantId, file);
  },
  async discard(tenantId, id) {
    await repository.assertLogoAccess(tenantId, true);
    return localFileStore.remove(tenantId, id);
  },
};
