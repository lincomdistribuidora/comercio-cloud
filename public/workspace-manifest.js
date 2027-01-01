/* Shared by the service worker and Vite's manifest endpoint. No credentials or user IDs. */
globalThis.orbitaWorkspaceManifest = function (params, origin = "") {
  const role = params.get("role");
  const tenant = params.get("tenant") || "";
  const name = (params.get("name") || "").trim().slice(0, 100);
  const store = params.get("store") || "";
  if (!["adm", "seller"].includes(role) || !/^[a-zA-Z0-9_-]{1,150}$/.test(tenant) || !name) return null;
  const root = role === "adm" ? "/adm/" : "/vendedor/";
  const scope = root + tenant + "/";
  const id = root + "?tenant=" + encodeURIComponent(tenant);
  const query = new URLSearchParams({ tenant });
  if (/^\/[a-z0-9-]+\/[a-z0-9-]+\/login$/.test(store)) query.set("store", store);
  const label = "Órbita " + (role === "adm" ? "ADM" : "VENDAS") + " - " + name;
  const icon = role === "adm" ? "orbita" : "seller";
  const manifestUrl = "/workspace-manifest.webmanifest?" + new URLSearchParams({ role, tenant, name, store });
  const fullId = path => origin ? new URL(path, origin).href : path;
  return {
    id,
    name: label, short_name: label, lang: "pt-BR",
    start_url: scope + "?" + query + "#/app", scope,
    prefer_related_applications: false,
    related_applications: [
      { platform: "webapp", url: manifestUrl, id: fullId(id) },
      { platform: "webapp", url: "/manifest.webmanifest", id: fullId("/") },
      { platform: "webapp", url: role === "adm" ? "/adm.webmanifest" : "/seller.webmanifest", id: fullId(root) },
    ],
    display: "standalone", display_override: ["standalone", "minimal-ui"],
    background_color: "#081321", theme_color: "#081321",
    icons: [192, 512].map(size => ({ src: "/" + icon + "-icon-" + size + ".png", sizes: size + "x" + size, type: "image/png", purpose: "any" })),
  };
};
