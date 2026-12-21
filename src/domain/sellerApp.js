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

/** Endereços distintos permitem ao Chrome promover a segunda instalação. */
export function sellerAppOrigin(location, configured = "") {
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" && !url.username && !url.password &&
          url.pathname === "/" && !url.search && !url.hash) return url.origin;
    } catch { /* Usa o endereço local quando a configuração é inválida. */ }
  }
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    const url = new URL(location.origin);
    url.hostname = host === "localhost" ? "127.0.0.1" : "localhost";
    return url.origin;
  }
  return location.origin;
}
