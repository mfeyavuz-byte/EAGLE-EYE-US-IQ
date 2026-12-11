import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.RUNNER_TEMP = mkdtempSync(join(tmpdir(), "plog-"));
const W = await import("../bot/webpush.mjs");

test("📶 bildirim teslimi: gönderim kimlikli kaydedilir · birleşir/eskir · uygulama alınanla karşılaştırır", async () => {
  const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
  const sub = { endpoint: "https://web.push.apple.com/AAA", keys: { p256dh: ua.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
  W.writePushLocal(W.genVapid(), [sub]);
  const F = globalThis.fetch, sent = []; globalThis.fetch = async (u, o) => { sent.push(o); return new Response("", { status: 201 }); };
  try { await W.sendPush("🚪 ÇIKIŞ SPY", "stop", { tag: "cikis", urgent: true }); await W.sendPush("🎯 fikir", "x", { tag: "fikir" }); } finally { globalThis.fetch = F; }
  const P = W.readPushLocal(), h = W.subHash(sub.endpoint);
  assert.equal(P.log.length, 2); assert.deepEqual(P.log.map(x => x.c), ["cikis", "fikir"]); assert.deepEqual(P.log[0].r, [[h, 201]]);
  assert.ok(P.log[0].p && P.log[0].p !== P.log[1].p); assert.ok(!JSON.stringify(W.pushStatus()).includes("AAA")); assert.equal(W.pushStatus().log.length, 2);
  // yeniden yazım kaydı korur · eski (14 gün+) düşer · aynı kimlik tekrarlanmaz · üst sınır
  W.writePushLocal(P.vapid, P.subs); assert.equal(W.readPushLocal().log.length, 2);
  const now = Date.now(), old = { p: "o", t: now - 15 * 864e5, c: "fikir", r: [] };
  assert.deepEqual(W.mergePushLog([old, P.log[0]], [P.log[0], P.log[1]], now).map(x => x.p), P.log.map(x => x.p));
  assert.equal(W.mergePushLog(Array.from({ length: 400 }, (_, i) => ({ p: "k" + i, t: now - i, c: "x", r: [] })), [], now).length, W.PLOG.MAX);
  assert.equal(JSON.parse(W.pushPayload("a", "b", "fikir", 1, "zz")).pid, "zz");
  // site: aynı kayıt + cihazın aldıkları → oran, kategori, kaçan, gecikme, bot gönderemedi
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"), sw = readFileSync(new URL("../panel/sw.js", import.meta.url), "utf8");
  const rcptStats = eval(html.match(/const rcptStats = (\(log, h, got, since, now\) => \{[\s\S]*?return X; \});/)[1]), rcptTxt = eval(html.match(/const rcptTxt = (\(X, since, now\) => \{[\s\S]*?karar ölçütü: çıkışlarda %99\+ \(4 hafta\)`; \});/)[1]);
  const T = now - 2 * 864e5, log = [{ p: "a", t: T, c: "cikis", r: [[h, 201]] }, { p: "b", t: T + 1e3, c: "fikir", r: [[h, 201]] }, { p: "c", t: T + 2e3, c: "fikir", r: [[h, 410]] },
    { p: "d", t: T + 3e3, c: "fikir", r: [["baska", 201]] }, { p: "e", t: now - 60e3, c: "fikir", r: [[h, 201]] }, { p: "f", t: T - 864e5 * 5, c: "fikir", r: [[h, 201]] }];
  const X = rcptStats(log, h, new Map([["a", T + 4e3]]), T - 1, now);
  assert.deepEqual([X.n, X.ok, X.fail, X.cat.cikis, X.miss.map(m => m.p ?? m.c)], [2, 1, 1, [1, 1], ["fikir"]]); assert.equal(X.med, 4e3);
  assert.match(rcptTxt(X, T - 1, now), /📶 Teslim \(bu cihaz, 2 gün\): 1\/2 ulaştı \(%50\) · çıkış 1\/1 · gecikme 4 sn · bot gönderemedi 1 · kaçan: .* fikir · karar ölçütü/);
  assert.match(rcptTxt(rcptStats([], h, new Map(), T, now), T, now), /Teslim ölçümü başladı/);
  assert.ok(sw.includes('"rcpt/" + encodeURIComponent(d.pid)') && sw.includes("k !== RC") && sw.includes("rcpt/_since/"));
  assert.ok(html.includes("await rcptLoad(); pushSt();"));
  const run = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8"); assert.ok(run.includes("st.pushLog = mergePushLog(st.pushLog, readPushLocal()?.log)"));
});

test("teslim özeti: 7 gün gönderim · cihaz başına teslim oranı · canlı teşhis satırı · hızlı kuru", async () => {
  const { pushWeek } = await import("../bot/webpush.mjs"), { readFileSync } = await import("node:fs"), now = Date.parse("2026-12-11T12:00:00Z");
  const log = [{ p: "a", t: now - 864e5, r: [["h1", 201], ["h2", 201]] }, { p: "b", t: now - 2 * 864e5, r: [["h1", 201], ["h2", 410]] }, { p: "c", t: now - 9 * 864e5, r: [["h1", 500]] }];
  assert.equal(pushWeek(log, now), "📶 Telefon bildirimi (7 gün): 2 gönderim · teslim %75 (3/4)");
  assert.match(pushWeek(log.slice(0, 1), now), /teslim %100 \(2\/2\) · Telegram'sız da ulaşıyor/); assert.equal(pushWeek([], now), null);
  const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.ok(rd("bot/run.mjs").includes("const pw = pushWeek(st.pushLog)") && rd("tools/live.mjs").includes("Teşhis: canlı fiyat") && rd("bot/run.mjs").includes("process.env.SYMBOLS"));
});
