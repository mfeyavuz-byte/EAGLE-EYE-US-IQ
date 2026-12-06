import { test } from "node:test";
import assert from "node:assert/strict";
import { silence } from "../bot/health.mjs";
import { league, fmtLeague } from "../bot/league.mjs";
import { favHits } from "../bot/telegram.mjs";
import { pedEvents, pedJudge } from "../research/ped.mjs";
import { mergeBars } from "../spot/scan.mjs";

test("sağlık: tarama 30 dk / plan (seansta) 25 dk susarsa ya da hata verirse uyarı; yeni makinede yanlış alarm yok", () => {
  const now = Date.parse("2026-12-01T16:00:00Z"), m = x => now - x * 60e3;
  assert.deepEqual(silence({ run: { ts: m(5), ok: true }, idx: { ts: m(5), ok: true } }, now, { inSession: true, upMin: 120 }), []);
  assert.deepEqual(silence({ run: { ts: m(40), ok: true } }, now, { inSession: false, upMin: 120 }).map(x => x.key), ["run"]);
  assert.deepEqual(silence({ run: { ts: m(40), ok: true } }, now, { inSession: false, upMin: 10 }), []);              // makine yeni
  assert.deepEqual(silence({ run: { ts: m(5), ok: true }, idx: { ts: m(30), ok: true } }, now, { inSession: true, upMin: 60 }).map(x => x.key), ["idx"]);
  assert.deepEqual(silence({ run: { ts: m(2), ok: false, err: "x" } }, now, { upMin: 60 }).map(x => x.key), ["err-run"]);
});

test("strateji ligi: kaynak başına gerçek sonuç; en az 3 işlemi olan önce; gölge opsiyon kayıtları sayılmaz", () => {
  const now = Date.parse("2026-12-01");
  const tradeBook = [["Hisse AL", 0.05], ["Hisse AL", -0.02], ["Hisse AL", 0.04], ["Dönüş", 0.2]].map(([src, ret], i) => ({ src, ret, res: "SÜRE", d: "2026-11-10", end: "2026-11-2" + i }));
  const optKarne = [{ src: "Tutuş", res: "SÜRE", rret: 0.3, d: "2026-11-10" }, { src: "Tutuş · OTM", shadow: true, res: "SÜRE", ret: 0.9, d: "2026-11-10" }];
  const L = league({ tradeBook, optKarne, fast: [{ src: "setup", setup: "ORB", res: "HEDEF", r: 2, ts: now - 864e5 }] }, now);
  assert.deepEqual(L.stock.map(x => x.src), ["Hisse AL", "Dönüş"]); assert.equal(L.stock[0].n, 3);
  assert.equal(L.opt.length, 1); assert.equal(L.opt[0].real, 1); assert.equal(L.r[0].src, "Kurulum ORB");
  assert.match(fmtLeague(L), /1\. Hisse AL · 3 işlem · kazanan %67 · ort \+%2\.3/);
});

test("izleme listesi: mesajda sembol tam kelime olarak geçerse bildirim", () => {
  assert.deepEqual(favHits("🟢 NVDA CALL AL — giriş 150", ["NVDA", "AMD"]), ["NVDA"]);
  assert.deepEqual(favHits("AMDX ve XAMD", ["AMD"]), []);
  assert.deepEqual(favHits("BRK.B yükseldi", ["BRK.B"]), ["BRK.B"]);
});

test("bilanço sonrası kayma: tepki günü ≥ %5 → 20 gün sonrası SPY'a göre; öğrenme/test ayrımı", () => {
  const ts = i => Date.parse("2025-01-02T21:00:00Z") + i * 864e5, rows = [], spy = [];
  for (let i = 0; i < 60; i++) { rows.push({ ts: ts(i), close: i < 10 ? 100 : i === 10 ? 108 : 108 + (i - 10) * 0.2 }); spy.push({ ts: ts(i), close: 100 }); }
  const d10 = new Date(ts(10)).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const ev = pedEvents(rows, spy, [d10]);
  assert.equal(ev.length, 1); assert.equal(ev[0].dir, 1); assert.ok(ev[0].ex > 0.03);
  const many = Array.from({ length: 100 }, (_, i) => ({ d: `2025-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`, dir: 1, ex: 0.02 }));
  assert.equal(pedJudge(many).up.pass, true); assert.equal(pedJudge(many).dn.pass, false);
});

test("hızlı tarama: geçmiş (önceki günler) + bugünün mumu birleşir, çift gün olmaz", () => {
  const D = s => Date.parse(s + "T05:00:00Z");
  const m = mergeBars({ A: [{ ts: D("2026-11-28"), close: 1 }, { ts: D("2026-11-30"), close: 2 }] }, { A: [{ ts: D("2026-11-30"), close: 9 }, { ts: D("2026-12-01"), close: 3 }] }, "2026-12-01");
  assert.deepEqual(m.A.map(b => b.close), [1, 2, 3]);
});

test("terminal: ana sayfa ilk 100 (yalnız S&P 500) · emtia yönü · 10x sinyal değişimi ilk çalışmada mesaj üretmez", async () => {
  const T = await import("../bot/terminal.mjs");
  const meta = { A: { idx: "SP500", mcapB: 100, dv: 1 }, B: { idx: "SP500", mcapB: 50, dv: 99 }, C: { idx: "NASDAQ", mcapB: 999, dv: 999 } };
  assert.deepEqual(T.homeList(meta, 2).sort(), ["A", "B"]);
  const up = Array.from({ length: 30 }, (_, i) => ({ close: 100 + i })), dn = Array.from({ length: 30 }, (_, i) => ({ close: 130 - i }));
  assert.equal(T.commodTrend(up).dir, "up"); assert.equal(T.commodTrend(dn).dir, "dn"); assert.equal(T.commodTrend(up.slice(0, 10)), null);
  const r1 = T.sigChanges(undefined, [{ s: "ASTS", sig: "AL" }], ["ASTS"]); assert.equal(r1.out.length, 0);
  const r2 = T.sigChanges(r1.next, [{ s: "ASTS", sig: null }], ["ASTS"]); assert.deepEqual([r2.out[0].from, r2.out[0].to], ["AL", "—"]);
  assert.deepEqual(T.fundRow({ name: "X", pe: 12.345, mcap: 2.5e9 }).slice(0, 4), ["X", 12.35, null, 2.5]);
});

// 📰 haber akışı + Greek'ler
import { parseRss, mergeHeadlines } from "../bot/headlines.mjs";
import { optGreeks } from "../bot/optbest.mjs";
test("haber: RSS ayrıştırma, CDATA, tekrar ve eski başlık eleme, şirket → sembol", () => {
  const now = Date.parse("2026-12-07T15:00:00Z");
  const x = `<rss><channel><item><title><![CDATA[Nvidia sinks as Apple &amp; Microsoft rally]]></title><link>https://ex.com/a</link><pubDate>Mon, 07 Dec 2026 14:00:00 GMT</pubDate></item>
    <item><title>Old story</title><link>https://ex.com/b</link><pubDate>Thu, 03 Dec 2026 14:00:00 GMT</pubDate></item><item><title>No link</title><pubDate>Mon, 07 Dec 2026 14:00:00 GMT</pubDate></item></channel></rss>`;
  const a = parseRss(x, "FT"); assert.equal(a.length, 2); assert.equal(a[0].t, "Nvidia sinks as Apple & Microsoft rally");
  const m = mergeHeadlines([a, parseRss(x, "WSJ")], now);
  assert.equal(m.length, 1); assert.deepEqual(m[0].sy.sort(), ["AAPL", "MSFT", "NVDA"]);
});
test("Greek'ler: ATM CALL Δ ~0.5, PUT Δ negatif, theta negatif; eksik veri null", () => {
  const c = optGreeks({ K: 100, S: 100, exp: "2027-01-15", dir: "C", iv: 0.3 }, "2026-12-07"), p = optGreeks({ K: 100, S: 100, exp: "2027-01-15", dir: "P", iv: 30 }, "2026-12-07");
  assert.ok(c.d > 0.45 && c.d < 0.6 && c.th < 0); assert.ok(p.d < -0.4 && p.th < 0);
  assert.equal(optGreeks({ K: 100, S: 100, dir: "C" }, "2026-12-07"), null);
});

test("emtia bağ denetimi: vekille birlikte hareket eden yüksek, ilgisiz düşük korelasyon; GOLD (Gold.com) altın listesinde yok", async () => {
  const T = await import("../bot/terminal.mjs");
  let a = 100, b = 50, z = 70; const px = [], st = [], nz = [];
  for (let i = 0; i < 80; i++) { const r = Math.sin(i * 1.7) * 0.02, w = Math.cos(i * 2.9) * 0.02, ts = Date.UTC(2026, 0, 1) + i * 864e5;
    a *= 1 + r; b *= 1 + r * 1.5 + w * 0.1; z *= 1 + w; px.push({ ts, close: a }); st.push({ ts, close: b }); nz.push({ ts, close: z }); }
  assert.ok(T.commodCorr(st, px) > 0.9); assert.ok(Math.abs(T.commodCorr(nz, px)) < T.EM_CORR); assert.equal(T.commodCorr(st.slice(0, 10), px), null);
  const g = T.COMMOD.find(c => c.k === "gold"); assert.ok(!g.s.includes("GOLD") && g.s.includes("B"));
});
