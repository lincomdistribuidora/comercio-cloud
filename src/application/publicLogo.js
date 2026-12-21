import { isSellerAppPath } from "../domain/sellerApp.js";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { localFileStore } from "../infrastructure/localFileStore";
/** Publica somente imagens vinculadas à logo ou aos cardápios por endpoint local autenticado; sem base64 no banco. */
export async function syncPublicLogo(tenantId, id) {
  if (!sharedLocal || !id) return;
  const blob = await localFileStore.download(tenantId, id);
  if (!blob) return; // Logo já sincronizada em outro navegador, ou mídia ainda local ausente.
  const response = await fetch(
    `/__orbita-media/${encodeURIComponent(tenantId)}/${encodeURIComponent(id)}`,
    {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": blob.type, ...(isSellerAppPath(window.location.pathname) ? { "X-Orbita-Session": "seller" } : {}) },
      body: blob,
    },
  );
  if (!response.ok)
    throw Error(
      "Não foi possível disponibilizar a logo no site local. Tente novamente.",
    );
}
