// Ağ önce: sayfa her açılışta güncel; çevrimdışıyken son kopya. Veri (api.github.com) ASLA önbelleğe alınmaz.
const C = "eagle-us-panel-v22";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(["./", "index.html", "manifest.json", "icon-192.png", "logo.png"]))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});

// TELEFON BİLDİRİMİ: bot web push gönderir → bildirim; dokununca panel açılır
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: "EAGLE-EYE", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "EAGLE-EYE", { body: d.body || "", tag: d.tag || "eagle", icon: "icon-192.png", badge: "icon-192.png", renotify: true }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => { for (const w of ws) if ("focus" in w) return w.focus(); return clients.openWindow("./"); }));
});
