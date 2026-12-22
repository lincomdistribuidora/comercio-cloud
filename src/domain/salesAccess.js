import { sellerPageAllowed } from "../../functions/src/domain/sellerWorkspaceAccess.js";

/** A consulta de vendas usa a página sales no servidor, inclusive em relatórios. */
export function salesSubscriptionAllowed(member, page) {
  return Boolean(member && ["sales", "reports"].includes(page) &&
    sellerPageAllowed(member, page) && sellerPageAllowed(member, "sales"));
}
