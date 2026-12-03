import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// SERVİS ÇALIŞANI: bildirim gösterilir, dokununca kalıcı açma isteği yazılır, sürüm güncellemesinde istek/kutu silinmez
test("sw: push → bildirim · dokun → kalıcı açma isteği + açık pencereye mesaj · güncellemede OPEN önbelleği kalır", async () => {
  const store = new Map(), L = {}, shown = [], msgs = [], deleted = [];
  const caches = { open: async n => ({ put: async (k, r) => store.set(n + "|" + k, await r.text()), match: async () => undefined, addAll: async () => {} }),
    keys: async () => ["eagle-us-panel-v1", "eagle-us-open"], delete: async k => deleted.push(k), match: async () => undefined };
  const self = { addEventListener: (t, f) => (L[t] = f), skipWaiting() {}, registration: { showNotification: async (t, o) => shown.push({ t, o }) }, clients: { claim: async () => {} } };
  const clients = { matchAll: async () => [{ focus: async () => 1, postMessage: m => msgs.push(m) }], openWindow: async u => msgs.push({ url: u }) };
  vm.runInNewContext(readFileSync(new URL("../panel/sw.js", import.meta.url), "utf8"), { self, caches, clients, fetch, Response, URL, Promise, Date, JSON, location: { origin: "https://x" } });
  let w = []; const ev = o => ({ ...o, waitUntil: p => w.push(p) });
  L.push(ev({ data: { json: () => ({ title: "🎯 NVDA CALL AL", body: "giriş 150", tag: "fikir" }) } })); await Promise.all(w);
  assert.equal(shown[0].t, "🎯 NVDA CALL AL"); assert.ok(shown[0].o.data.id.startsWith("fikir|"));
  w = []; L.notificationclick(ev({ notification: { close() {}, data: shown[0].o.data } })); await Promise.all(w);
  assert.equal(JSON.parse(store.get("eagle-us-open|open.json")).id, shown[0].o.data.id);
  assert.equal(msgs.find(m => m.open)?.open, shown[0].o.data.id);
  w = []; L.activate(ev({})); await Promise.all(w);
  assert.deepEqual(deleted, ["eagle-us-panel-v1"]);
});

test("site sürümü = servis çalışanı önbellek sürümü (farklıysa telefon eski görünümü açar)", () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"), sw = readFileSync(new URL("../panel/sw.js", import.meta.url), "utf8");
  assert.equal(sw.match(/eagle-us-panel-(v\d+)/)[1], html.match(/const SITE_V = "(v\d+)"/)[1]);
});
