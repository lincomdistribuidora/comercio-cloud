import { cashBusinessDate } from "../../functions/src/domain/cashPolicy.js";
import { sellerPageAllowed } from "../../functions/src/domain/sellerWorkspaceAccess.js";

// O PDV e o cadastro consultam o catálogo completo no servidor. A cópia offline
// só é usada como fallback, nunca sobre uma resposta autorizada dessas páginas.
export const isCatalogWorkspace = page => ["sales","products","stock"].includes(page);
export const CATALOG_MAX_AGE_MS = 5 * 60_000;

// O menu de conexão não precisa estar na página Produtos para consultar o catálogo.
// O vendedor usa exclusivamente a projeção autorizada de vendas, sem custos.
export function catalogWorkspaceForMember(member, currentPage) {
  if (member?.role === "owner") return isCatalogWorkspace(currentPage) ? currentPage : "products";
  if (member?.role === "seller" && sellerPageAllowed(member, "sales")) return "sales";
  return "";
}

export function mergePreparedWorkspace(page, remote, prepared) {
  return !isCatalogWorkspace(page) && prepared?.revision === remote.revision
    ? { ...remote, ...prepared } : remote;
}

export function workspaceNeedsRefresh(page, cached, revision, today = cashBusinessDate(), now = Date.now()) {
  return !cached || cached.revision !== revision ||
    (isCatalogWorkspace(page) && (!Array.isArray(cached.value?.products) ||
      !cached.updatedAt || now - cached.updatedAt >= CATALOG_MAX_AGE_MS)) ||
    (page === "sales" && (cached.value?.settings?.cashRegisterStatus?.today !== today ||
      !Number.isInteger(cached.value?.settings?.cashRegisterStatus?.policyVersion)));
}

export function workspaceRevalidationMs(page, failed) {
  return failed || isCatalogWorkspace(page) ? 30_000 : 300_000;
}

// Nunca atribuir uma consulta do histórico de vendas à atualização do catálogo.
export function workspaceSyncDetail(key, page, cached, status = "ok") {
  const checkedAt = cached?.validatedAt || 0, lastUpdatedAt = cached?.updatedAt || 0;
  return { key, status, checkedAt, lastUpdatedAt, failedSince: cached?.failedSince || 0,
    ...(isCatalogWorkspace(page) ? { catalogCheckedAt: checkedAt, catalogFetchedAt: lastUpdatedAt,
      catalogCount: Array.isArray(cached?.value?.products)
        ? cached.value.products.filter(product => !product.archived).length : null } : {}) };
}

// A fila do proprietário pode projetar um produto na tela antes de ele existir
// no Firebase. Não confundir estes itens com o catálogo confirmado.
export function catalogQueueStatus(items) {
  const relevant = item => ["product","productImage","inventoryCount","movement"].includes(item.action) ||
    (["deleteItem","unarchiveItem"].includes(item.action) && item.payload?.collection === "products");
  const pending = items.filter(item => item.status === "pending" && relevant(item)).length;
  const failed = items.filter(item => item.status === "failed" && relevant(item)).length;
  return { pending, failed, blocked: items.some(item => item.status === "failed") };
}
