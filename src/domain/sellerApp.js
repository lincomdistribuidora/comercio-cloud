import { employeeLoginPath } from "./employeeAccess.js";

export const SELLER_APP_ROOT = "/vendedor/";
export function isSellerAppPath(pathname = "") {
  return pathname === "/vendedor" || pathname.startsWith(SELLER_APP_ROOT);
}
export function sellerAppUrl(loginPath = "") {
  const path = employeeLoginPath(loginPath);
  return SELLER_APP_ROOT + (path ? "#" + path : "");
}
export function sellerMediaUrl(tenantId, id, pathname = "") {
  return `/__orbita-media/${encodeURIComponent(tenantId)}/${encodeURIComponent(id)}` +
    (isSellerAppPath(pathname) ? "?session=seller" : "");
}
