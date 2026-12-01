/* Service worker de Convivo (PWA instalable en móvil, tablet y ordenador).
 *
 * Estrategias:
 *  · /api/*            → nunca se cachea (datos privados y siempre frescos).
 *  · /assets/* (hash)  → caché primero: son inmutables.
 *  · Navegación        → red primero; sin conexión, la app (index.html).
 *  · Resto (iconos…)   → caché y actualización en segundo plano.
 * Solo se gestionan peticiones GET del propio dominio.
 */
const VERSION = "convivo-v2";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

async function networkFirst(request) {
  try {
    const res = await fetch(request);
    const cache = await caches.open(VERSION);
    cache.put("/index.html", res.clone());
    return res;
  } catch {
    return (await caches.match("/index.html")) || Response.error();
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) (await caches.open(VERSION)).put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  const fresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    e.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    e.respondWith(cacheFirst(request));
    return;
  }
  e.respondWith(staleWhileRevalidate(request));
});

// Notificaciones push (Web Push estándar)
self.addEventListener("push", (e) => {
  let data = { title: "Convivo", body: "Tienes novedades", url: "/app" };
  try {
    if (e.data) data = { ...data, ...e.data.json() };
  } catch {
    /* carga no JSON: se usa el texto por defecto */
  }
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/maskable-192.png",
      data: { url: data.url },
    }),
  );
});

// Al tocar una notificación, abre (o enfoca) la app en la ruta indicada
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url ?? "/app/messages";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const client = clients.find((c) => "focus" in c);
      if (client) {
        client.navigate(url);
        return client.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
