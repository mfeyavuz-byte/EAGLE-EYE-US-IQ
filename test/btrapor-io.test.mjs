// #91 btSave okuma/yazma yolları — sahte fetch (gerçek gist'e dokunmaz)
import { test } from "node:test";
import assert from "node:assert/strict";
Object.assign(process.env, { GIST_ID: "g_arastirma", GH_GIST_TOKEN: "sahte", PANEL_GIST_ID: "g_site", RUNNER_TEMP: process.env.RUNNER_TEMP || "/tmp" });
let mode = {}, calls = [];
globalThis.fetch = async (url, o = {}) => {
  const u = String(url), m = o.method || "GET", body = o.body ? JSON.parse(o.body) : null; calls.push({ u, m, body });
  const res = (ok, j = {}) => ({ ok, status: ok ? 200 : 500, headers: new Map(), json: async () => j, text: async () => JSON.stringify(j) });
  if (m === "GET") return mode.read === false ? res(false) : res(true, { files: mode.index ? { "abd_btrapor.json": { content: JSON.stringify(mode.index) } } : {} });
  if (u.includes("g_site")) return res(mode.panel !== false);
  return res(mode.save !== false);
};
const { btSave, BTR } = await import("../bot/btrapor.mjs");
const env = { GITHUB_RUN_ID: "555", GITHUB_SHA: "abcdef1234567", GITHUB_WORKFLOW: "Kontrat" };
const LONG = "log\n".repeat(3000) + "SONUÇ\n" + "satır sonuç\n".repeat(400);
const go = async (m, txt = LONG, t = "2026-12-13T10:00:00Z") => { mode = m; calls = []; return btSave("Kontrat ölçümü · commit abcdef1", txt, new Date(t), env); };

test("okuma başarısız → yazma yok, ok:false", async () => {
  const r = await go({ read: false }); assert.equal(r.ok, false); assert.match(r.why, /okunamadı/); assert.ok(!calls.some(c => c.m === "PATCH"));
});
test("başarılı: tam metin site gist'ine ayrı dosya · indeks kimlikli · eski çalıştırma korunur", async () => {
  const r = await go({ index: { v: 1, list: [{ name: "Kontrat ölçümü", d: "2026-12-12", txt: "eski" }] } });
  assert.equal(r.ok, true);
  const p = calls.find(c => c.m === "PATCH" && c.u.includes("g_site")), f = Object.keys(p.body.files)[0], full = JSON.parse(p.body.files[f].content);
  assert.match(f, /^btr_20261213100000-555-[0-9a-z]+\.json$/); assert.equal(full.txt, LONG.trimEnd()); assert.equal(full.cut, false); assert.equal(full.sha, "abcdef1");
  const ix = JSON.parse(calls.find(c => c.m === "PATCH" && c.u.includes("g_arastirma")).body.files[BTR.FILE].content);
  assert.equal(ix.list.length, 2); assert.deepEqual(ix.list.map(x => x.name), ["Kontrat ölçümü", "Kontrat ölçümü"]);
  assert.equal(ix.list[0].run, "555"); assert.equal(ix.list[0].wf, "Kontrat"); assert.equal(ix.list[0].len, LONG.trimEnd().length); assert.ok(!("txt" in ix.list[0]));
  assert.ok(ix.list[0].pre.length <= BTR.PRE + 60);
});
test("aynı test iki kez koşunca iki kayıt (üzerine yazma yok)", async () => {
  const a = await go({ index: { v: 2, list: [] } }); const b = await go({ index: { v: 2, list: [a.rep] } }, LONG, "2026-12-13T11:00:00Z");
  const ix = JSON.parse(calls.find(c => c.u.includes("g_arastirma") && c.m === "PATCH").body.files[BTR.FILE].content);
  assert.equal(ix.list.length, 2); assert.notEqual(ix.list[0].f, ix.list[1].f); assert.equal(b.ok, true);
});
test("site gist'ine yazılamazsa indeks de yazılmaz, ok:false", async () => {
  const r = await go({ index: { v: 2, list: [] }, panel: false }); assert.equal(r.ok, false); assert.match(r.why, /site gist/);
  assert.ok(!calls.some(c => c.m === "PATCH" && c.u.includes("g_arastirma")));
});
test("indeks yazılamazsa ok:false (tam metin dosyası adıyla)", async () => {
  const r = await go({ index: { v: 2, list: [] }, save: false }); assert.equal(r.ok, false); assert.match(r.why, /indeks yazılamadı.*btr_/);
});
test("MAX'tan taşan en eski kaydın tam metin dosyası silinir", async () => {
  const list = Array.from({ length: BTR.MAX }, (_, i) => ({ id: "o" + i, name: "T", f: `btr_o${i}.json` }));
  const r = await go({ index: { v: 2, list } }); assert.equal(r.ok, true);
  const del = calls.filter(c => c.m === "PATCH" && c.u.includes("g_site")).map(c => c.body.files).find(f => Object.values(f).includes(null));
  assert.deepEqual(del, { [`btr_o${BTR.MAX - 1}.json`]: null });
});
