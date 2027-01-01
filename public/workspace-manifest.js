/* Shared by the service worker and Vite's manifest endpoint. No credentials or user IDs. */
globalThis.orbitaWorkspaceManifest = function (params) {
  const role = params.get("role");
  const tenant = params.get("tenant") || "";
  const name = (params.get("name") || "").trim().slice(0, 100);
  const store = params.get("store") || "";
  if (!["adm", "seller"].includes(role) || !/^[a-zA-Z0-9_-]{1,150}$/.test(tenant) || !name) return null;
  const root = role === "adm" ? "/adm/" : "/vendedor/";
  const query = new URLSearchParams({ tenant });
  if (/^\/[a-z0-9-]+\/[a-z0-9-]+\/login$/.test(store)) query.set("store", store);
  const label = "Órbita " + (role === "adm" ? "ADM" : "VENDAS") + " - " + name;
  const icon = role === "adm" ? "orbita" : "seller";
  return {
    id: root + "?tenant=" + encodeURIComponent(tenant),
    name: label, short_name: label, lang: "pt-BR",
    start_url: root + "?" + query + "#/app", scope: root,
    display: "standalone", display_override: ["standalone", "minimal-ui"],
    background_color: "#081321", theme_color: "#081321",
    icons: [192, 512].map(size => ({ src: "/" + icon + "-icon-" + size + ".png", sizes: size + "x" + size, type: "image/png", purpose: "any" })),
  };
};
