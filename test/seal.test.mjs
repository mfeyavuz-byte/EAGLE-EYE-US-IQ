// 🔒 Yayın şifresi: bot (node:crypto) ↔ site (WebCrypto + DecompressionStream) birebir uyum, yanlış anahtar, düz geçiş
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seal, unseal, sealOn, statusOf, SEAL } from "../bot/seal.mjs";
import { sealFiles } from "../bot/panel.mjs";
const K = "deneme-anahtar-123", obj = { ts: 1, feed: [{ t: "gizli fikir ğüşıöç" }], market: { ver: { sha: "x" } }, health: { run: { ts: 2 } } };
test("bot: şifrele/çöz, yanlış anahtar null, düz veri aynen", () => {
  const o = seal(obj, K); assert.equal(o.enc, 1); assert.ok(!JSON.stringify(o).includes("gizli"));
  assert.deepEqual(unseal(o, K), obj); assert.equal(unseal(o, "baska-anahtar-1"), null); assert.equal(unseal(o, ""), null);
  assert.deepEqual(unseal({ a: 1 }, K), { a: 1 }); assert.equal(sealOn("kisa"), false);
});
test("site WebCrypto yolu botun şifresini çözer (aynı tuz/tur — index.html ile eşit)", async () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.ok(html.includes(`salt: te.encode("${SEAL.SALT}"), iterations: ${SEAL.ITER}`), "site tuz/tur bot ile aynı olmalı");
  const o = seal(obj, K), te = new TextEncoder(), b64d = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
  const base = await crypto.subtle.importKey("raw", te.encode(K), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: te.encode(SEAL.SALT), iterations: SEAL.ITER, hash: "SHA-256" }, base, 256);
  const k = await crypto.subtle.importKey("raw", bits, "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(o.iv) }, k, b64d(o.ct));
  assert.deepEqual(JSON.parse(await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream("gzip"))).text()), obj);
});
test("yayın: anahtar varken panel/tarama/temel şifreli + düz status.json (fikir yok), grafik dosyaları düz", () => {
  const old = process.env.PANEL_KEY; process.env.PANEL_KEY = K;
  try {
    const f = sealFiles("panel.json", obj); assert.deepEqual(Object.keys(f).sort(), ["panel.json", "status.json"]);
    assert.equal(JSON.parse(f["panel.json"].content).enc, 1); assert.ok(!f["status.json"].content.includes("gizli"));
    assert.equal(JSON.parse(sealFiles("scan.json", { rows: [] })["scan.json"].content).enc, 1);
    assert.deepEqual(JSON.parse(sealFiles("histref.json", { id: "a" })["histref.json"].content), { id: "a" });
    assert.deepEqual(statusOf(obj).ver, { sha: "x" });
  } finally { if (old === undefined) delete process.env.PANEL_KEY; else process.env.PANEL_KEY = old; }
  assert.equal(JSON.parse(sealFiles("panel.json", obj)["panel.json"].content).enc, undefined);
});
test("grafik geçmişi parçası gzip+base64 ({z:1}) site DecompressionStream ile açılır", async () => {
  const { gzipSync } = await import("node:zlib"), obj = { AAPL: { t0: 1, dt: [1, 2], c: [1.5, 2.5, 3] } };
  const j = { z: 1, b: gzipSync(Buffer.from(JSON.stringify(obj)), { level: 9 }).toString("base64") };
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"); assert.ok(html.includes("j?.z ? unz(j.b) : j"));
  const out = JSON.parse(await new Response(new Blob([Uint8Array.from(atob(j.b), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  assert.deepEqual(out, obj);
});
