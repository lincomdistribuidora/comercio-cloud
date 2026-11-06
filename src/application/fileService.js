import { repository } from "./repository";
import { localFileStore } from "../infrastructure/localFileStore.js";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
/** Porta de armazenamento; modo Firebase permanece bloqueado até a integração futura. */
async function authorize(tenantId) {
  if (!isFirebase) await repository.assertFileAccess(tenantId);
}
export const fileService = {
  /** Confere acesso na sessão atual antes de listar. */
  async list(tenantId) {
    await authorize(tenantId);
    return isFirebase ? firebaseMediaStore.list(tenantId,"files") : localFileStore.list(tenantId);
  },
  /** Mantém a autorização fora da camada de IndexedDB. */
  async upload(tenantId, file) {
    await authorize(tenantId);
    return isFirebase ? firebaseMediaStore.upload(tenantId,file,"files",false,false) : localFileStore.upload(tenantId, file);
  },
  /** Entrega um blob para download sem URL pública permanente. */
  async download(tenantId, id) {
    await authorize(tenantId);
    return isFirebase ? firebaseMediaStore.read(tenantId,id,"files",false) : localFileStore.download(tenantId, id);
  },
  /** Revalida capacidade inclusive depois de uma troca de sessão. */
  async remove(tenantId, id) {
    await authorize(tenantId);
    return isFirebase ? firebaseMediaStore.remove(tenantId,id,"files",false) : localFileStore.remove(tenantId, id);
  },
};
