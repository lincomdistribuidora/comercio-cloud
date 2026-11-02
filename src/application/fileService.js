import { repository } from "./repository";
import { localFileStore } from "../infrastructure/localFileStore.js";
import { isFirebase } from "../infrastructure/firebase";
/** Porta de armazenamento; modo Firebase permanece bloqueado até a integração futura. */
async function authorize(tenantId) {
  if (isFirebase)
    throw new Error(
      "Arquivos no Firebase serão habilitados após configurar Storage e suas regras.",
    );
  await repository.assertFileAccess(tenantId);
}
export const fileService = {
  /** Confere acesso na sessão atual antes de listar. */
  async list(tenantId) {
    await authorize(tenantId);
    return localFileStore.list(tenantId);
  },
  /** Mantém a autorização fora da camada de IndexedDB. */
  async upload(tenantId, file) {
    await authorize(tenantId);
    return localFileStore.upload(tenantId, file);
  },
  /** Entrega um blob para download sem URL pública permanente. */
  async download(tenantId, id) {
    await authorize(tenantId);
    return localFileStore.download(tenantId, id);
  },
  /** Revalida capacidade inclusive depois de uma troca de sessão. */
  async remove(tenantId, id) {
    await authorize(tenantId);
    return localFileStore.remove(tenantId, id);
  },
};
