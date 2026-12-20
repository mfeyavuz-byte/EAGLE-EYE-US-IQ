import { test } from "node:test";
import assert from "node:assert/strict";
import { aimCandidates, quantPick, validatePick, aimPerf, fmtAim, AIM } from "../bot/aimodel.mjs";
import { addTrade, settleTrade, tradeSummary, fmtTrades } from "../bot/tradebook.mjs";
import { optBest, fmtOptBest } from "../bot/optbest.mjs";

const row = (sym, o = {}) => ({ sym, sec: "Tech", price: 100, mom12: 0.3, a200: 0.1, fpe: 25, epsF: 6, epsCY: 5, ...o });

test("model 10: kârsız / momentumsuz / pahalı / küçülen elenir; büyüme bu yıl tahmininden; aşırı büyüme %60'ta kesilir", () => {
  const c = aimCandidates([row("A"), row("LOSS", { epsF: -1 }), row("DOWN", { mom12: -0.1 }), row("EXP", { fpe: 120 }), row("SHR", { epsF: 4 }),
    row("BIG", { epsF: 30, epsCY: 5 }), row("NOCY", { epsCY: null })]);
  assert.deepEqual(c.map(x => x.sym).sort(), ["A", "BIG"]);
  const big = c.find(x => x.sym === "BIG");
  assert.equal(big.gr, 5); assert.equal(big.grS, AIM.GR_CAP);
  assert.match(fmtAim({ by: "quant", picks: [{ sym: "BIG", px0: 100, fpe: 25, gr: 5 }] }), /büyüme \+%60\+/);
});

test("model 10: sektör başına en çok 3; yapay zekâ seçimi yalnız havuzdan ve tam 10", () => {
  const rows = Array.from({ length: 30 }, (_, i) => row("S" + i, { sec: "X" + (i % 6), mom12: 0.1 + i / 100 }));
  const c = aimCandidates(rows), q = quantPick(c);
  assert.equal(q.length, 10);
  const per = {}; for (const x of q) per[x.sec] = (per[x.sec] || 0) + 1;
  assert.ok(Object.values(per).every(n => n <= 3));
  const pool = c.slice(0, 25);
  assert.equal(validatePick(pool.slice(0, 9).map(x => ({ sym: x.sym })), pool), null);                       // 9 → geçersiz
  assert.equal(validatePick([...pool.slice(0, 9), { sym: "ZZZ" }].map(x => ({ sym: x.sym })), pool), null);   // havuz dışı
  assert.equal(validatePick(pool.slice(0, 12).map(x => ({ sym: x.sym })), pool).length, 10);
  const perf = aimPerf({ spy0: 100, picks: [{ sym: "A", px0: 10 }, { sym: "B", px0: 20 }] }, s => ({ A: 11, B: 18 })[s], 102);
  assert.equal(+perf.ret.toFixed(4), 0); assert.equal(+perf.spy.toFixed(4), 0.02);
});

const D = d => Date.parse(d + "T20:00:00Z");
const bars = [["2026-11-02", 100, 101, 99], ["2026-11-03", 101, 103, 100], ["2026-11-04", 103, 106, 102], ["2026-11-05", 104, 105, 97]]
  .map(([d, c, h, l]) => ({ ts: D(d), close: c, high: h, low: l }));

test("trade portföyü: aynı vadede tekrar yok; hedef / stop / süre; gün içi aynı gün kapanır", () => {
  const b = [];
  assert.ok(addTrade(b, { hz: "w", sym: "A", d: "2026-11-02", entry: 100, target: 105, stop: 96 }));
  assert.ok(!addTrade(b, { hz: "w", sym: "A", d: "2026-11-03", entry: 101 }));
  assert.ok(addTrade(b, { hz: "d3", sym: "A", d: "2026-11-02", entry: 100, stop: 98 }));
  assert.ok(!addTrade(b, { hz: "xx", sym: "B", d: "2026-11-02", entry: 1 }));
  settleTrade(b[0], bars, "2026-11-30"); assert.equal(b[0].res, "HEDEF"); assert.equal(b[0].end, "2026-11-04"); assert.equal(b[0].ret, 0.05);
  settleTrade(b[1], bars, "2026-11-30"); assert.equal(b[1].res, "STOP"); assert.equal(b[1].ret, -0.02);
  const i = { hz: "intra", sym: "A", d: "2026-11-03", entry: 101, res: null };
  settleTrade(i, bars, "2026-11-30"); assert.equal(i.res, "SÜRE"); assert.equal(i.end, "2026-11-03");
  const p = { hz: "d3", dir: "P", sym: "A", d: "2026-11-02", entry: 100, target: 98, res: null };
  settleTrade(p, bars, "2026-11-30"); assert.equal(p.res, "HEDEF"); assert.equal(p.ret, 0.02);              // düşüş yönü kazanç
  const fresh = { hz: "m", sym: "A", d: "2026-11-05", entry: 104, res: null };
  assert.equal(settleTrade(fresh, bars, "2026-11-05"), false);                                               // bugünün mumu sayılmaz
  const s = tradeSummary(b, () => 110, D("2026-11-10"));
  assert.equal(s.w.n, 1); assert.equal(s.d3.win, 0); assert.match(fmtTrades(s), /Haftalık: açık 0 · kapanan 1/);
});

test("opsiyon motoru: vadeye göre ayrılır, çıkışı gelen / eski fikir düşer, ölçülmüş olan önce", () => {
  const now = Date.parse("2026-11-30T17:00:00Z");
  const b = optBest({
    fast: [{ id: 1, ts: now - 3600e3, sym: "NVDA", dir: "C", K: 190, exp: "2026-12-05", src: "setup", setup: "ORB" },
      { id: 2, ts: now - 600e3, sym: "AMD", dir: "C", kind: "burst" },
      { id: 3, ts: now - 900e3, sym: "SPY", dir: "P", kind: "burst" },
      { id: 4, ts: now - 7 * 3600e3, sym: "OLD", dir: "C" }, { id: 5, ts: now - 60e3, sym: "EXT", dir: "C" }],
    exits: { 5: now }, morning: [{ d: "2026-11-30", sym: "QQQ", K: 600, exp: "2026-12-01" }],
    ideas: [{ hz: "swing", sym: "AAPL", d: "2026-11-28", score: 1.4 }, { hz: "swing", sym: "OLDS", d: "2026-11-20" }, { hz: "long", sym: "MSFT", d: "2026-11-25" }],
  }, now, "2026-11-30");
  assert.deepEqual(b.intra.map(x => x.sym), ["NVDA", "AMD"]);
  assert.deepEqual(b.idx.map(x => x.sym), ["QQQ", "SPY"]);
  assert.deepEqual(b.swing.map(x => x.sym), ["AAPL"]); assert.deepEqual(b.long.map(x => x.sym), ["MSFT"]);
  assert.match(fmtOptBest(b), /NVDA CALL · 05\.12 190C/);
  assert.ok(!/SAT|short/i.test(fmtOptBest(b)));                                                              // yalnız alım
});

test("trade portföyü: tetik fiyatı görülmeyen açılış öncesi planı işlem sayılmaz", () => {
  const t = { hz: "intra", sym: "A", dir: "C", d: "2026-11-03", entry: 104, target: 108, stop: 101, trig: true, res: null };
  settleTrade(t, bars, "2026-11-30"); assert.equal(t.res, "YOK");                                           // gün yükseği 103 < 104
  const u = { hz: "intra", sym: "A", dir: "C", d: "2026-11-04", entry: 104, target: 108, stop: 101, trig: true, res: null };
  settleTrade(u, bars, "2026-11-30"); assert.equal(u.res, "SÜRE");                                          // tetiklendi, gün sonu kapanış
  const s = tradeSummary([t, u], () => null, D("2026-11-10"));
  assert.equal(s.intra.n, 1);                                                                               // "YOK" istatistiğe girmez
  const today = { hz: "intra", sym: "A", dir: "C", d: "2026-11-05", entry: 200, trig: true, res: null };
  assert.equal(settleTrade(today, bars, "2026-11-05"), false);                                               // gün bitmeden karar yok
});

test("opsiyon motoru: kontratı bulunamayan sabah çağrısı da görünür (ATM)", () => {
  const b = optBest({ morning: [{ d: "2026-11-30", sym: "SPY", estOpen: 684.4, K: null }] }, Date.parse("2026-11-30T15:00:00Z"), "2026-11-30");
  assert.equal(b.idx[0].contract, "ATM 684C");
});

import { addOpt, settleOpt, optStats, learnAdj, OB } from "../bot/optbook.mjs";
import { optMath } from "../bot/optbest.mjs";
import { pickTenor } from "../bot/morning.mjs";
import { aimAlertLines, nedenText, fmtWeekly } from "../bot/portfolio.mjs";
import { readFileSync } from "node:fs";

test("opsiyon karnesi: opsiyon değeri BS ile; hedefte kazanç, stopta kayıp; eksik kontrat kaydedilmez", () => {
  const b = [];
  assert.ok(!addOpt(b, { hz: "swing", sym: "A", dir: "C", d: "2026-11-02", K: 100 }));                       // prim/iv yok
  assert.ok(addOpt(b, { src: "Dönüş", hz: "swing", sym: "A", dir: "C", d: "2026-11-02", S: 100, K: 100, exp: "2026-12-18", prem: 4, iv: 0.3, target: 105, stop: 96 }));
  assert.ok(!addOpt(b, { src: "Dönüş", hz: "swing", sym: "A", dir: "C", d: "2026-11-03", S: 100, K: 100, exp: "2026-12-18", prem: 4, iv: 0.3 }));  // açık tekrar
  settleOpt(b[0], bars, "2026-11-30");
  assert.equal(b[0].res, "HEDEF"); assert.equal(b[0].end, "2026-11-04"); assert.ok(b[0].ret > 0.2);
  const p = { src: "X", hz: "swing", sym: "A", dir: "P", d: "2026-11-02", S: 100, K: 100, exp: "2026-12-18", prem: 4, iv: 0.3, stop: 103, res: null };
  settleOpt(p, bars, "2026-11-30"); assert.equal(p.res, "STOP"); assert.ok(p.ret < -0.2);
  const s = optStats([...b, p], Date.parse("2026-11-10"));
  assert.equal(s.all.n, 0); assert.equal(s.all.est.n, 2);                                       // günlük mumdan hedef/stop: gerçek fiyat bilinmiyor → karara girmez
});

test("🎯 opsiyon gerçek değeri: vadede kesin içsel değer · vade tatile denk → son seans · vade öncesi yalnız aynı günün zincir işareti", async () => {
  const { realExit } = await import("../bot/optbook.mjs");
  const o = { src: "V", hz: "swing", sym: "A", dir: "C", d: "2026-11-02", S: 100, K: 100, exp: "2026-11-04", prem: 2, iv: 0.3, res: null };
  settleOpt(o, bars, "2026-11-30"); assert.deepEqual([o.res, o.end, o.rret, o.rk], ["SÜRE", "2026-11-04", 0.5, "vade"]);   // 103 − 100 = 3 → +%50
  const h = { ...o, res: null, rret: undefined, rk: undefined };
  settleOpt(h, bars.filter((_, i) => i !== 2), "2026-11-30"); assert.deepEqual([h.end, h.rret], ["2026-11-03", -0.5]);   // 11-04 seans yok → 11-03 kapanışı 101
  const w = { ...o, exp: "2026-12-18" };
  assert.deepEqual(realExit({ ...w, mk: { ts: D("2026-11-04") + 5e3, r: 0.3 } }, "SÜRE", "2026-11-04", 103), { r: 0.3, k: "an" });
  assert.equal(realExit({ ...w, mk: { ts: D("2026-11-03"), r: 0.3 } }, "SÜRE", "2026-11-04", 103), null);   // önceki günün işareti çıkış fiyatı değil
  assert.equal(realExit(w, "STOP", "2026-11-04", 97), null);
  assert.equal(realExit({ ...o, dir: "P", K: 105 }, "SÜRE", "2026-11-04", 103).r, 0);                       // PUT içsel 2 / 2 − 1 = 0
});

test("öğrenme: az örnekte etki yok; iyi kaynak öne, çok kötü kaynak durur", () => {
  assert.deepEqual(learnAdj({ n: 3, win: 1, avg: 1 }), { adj: 0, pause: false });
  assert.ok(learnAdj({ n: 10, win: 0.7, avg: 0.3 }).adj > 0.4);
  assert.equal(learnAdj({ n: OB.PAUSE_N, win: 0.25, avg: -0.4 }).pause, true);
  const ideas = [{ src: "İyi", hz: "swing", sym: "A", dir: "C", d: "2026-11-29", score: 1 }, { src: "Kötü", hz: "swing", sym: "B", dir: "C", d: "2026-11-29", score: 1.5 },
    { src: "Orta", hz: "swing", sym: "C", dir: "C", d: "2026-11-29", score: 1.2 }];
  const b = optBest({ ideas, learn: { İyi: { n: 10, win: 0.7, avg: 0.3 }, Kötü: { n: 12, win: 0.2, avg: -0.5 } } }, Date.parse("2026-11-30T15:00:00Z"), "2026-11-30");
  assert.deepEqual(b.swing.map(x => x.sym), ["A", "C"]); assert.deepEqual(b.paused, ["Kötü"]);
  assert.match(fmtOptBest(b), /durdurulan: Kötü/);
});

test("opsiyon motoru: sektör başına en çok 2; risk kapalıda CALL GERİ İTİLMEZ (yalnız temkin notu); başa baş hesabı", () => {
  const ideas = ["A", "B", "C", "D"].map((s, i) => ({ src: "F", hz: "swing", sym: s, dir: i === 3 ? "P" : "C", d: "2026-11-29", score: 2 - i * 0.1 }));
  const sec = s => (s === "D" ? "Y" : "X");
  let b = optBest({ ideas, secOf: sec }, Date.parse("2026-11-30T15:00:00Z"), "2026-11-30");
  assert.deepEqual(b.swing.map(x => x.sym), ["A", "B", "D"]);
  b = optBest({ ideas: [{ hz: "swing", sym: "A", dir: "C", d: "2026-11-29", score: 1.2 }, { hz: "swing", sym: "Z", dir: "P", d: "2026-11-29", score: 1 }], off: true }, Date.parse("2026-11-30T15:00:00Z"), "2026-11-30");
  assert.equal(b.swing[0].sym, "A"); assert.equal(b.swing[0].dir, "C"); assert.match(fmtOptBest(b), /CALL ve PUT fikirleri birlikte/); assert.match(fmtOptBest(b), /A CALL/);
  assert.deepEqual(optMath({ dir: "C", K: 100, prem: 4, target: 110 }), { be: 104, atT: 1.5 });
  assert.deepEqual(optMath({ dir: "P", K: 100, prem: 5, target: 90 }), { be: 95, atT: 1 });
});

test("çıkış kuralı ölçümü: 1R'de yarı çıkış ayrı hesaplanır", () => {
  // giriş 100, stop 98 (R=2) → 102'de yarı (+%2), sonra stop 100 (başa baş); 3. gün 97 → kalan başa başta kapanır
  const rows = [["2026-11-02", 100, 100, 100], ["2026-11-03", 101, 102.5, 100.5], ["2026-11-04", 99, 101, 97]].map(([d, c, h, l]) => ({ ts: D(d), close: c, high: h, low: l }));
  const t = { hz: "w", sym: "A", dir: "C", d: "2026-11-02", entry: 100, stop: 98, target: 110, res: null };
  settleTrade(t, rows, "2026-11-30");
  assert.equal(t.res, "STOP"); assert.equal(t.ret, -0.02); assert.equal(t.ret2, 0.01);
  const s = tradeSummary([t], () => null, D("2026-11-10"));
  assert.equal(s.w.avg2, 0.01); assert.deepEqual(s.curve, [["2026-11-04", -0.02]]);
});

test("kontrat kalitesi: likit kontrat seçilir; hiçbiri uygun değilse fikir yok", () => {
  const mk = (K, delta, liquid, spreadPct) => ({ K, delta, mid: 2, bid: 1.9, ask: 2.1, liquid, spreadPct });
  const ch = c => ({ S: 100, expiries: [{ dte: 30, exp: Date.parse("2026-12-30") / 1e3, calls: c, puts: [] }] });
  assert.equal(pickTenor(ch([mk(100, 0.5, false, 0.4), mk(105, 0.35, true, 0.05)]), 20, 40, "C", 0.5).c.K, 105);
  assert.equal(pickTenor(ch([mk(100, 0.5, false, 0.4)]), 20, 40, "C", 0.5), null);
  assert.equal(pickTenor(ch([mk(100, 0.5, false, 0.15)]), 20, 40, "C", 0.5).c.K, 100);
});

test("korku call strike: bozuk derin ITM kotasyonu seçilmez (12-10 QQQ 455C)", async () => {
  const o = (K, delta, mid) => ({ K, delta, mid, bid: mid - 0.1, ask: mid + 0.1, liquid: true, spreadPct: 0.01 });
  const ch = c => ({ S: 647.92, expiries: [{ dte: 21, exp: Date.parse("2026-12-31") / 1e3, calls: c, puts: [] }] });
  const t = pickTenor(ch([o(455, 0.6, 268.15), o(640, 0.57, 24), o(700, 0.1, 1.3)]), 14, 25, "C", 0.6);
  assert.equal(t.c.K, 640);                                                                  // bozuk 455C (iç değer 193, prim 268) elenir
  assert.equal(pickTenor(ch([o(455, 0.6, 268.15)]), 14, 25, "C", 0.6), null);                 // yalnız bozuk varsa fikir yok
  assert.equal(pickTenor(ch([o(600, 0.6, 40)]), 14, 25, "C", 0.6), null);                     // prim iç değerin (47.9) altında → bozuk
  for (const K of [550, 746]) assert.equal(pickTenor(ch([o(K, 0.6, Math.max(0, 647.92 - K) + 5)]), 14, 25, "C", 0.6), null);   // ±%15 bandı dışı (uç)
  const { saneChain } = await import("../options/chain.mjs"), L = saneChain([{ K: 640, mid: 24, iv: 0.28, delta: 0.57, liquid: true }, { K: 650, mid: 18, iv: 0.28, delta: 0.53, liquid: true },
    { K: 455, mid: 268.15, iv: 1.1, delta: 0.6, liquid: true }, { K: 600, mid: 40, iv: 0.3, delta: 0.8, liquid: true }], "C", 647.92);
  assert.deepEqual(L.map(o => o.delta === null), [false, false, true, true]); assert.equal(L[2].liquid, false);   // kaynakta: bozuk IV ve iç değer altı → delta yok
    for (const K of [551, 745 - 1]) assert.ok(pickTenor(ch([o(K, 0.6, Math.max(0, 647.92 - K) + 5)]), 14, 25, "C", 0.6));         // bant içi (uç)
});

test("Model 10 uyarıları bir kez; /neden ve haftalık özet metni", () => {
  const aim = { d: "2026-11-30", picks: [{ sym: "A", px0: 100 }, { sym: "B", px0: 50 }] };
  const L = aimAlertLines(aim, s => ({ A: 91, B: 51 })[s], { "2026-12-02": [{ sym: "B", time: "amc" }] }, "2026-11-30");
  assert.equal(L.length, 2); assert.match(L[0], /A girişten −%9\.0/); assert.match(L[1], /B bilanço 02\.12 kapanış sonrası/);
  assert.equal(aimAlertLines(aim, s => ({ A: 90, B: 51 })[s], { "2026-12-02": [{ sym: "B" }] }, "2026-11-30").length, 0);
  const st = { aim: { d: "2026-11-30", picks: [{ sym: "A", px0: 100, why: "güçlü büyüme" }] }, tradeBook: [{ hz: "w", src: "Formasyon EW2", sym: "A", entry: 99, res: null }], watch: { A: {} } };
  const t = nedenText(st, "A", { signal: "AL", confidence: 70, price: 101, a200: 0.1, mom12: 0.4, rs60: 5, rsi: 55, adx: 25, htf: "YUKARI", hi52: 0.95 }, { opts: { swing: [{ sym: "A", dir: "C", contract: "16.01 105C", why: "Elliott" }], off: false, paused: [] } });
  for (const k of ["🟢 AL", "Model 10", "Haftalık · Formasyon EW2", "CALL 16.01 105C", "Takipte"]) assert.ok(t.includes(k), k);
  assert.ok(!t.includes("güçlü büyüme"), "🛡 #96: doğrulanamayan AI gerekçesi gösterilmez");
  const w = fmtWeekly({ aim: {}, perf: { ret: 0.02, spy: 0.01 }, trades: { w: { lab: "Haftalık", open: [{}] }, week: [{ ret: 0.05 }, { ret: -0.01 }] }, optk: { all: { n: 0 }, open: 3 }, paper: null, today: "2026-12-04" });
  assert.match(w, /Model 10: \+%2\.0 · SPY \+%1\.0 · fark \+%1\.0/); assert.match(w, /kapanan 2 · kazanan %50 · ort \+%2\.0 · açık 1/);
});

test("bot: portföy adımı piyasa AÇIK ve KAPALI yolda çağrılır (bugünkü hatanın tekrarına karşı)", () => {
  const s = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8");
  const closed = s.slice(s.indexOf("if (!open && !FORCE)"), s.indexOf("return 3;"));
  assert.match(closed, /portfolioStep\(/); assert.match(closed, /marketStep\(/);
  assert.equal((s.match(/await portfolioStep\(/g) || []).length, 2);
});

import { aimEqPoint } from "../bot/portfolio.mjs";
import { buildScanRows } from "../bot/scanpub.mjs";

test("Model 10 getiri eğrisi: geçmiş haftalar zincirlenir, günde tek nokta", () => {
  const st = { aimHist: [{ ret: 0.1, spy: 0.05 }] };
  aimEqPoint(st, "2026-12-01", { ret: 0.02, spy: 0.01 }); aimEqPoint(st, "2026-12-01", { ret: 0.03, spy: 0.01 }); aimEqPoint(st, "2026-12-02", { ret: 0.04, spy: 0.02 });
  assert.equal(st.aimEq.length, 2); assert.deepEqual(st.aimEq[0], ["2026-12-01", 11330, 10605]); assert.equal(st.aimEq[1][1], 11440);
});

test("endeks ETF satırı: sinyal taşımaz, sektörü 'Endeks ETF', arama için hazır", () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ ts: Date.parse("2026-10-01") + i * 864e5, close: 500 + i }));
  const [r] = buildScanRows([{ sym: "IWM", price: 540, signal: "AL", passed: false, rsi: 55, adx: 20 }], () => rows, { sec: () => "Endeks ETF · Russell 2000", exch: () => "ETF" });
  assert.equal(r.s, "IWM"); assert.equal(r.sig, null); assert.equal(r.sec, "Endeks ETF · Russell 2000"); assert.equal(r.sp.length, 22);
});

test("push sonrası kendiliğinden: zincir push ile başlar, yeni kodu 2 dk'da alır; site yalnız açık tema", () => {
  const wf = readFileSync(new URL("../.github/workflows/scan.yml", import.meta.url), "utf8");
  assert.match(wf, /\n  push:\n    branches: \[main\]/); assert.match(wf, /last_git \)\) -ge 120 \]/);
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.ok(!/data-theme="dark"|prefers-color-scheme: dark\) \{ :root/.test(html));
  assert.match(html, /\["idx", "📊 Endeksler"\]/);
});

import { mergePick } from "../bot/aimodel.mjs";
test("Model 10: yapay zekâ eksik seçerse (≥6) nicel sıradan tamamlanır; nicelse nedeni mesajda", () => {
  const rows = Array.from({ length: 30 }, (_, i) => row("S" + i, { sec: "X" + (i % 6), mom12: 0.1 + i / 100 }));
  const c = aimCandidates(rows), pool = c.slice(0, 25);
  assert.equal(mergePick(pool.slice(0, 5).map(x => ({ sym: x.sym, why: "g" })), pool, c), null);
  const m = mergePick([...pool.slice(3, 10).map(x => ({ sym: x.sym, why: "g" })), { sym: "ZZZ", why: "x" }], pool, c);
  assert.equal(m.n, 7); assert.equal(m.picks.length, 10); assert.equal(new Set(m.picks.map(p => p.sym)).size, 10);
  assert.match(fmtAim({ by: "quant", aiErr: "ANTHROPIC_API_KEY tanımlı değil", picks: [{ sym: "A", px0: 1, fpe: 10, gr: 0.1 }] }), /yapay zekâ kullanılamadı: ANTHROPIC_API_KEY/);
});

test("yeni opsiyon karnesi eski opsiyon karnesine (st.optBook) karışmaz; karışmış kayıt taşınır", () => {
  const s = readFileSync(new URL("../bot/portfolio.mjs", import.meta.url), "utf8");
  assert.ok(!/st\.optBook \|\|=|addOpt\(\(st\.optBook/.test(s));
  const st = { optBook: [{ id: "X|c", date: "2026-11-20", legs: [] }, { hz: "swing", sym: "A", d: "2026-11-29", K: 1, prem: 1, iv: 0.3, exp: "2026-12-30", res: null }] };
  const mig = new Function("st", s.match(/if \(st\.optBook\?\.some[^\n]*/)[0]);
  mig(st); assert.equal(st.optBook.length, 1); assert.equal(st.optKarne.length, 1); assert.equal(st.optKarne[0].sym, "A");
});

import { grade, fmtDegerle } from "../bot/degerle.mjs";
test("değer listesi: motor AL/SAT önce; ucuz + trend yukarı = aday; 200g altı = değer tuzağı riski", () => {
  const v = { fpe: 10, epsF: 11, epsCY: 10 };
  assert.equal(grade("A", { passed: true, signal: "AL", a200: 0.1, mom12: 0.2, price: 10 }, v).cat, "al");
  assert.equal(grade("B", { passed: false, signal: "NÖTR", a200: 0.1, mom12: 0.2, price: 10, rsi: 50 }, v).cat, "aday");
  assert.equal(grade("C", { passed: false, a200: -0.1, mom12: 0.3, price: 10 }, v).cat, "tuzak");
  assert.equal(grade("D", { passed: false, a200: 0.1, mom12: 0.3, price: 10 }, { fpe: 10, epsF: 9, epsCY: 10 }).cat, "notr");
  assert.equal(grade("E", null, v).cat, "yok");
  const t = fmtDegerle([grade("B", { passed: false, a200: 0.1, mom12: 0.2, price: 10, rsi: 25 }, v, true), grade("E", null, v)], "test");
  assert.match(t, /🧠 B \$10\.00 · F\/K 10\.0 · büyüme \+%10/); assert.match(t, /aşırı satılmış/); assert.match(t, /— VERİ YOK\nE/);
});


import { flowOf, rankFlow, fmtFlowSig } from "../bot/optflow.mjs";
test("opsiyon hacmi: AL → CALL, SAT → PUT; yönde en hacimli alınabilir kontrat; toplam hacme göre sıra", () => {
  const now = Date.parse("2026-11-30T17:00:00Z") / 1e3, exp = now + 4 * 864e2;
  const ch = [{ exp, calls: [{ strike: 100, bid: 1, ask: 1.2, vol: 500, oi: 900 }, { strike: 105, bid: 0, ask: 0.1, vol: 9000, oi: 1 }], puts: [{ strike: 95, bid: 0.8, ask: 1, vol: 2000, oi: 50 }] }];
  const a = flowOf({ sym: "A", signal: "AL", price: 99.123, target1: 110, stopLoss: 95 }, ch, now);
  assert.equal(a.dir, "C"); assert.equal(a.K, 100); assert.equal(a.tot, 9500);
  const b = flowOf({ sym: "B", signal: "SAT", price: 50 }, ch, now);
  assert.equal(b.dir, "P"); assert.equal(b.K, 95);
  assert.equal(flowOf({ sym: "C", signal: "AL", price: 1 }, [{ exp: now + 90 * 864e2, calls: ch[0].calls }], now), null);
  assert.deepEqual(rankFlow([b, null, a]).map(x => x.sym), ["A", "B"]);
  assert.match(fmtFlowSig([a], "12:00"), /🟢 A CALL · \d\d\.\d\d 100C ~\$1\.10 · hacim 500\/açık 900 \(call toplam 9\.5K · P\/C 0\.21\) · ⚠️ spread geniş · hisse AL \$99\.12 h110 s95/);
  assert.equal(a.newPos, false); assert.equal(b.newPos, true); assert.ok(a.iv > 0); assert.equal(a.prem, 1.16);
});

test("paper kapanmış emirler sayfalı: 500'den fazla emirde yeni limit emirler kaybolmaz (dolum kaydı)", async () => {
  const { closedOrders } = await import("../bot/portfolio.mjs");
  const all = Array.from({ length: 1203 }, (_, i) => ({ id: "o" + i, submitted_at: new Date(Date.parse("2026-11-01") + i * 60e3).toISOString() })), urls = [];
  const call = async (m, u) => { urls.push(u); const a = Date.parse(decodeURIComponent(u.match(/after=([^&]+)/)[1])), first = urls.length === 1; return all.filter(o => (first ? Date.parse(o.submitted_at) >= a : Date.parse(o.submitted_at) > a)).slice(0, 500); };
  const r = await closedOrders("2026-11-01", call);
  assert.equal(r.length, 1203); assert.equal(urls.length, 3); assert.equal(r.at(-1).id, "o1202");
  assert.equal(await closedOrders("2026-11-01", async () => null), null);
  assert.ok(readFileSync(new URL("../bot/portfolio.mjs", import.meta.url), "utf8").includes("|| st.optRec.fill == null ||"));   // null alan da yeniden hesaplanır
});
