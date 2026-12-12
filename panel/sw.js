// Ağ önce: sayfa her açılışta güncel; çevrimdışıyken son kopya. Veri (api.github.com) ASLA önbelleğe alınmaz.
const HIST = "eagle-us-hist";                                         // grafik geçmişi parçaları (sürüm güncellemesinde silinmez)
const C = "eagle-us-panel-v100", OPEN = "eagle-us-open", RC = "eagle-us-rcpt";   // RC: 📶 alınan bildirim kayıtları (teslim ölçümü, sürümde silinmez)              // OPEN: bildirime dokunma isteği (sürüm güncellemesinde silinmez)
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(["./", "index.html", "manifest.json", "icon-192.png", "logo.png"]))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== OPEN && k !== HIST && k !== RC).map(k => caches.delete(k)))).then(() => caches.open(RC)).then(c => c.keys().then(ks => ks.some(k => k.url.includes("/rcpt/_since/")) || c.put("rcpt/_since/" + Date.now(), new Response("1")))).catch(() => {}).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method === "GET" && u.hostname === "gist.githubusercontent.com" && /\/h_\d\d\.json$/.test(u.pathname)) {   // önbellekten anında, ağdan tazele
    const net = caches.open(HIST).then(c => fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }));
    e.respondWith(caches.open(HIST).then(c => c.match(e.request)).then(hit => { if (hit) { e.waitUntil(net.catch(() => {})); return hit; } return net; }).catch(() => fetch(e.request)));
    return;
  }
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith("version.json")) return;   // sürüm denetimi her zaman ağdan
  // ağ önce, ama ağ 2,5 sn'de cevap vermezse önbellekteki kopya hemen açılır (ağ cevabı yine önbelleği tazeler)
  // sayfanın kendisi tarayıcının HTTP önbelleğini (GitHub Pages 10 dk) atlar → Push origin sonrası açılışta en son sürüm
  const nav = e.request.mode === "navigate" || /\/$|\.html$/.test(u.pathname);
  const net = fetch(nav ? new Request(u.href, { cache: "no-cache", credentials: "same-origin" }) : e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; });
  e.respondWith(Promise.race([net, new Promise(res => setTimeout(res, 2500))]).then(r => r || caches.match(e.request).then(c => c || net)).catch(() => caches.match(e.request)));
});

// BİLDİRİM KUTUSU (sayfa ile ortak — panel/index.html'deki nid/ndb ile aynı olmalı)
const nid = (cat, title, body) => cat + "|" + String(title || "").slice(0, 120) + "|" + String(body || "").slice(0, 80);
const ndb = () => new Promise((res, rej) => { const r = indexedDB.open("eagle", 1); r.onupgradeneeded = () => r.result.createObjectStore("notifs", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function nSave(n) {
  const db = await ndb();
  await new Promise(res => { const tx = db.transaction("notifs", "readwrite"), s = tx.objectStore("notifs"), g = s.get(n.id);
    g.onsuccess = () => { const o = g.result; s.put(o ? { ...o, body: (n.body || "").length > (o.body || "").length ? n.body : o.body } : n); };
    tx.oncomplete = tx.onerror = tx.onabort = res; });
}
// TELEFON BİLDİRİMİ: bot web push gönderir → bildirim (kutuya da kaydedilir); dokununca uygulamada o bildirim açılır
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: "EAGLE-EYE", body: e.data ? e.data.text() : "" }; }
  const n = { id: nid(d.tag || "eagle", d.title || "EAGLE-EYE", d.body), ts: d.ts || Date.now(), cat: d.tag || "eagle", title: d.title || "EAGLE-EYE", body: d.body || "", read: false };
  e.waitUntil(Promise.all([
    d.pid ? caches.open(RC).then(c => c.put("rcpt/" + encodeURIComponent(d.pid) + "/" + Date.now(), new Response("1"))).catch(() => {}) : null,   // 📶 teslim kaydı (kimlik/alış zamanı)
    nSave(n).catch(() => {}).then(() => clients.matchAll({ type: "window", includeUncontrolled: true })).then(ws => ws.forEach(w => w.postMessage({ notif: n.id }))),
    self.registration.showNotification(n.title, { body: n.body, tag: n.cat, icon: "icon-192.png", badge: "icon-192.png", renotify: true, data: { id: n.id } }),
  ]));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const id = e.notification.data?.id, url = "./" + (id ? "#/n/" + encodeURIComponent(id) : "");
  // KALICI İSTEK: iOS'ta anlık mesaj / açılış adresi kaybolabiliyor → açılacak bildirim önbelleğe yazılır, uygulama açılınca/öne gelince okur
  e.waitUntil(caches.open(OPEN).then(c => c.put("open.json", new Response(JSON.stringify({ id, t: Date.now() }), { headers: { "Content-Type": "application/json" } }))).catch(() => {}).then(() => clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ("focus" in w) { if (id) w.postMessage({ open: id }); return w.focus(); }
    return clients.openWindow(url);
  })));
});
