import { cashBusinessDate } from "../../functions/src/domain/cashPolicy.js";

// A projeção offline não contém o estado atual do caixa nem substitui o PDV online.
export function mergePreparedWorkspace(page, remote, prepared) {
  return page !== "sales" && prepared?.revision === remote.revision
    ? { ...remote, ...prepared } : remote;
}

export function workspaceNeedsRefresh(page, cached, revision, today = cashBusinessDate()) {
  return !cached || cached.revision !== revision ||
    (page === "sales" && (cached.value?.settings?.cashRegisterStatus?.today !== today ||
      !Number.isInteger(cached.value?.settings?.cashRegisterStatus?.policyVersion)));
}

export function workspaceRevalidationMs(page, failed) {
  return failed ? 30_000 : page === "sales" ? 30_000 : 300_000;
}
