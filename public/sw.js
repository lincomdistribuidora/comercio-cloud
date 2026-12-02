const CACHE_NAME = "orbita-app-shell-v5";
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/orbita-icon.svg", "/orbita-icon-192.png", "/orbita-icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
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
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(destination);
        return client.focus();
      }
    }
    return self.clients.openWindow(destination);
  }));
});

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

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const contentType = response.headers.get("content-type") || "";
          if (response.ok && /^text\/html(?:;|$)/i.test(contentType)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          }
          return response;
        })
        .catch(async () => (await caches.match("/index.html")) || Response.error()),
    );
    return;
  }

  // Cacheia apenas assets gerados pelo build de produção do Vite.
  // Módulos e dependências temporárias do servidor local nunca entram neste cache.
  if (url.pathname.startsWith("/assets/") && /\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const isScript = /\.(?:m?js)$/i.test(url.pathname);
      const isStylesheet = /\.css$/i.test(url.pathname);
      const isValidAsset = (response) => {
        if (!response || !response.ok) return false;
        const contentType = (response.headers.get("content-type") || "").toLowerCase();
        if (isScript) return /^(?:text|application)\/(?:javascript|ecmascript)(?:;|$)/.test(contentType);
        if (isStylesheet) return /^text\/css(?:;|$)/.test(contentType);
        return !/^text\/html(?:;|$)/.test(contentType);
      };

      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (isValidAsset(cached)) return cached;
      if (cached) await cache.delete(request);

      try {
        const response = await fetch(request);
        if (!isValidAsset(response)) {
          // A página HTML nunca deve ser executada ou salva como um módulo JavaScript.
          return isScript || isStylesheet ? Response.error() : response;
        }
        cache.put(request, response.clone()).catch(() => {});
        return response;
      } catch {
        return Response.error();
      }
    })());
  }
});
