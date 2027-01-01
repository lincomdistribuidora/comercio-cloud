importScripts("/workspace-manifest.js");
const CACHE_NAME = "orbita-app-shell-__ORBITA_BUILD_ID__";
const PRECACHE_ASSETS = /*__ORBITA_ASSETS__*/ [];
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/seller.webmanifest", "/adm.webmanifest", "/adm/index.html", "/workspace-manifest.js", "/vendedor/index.html", "/seller-icon.svg", "/seller-icon-192.png", "/seller-icon-512.png", "/orbita-icon.svg", "/orbita-icon-192.png", "/orbita-icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_SHELL);
        await Promise.all(PRECACHE_ASSETS.map(async (path) => {
          const response = await fetch(path, { cache: "reload" });
          if (!hasExpectedAssetType(path, response)) throw Error("Asset inválido: " + path);
          await cache.put(path, response);
        }));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("orbita-app-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("push", (event) => {
  let message = {};
  try { message = event.data?.json() || {}; } catch {}
  const notification = message.notification || message.data || {};
  const data = message.data || {};
  const title = notification.title || message.title || "Órbita";
  const body = notification.body || message.body || "Você tem um novo aviso.";
  const target = typeof data.link === "string" && data.link.startsWith("/") && !data.link.startsWith("//")
    ? data.link
    : "/#/home";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: "/orbita-icon-192.png",
    badge: "/orbita-icon-192.png",
    tag: "orbita-" + String(data.category || "alert"),
    data: { link: target },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.link;
  const safeTarget = typeof target === "string" && target.startsWith("/") && !target.startsWith("//")
    ? target
    : "/#/home";
  const destination = new URL(safeTarget, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
    for (const client of clients) {
      const existing = new URL(client.url);
      const next = new URL(destination);
      const appRole = path => /^\/adm(?:\/|$)/.test(path) ? "adm" : /^\/vendedor(?:\/|$)/.test(path) ? "seller" : "web";
      if (existing.origin === self.location.origin && appRole(existing.pathname) === appRole(next.pathname) &&
          existing.searchParams.get("tenant") === next.searchParams.get("tenant")) {
        await client.navigate(destination);
        return client.focus();
      }
    }
    return self.clients.openWindow(destination);
  }));
});

function expectedAssetMime(pathname) {
  if (/\.js$/i.test(pathname)) return "text/javascript";
  if (/\.css$/i.test(pathname)) return "text/css";
  if (/\.svg$/i.test(pathname)) return "image/svg+xml";
  if (/\.png$/i.test(pathname)) return "image/png";
  if (/\.(?:jpg|jpeg)$/i.test(pathname)) return "image/jpeg";
  if (/\.webp$/i.test(pathname)) return "image/webp";
  if (/\.woff2$/i.test(pathname)) return "font/woff2";
  if (/\.woff$/i.test(pathname)) return "font/woff";
  return "application/octet-stream";
}

function hasExpectedAssetType(pathname, response) {
  if (!response.ok) return false;
  const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (/\.js$/i.test(pathname)) return /javascript|ecmascript/.test(contentType);
  if (/\.css$/i.test(pathname)) return contentType === "text/css";
  if (/\.svg$/i.test(pathname)) return contentType === "image/svg+xml";
  if (/\.(?:png|jpg|jpeg|webp)$/i.test(pathname)) return contentType.startsWith("image/");
  if (/\.woff2?$/i.test(pathname)) return contentType.startsWith("font/") || contentType === "application/font-woff" || contentType === "application/octet-stream";
  return false;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Nunca armazenar chamadas de API, autenticação ou dados comerciais.
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("authorization") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/__/") ||
    url.pathname.startsWith("/oauth/")
  ) return;

  if (url.pathname === "/workspace-manifest.webmanifest") {
    const manifest = self.orbitaWorkspaceManifest(url.searchParams, url.origin);
    event.respondWith(Promise.resolve(new Response(JSON.stringify(manifest || {}), {
      status: manifest ? 200 : 400,
      headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" },
    })));
    return;
  }

  if (request.mode === "navigate") {
    const shellPath = /^\/adm(?:\/|$)/.test(url.pathname) ? "/adm/index.html" :
      /^\/vendedor(?:\/|$)/.test(url.pathname) ? "/vendedor/index.html" : "/index.html";
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(shellPath, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(shellPath)) || Response.error()),
    );
    return;
  }

  // Cacheia apenas assets gerados pelo build de produção do Vite.
  // Módulos e dependências temporárias do servidor local nunca entram neste cache.
  if (url.pathname.startsWith("/assets/") && /\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached && hasExpectedAssetType(url.pathname, cached)) return cached;
      if (cached) await cache.delete(request);

      const response = await fetch(request);
      if (!hasExpectedAssetType(url.pathname, response)) {
        // A SPA fallback can return index.html with status 200 for a missing JS/CSS chunk.
        // Never cache or expose that HTML as an executable asset.
        return new Response("Asset não encontrado ou tipo de conteúdo inválido.", {
          status: 404,
          headers: { "Content-Type": expectedAssetMime(url.pathname), "Cache-Control": "no-store" },
        });
      }
      await cache.put(request, response.clone());
      return response;
    })());
  }
});


