/* Service worker de BuscoRoomie (PWA).
 * Estrategia: network-first con caché de respaldo para poder abrir
 * la app sin conexión. Las llamadas a Supabase nunca se cachean. */
const CACHE = "buscoroomie-v1";
const SHELL = ["/", "/index.html", "/logo.png", "/favicon.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // Solo gestionamos GET del propio dominio. Nunca tocamos peticiones
  // externas (AdSense, Supabase, mapas): cachearlas rompe los anuncios,
  // incumple sus políticas y devuelve index.html donde no toca.
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() =>
        caches.match(e.request).then((hit) => hit ?? caches.match("/index.html"))
      )
  );
});

// Push real (desde la Edge Function send-push con VAPID)
self.addEventListener("push", (e) => {
  let data = { title: "BuscoRoomie", body: "Tienes novedades", url: "/app" };
  try {
    if (e.data) data = { ...data, ...e.data.json() };
  } catch (_) {}
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/favicon.png",
      badge: "/favicon.png",
      data: { url: data.url },
    })
  );
});

// Al tocar una notificación del sistema, abre la ruta indicada
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url ?? "/app/messages";
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      for (const c of clients) {
        if ("focus" in c) { c.navigate(url); return c.focus(); }
      }
      return self.clients.openWindow(url);
    })
  );
});
