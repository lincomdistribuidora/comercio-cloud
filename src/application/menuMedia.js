import { isFirebase } from "../infrastructure/firebase";
import { repository } from "./repository";
import { localFileStore, validateFile } from "../infrastructure/localFileStore";
import { syncPublicLogo } from "./publicLogo";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
export const menuMedia = {
  async upload(tenantId, file) {
    
    if (!isFirebase) await repository.assertWebsiteAccess(tenantId);
    validateFile(file);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Use PNG, JPEG ou WebP de até 5 MB.");
    const bitmap = await createImageBitmap(file).catch(() => {
      throw Error("Imagem inválida.");
    });
    bitmap.close();
    return isFirebase
      ? firebaseMediaStore.upload(tenantId,file,"menus",true,true)
      : localFileStore.upload(tenantId, file);
  },
  async sync(tenantId, menu) {
    if (isFirebase) return true;
    for (const id of new Set(
      [menu.coverImageId, ...menu.items.map((i) => i.imageId)].filter(Boolean),
    ))
      await syncPublicLogo(tenantId, id);
  },
};
