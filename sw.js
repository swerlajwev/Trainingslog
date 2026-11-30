const CACHE = "trainingslog-v60";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("trainingslog-v") && k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate" || e.request.destination === "document") {
    e.respondWith(
      fetch(e.request)
        .then((res) => { const clone = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, clone)); return res; })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const fetchPromise = fetch(e.request)
        .then((res) => { if (res && res.ok) { const clone = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, clone)); } return res; })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

/* ===== Pausen-Benachrichtigung ===== */
const REST_TAG = "trainingslog-rest";
const hhmm = (t) => new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });

self.addEventListener("notificationclick", (e) => {
  const n = e.notification;
  if (e.action === "setstart") {
    const t = Date.now();
    e.waitUntil((async () => {
      // falls die App gerade zu ist: im Cache merken, die App holt es beim Öffnen ab
      const c = await caches.open("trainingslog-pending");
      await c.put("./pending-setstart", new Response(String(t)));
      const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      list.forEach((cl) => cl.postMessage({ type: "setstart", t }));
      n.close();
      await self.registration.showNotification("SATZ LÄUFT seit " + hhmm(t), {
        body: "Wiederholungen nach dem Satz in der App eintragen.",
        tag: REST_TAG, renotify: false, silent: true, actions: [],
        icon: "./icon-192.png", badge: "./icon-192.png"
      });
    })());
    return;
  }
  // Tippen auf die Benachrichtigung: App öffnen
  n.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const cl of list) { if ("focus" in cl) return cl.focus(); }
    if (self.clients.openWindow) return self.clients.openWindow("./");
  })());
});
