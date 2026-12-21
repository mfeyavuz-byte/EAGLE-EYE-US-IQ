import { test } from "node:test";
import assert from "node:assert/strict";
import { checkExit, fmtExit, optValue, ideaId } from "../bot/exits.mjs";
import { roundTrips, paperQty, orderId } from "../bot/optpaper.mjs";
import { tuneOne, tunedValue, TUNE } from "../bot/tune.mjs";
import { realizedMoves, atmStraddle, yahooTiming, straddleValue } from "../bot/earnings.mjs";
import { usDate, timeOf } from "../data/nasdaq.mjs";

const it = { src: "idx", sym: "SPY", dir: "C", ts: 0, S: 100, stop: 99, target: 102, tstop: 45, K: 100, exp: "2026-12-04", prem: 1.5, iv: 0.2 };

test("çıkış: stop önceliği, hedef, zaman, kapanış", () => {
  assert.equal(checkExit(it, { px: 100.5, hi: 101, lo: 99.8, now: 10 * 60e3 }), null);
  assert.equal(checkExit(it, { px: 101, hi: 102.2, lo: 98.9, now: 6e4 }).why, "STOP");      // ikisi birden → STOP
  assert.equal(checkExit(it, { px: 102.1, hi: 102.1, lo: 99.5, now: 6e4 }).why, "HEDEF");
  assert.equal(checkExit(it, { px: 100.4, hi: 100.6, lo: 99.6, now: 46 * 60e3 }).why, "ZAMAN");
  assert.equal(checkExit(it, { px: 100.4, now: 6e4, toCloseMin: 4 }).why, "KAPANIŞ");
  const put = { ...it, dir: "P", stop: 101, target: 98 };
  assert.equal(checkExit(put, { px: 97.9, hi: 100.2, lo: 97.9, now: 6e4 }).why, "HEDEF");
  assert.equal(checkExit(it, { px: 0, now: 6e4 }), null);
  assert.equal(ideaId(it), "idx-SPY-0");
  const v = optValue(it, 102, Date.parse("2026-12-01T15:00:00Z"), Date.parse("2026-12-04T21:00:00Z"));
  assert.ok(v > 2 && v < 4);
  assert.match(fmtExit(it, { why: "HEDEF", px: 102 }, v, true), /^✅ KAPAT: SPY 100C 04\.12 — hedef geldi \(SPY 102\.00, \+2\.0R\) · opsiyon ~\$[\d.]+ \(\+%\d+\) 🧾$/);
});

test("sanal opsiyon: adet, emir kimliği, FIFO tur hesabı", () => {
  assert.equal(paperQty(2.5, 1000), 4); assert.equal(paperQty(15, 1000), 1); assert.equal(paperQty(40, 1000), 0); assert.equal(paperQty(0), 0);
  assert.ok(orderId("idx-BRK.B-1795636961000-extra-long-tail-xxxxxxxxxxxxxxxxxxx").length <= 48);
  const o = (side, qty, px, t, sym = "SPY261204C00600000") => ({ asset_class: "us_option", status: "filled", symbol: sym, side, filled_qty: String(qty), filled_avg_price: String(px), filled_at: t });
  const s = roundTrips([o("buy", 2, 1.0, "2026-12-01T15:00:00Z"), o("sell", 2, 1.5, "2026-12-01T15:30:00Z"),
    o("buy", 1, 2.0, "2026-12-01T16:00:00Z", "QQQ"), o("sell", 1, 1.0, "2026-12-01T16:30:00Z", "QQQ"), o("buy", 1, 3, "2026-12-01T17:00:00Z", "X")]);
  assert.equal(s.n, 2); assert.equal(s.wins, 1); assert.equal(Math.round(s.pnl), 0); assert.equal(s.open, 1);
  assert.ok(Math.abs(s.avgRet - 0) < 1e-9);                        // (+50% −50%) / 2
});

test("eşik ayarı: veri azsa varsayılan, kaybeden alt eşik sıkılaşır, bozuk dosya reddedilir", () => {
  const mk = (score, r, n) => Array.from({ length: n }, () => ({ res: r > 0 ? "HEDEF" : "STOP", r, score }));
  assert.equal(tuneOne(mk(3, 2, 10), TUNE.idx).value, 3);                                  // 10 < 40
  const ideas = [...mk(3, -1, 60), ...mk(4, 2, 25)];                                    // ≥3: (−60+50)/85 < 0
  const t = tuneOne(ideas, TUNE.idx);
  assert.equal(t.value, 3.5);                                                               // ≥3.5 → yalnız 4'lük kazananlar
  const bad = tuneOne(mk(4.5, -1, 50), TUNE.idx);
  assert.equal(bad.value, 4.5); assert.equal(bad.warn, true);
  assert.equal(tunedValue({ idx: 99 }, "idx"), 3); assert.equal(tunedValue({ fast: 4 }, "fast"), 4); assert.equal(tunedValue(null, "fast"), 3.5);
});

test("bilanço: gerçek tepki, ATM straddle, saat, tarih", () => {
  const day = (d, c) => ({ ts: Date.parse(d + "T14:30:00Z"), close: c });
  const daily = [day("2026-10-27", 100), day("2026-10-28", 101), day("2026-10-29", 110), day("2026-10-30", 111)];
  const m = realizedMoves(daily, ["2026-10-28"]);
  assert.ok(Math.abs(m[0] - (110 / 101 - 1)) < 1e-9);                                      // D+1 tepkisi daha büyük
  const leg = (K, bid, ask, sym) => ({ strike: K, bid, ask, sym });
  const s = atmStraddle([leg(95, 6, 6.2, "C95"), leg(100, 3, 3.1, "C100")], [leg(100, 2.9, 3, "P100"), leg(105, 6, 6.3, "P105")], 99);
  assert.equal(s.K, 100); assert.equal(s.occC, "C100"); assert.ok(Math.abs(s.cost - (3.05 + 2.95 + 0.3 * 0.2)) < 0.011);
  assert.equal(atmStraddle([], [], 100), null);
  assert.equal(straddleValue({ calls: [leg(100, 4, 4.2, "C100")], puts: [leg(100, 1, 1.2, "P100")] }, "C100", "P100").toFixed(2), "5.08");                                     // 5.2 − 0.3×0.4
  assert.deepEqual(yahooTiming(Date.parse("2026-10-28T20:05:00Z") / 1e3), { date: "2026-10-28", when: "amc" });
  assert.equal(yahooTiming(Date.parse("2026-10-28T11:00:00Z") / 1e3).when, "bmo");
  assert.equal(usDate("7/29/2026"), "2026-07-29"); assert.equal(timeOf("time-after-hours"), "amc"); assert.equal(timeOf("time-not-supplied"), null);
});

test("sanal karne vadeye göre ayrılır (0DTE / 1–3 gün / 4+ gün)", async () => {
  const { tenorOf } = await import("../bot/optpaper.mjs");
  assert.equal(tenorOf("SPY261127C00726000", "2026-11-27T15:00:00Z"), "0DTE");
  assert.equal(tenorOf("SPY261130C00726000", "2026-11-27T15:00:00Z"), "1–3 gün");
  assert.equal(tenorOf("SPY261204P00700000", "2026-11-27T15:00:00Z"), "4+ gün");
  const o = (side, px, t, sym) => ({ asset_class: "us_option", status: "filled", symbol: sym, side, filled_qty: "1", filled_avg_price: String(px), filled_at: t });
  const s = roundTrips([o("buy", 1, "2026-11-27T15:00:00Z", "SPY261127C00726000"), o("sell", 2, "2026-11-27T15:30:00Z", "SPY261127C00726000"),
    o("buy", 2, "2026-11-27T15:00:00Z", "SPY261204C00726000"), o("sell", 1, "2026-11-27T16:00:00Z", "SPY261204C00726000")]);
  assert.equal(s.byTenor["0DTE"].n, 1); assert.equal(s.byTenor["4+ gün"].n, 1); assert.ok(s.byTenor["0DTE"].pnl > 0 && s.byTenor["4+ gün"].pnl < 0);
});

test("🛡️ alım gücü tavanı: eksi nakit, bekleyen emir ve brüt tavan alımı keser", async () => {
  const { freeOf } = await import("../bot/paper.mjs");
  assert.equal(freeOf({ equity: "95456", cash: "-62918", long_market_value: "158374" }), 0);                       // canlıdaki durum → yeni alım YOK
  assert.equal(freeOf({ equity: "100000", cash: "50000", non_marginable_buying_power: "20000", long_market_value: "50000" }), 20000);   // bekleyen emir ayrılmış
  assert.equal(freeOf({ equity: "100000", cash: "60000", long_market_value: "85000" }), 5000);                       // brüt %90 tavanı
  assert.equal(freeOf(null), 0);
});

test("🛡️ eşzamanlı: hisse modeli + opsiyon aynı hesapta — bekleyen emir iki tarafta da düşülür, %90 brüt tavan aşılmaz", async () => {
  const { freeOf, pendingOf, BPR } = await import("../bot/paper.mjs");
  const acc = { equity: "100000", cash: "40000", long_market_value: "50000" };            // Alpaca nakit temelli alım gücünü vermedi (en kötü durum)
  assert.equal(freeOf(acc), 40000);
  // 1) hisse modeli seans dışında $30k piyasa emri verdi (dolmadı: nakit düşmedi) — bracket bacakları (satış) sayılmaz
  const ord = [{ id: "a", side: "buy", qty: "100", filled_qty: "0", asset_class: "us_equity" }, { id: "a1", side: "sell", qty: "100", limit_price: "330" }];
  const pend = pendingOf(ord, { a: 30000 });
  assert.equal(pend, 30000);
  assert.equal(freeOf(acc, BPR.GROSS, pend), 10000);                                      // 2) opsiyon tarafı yalnız kalan $10k'yı görür
  // 3) opsiyon $8k limitli emir de bekliyor → brüt tavan: 100k×0.9 − 50k − 38k = 2k
  const p2 = pendingOf([...ord, { id: "b", side: "buy", qty: "4", filled_qty: "0", limit_price: "20", asset_class: "us_option" }], { a: 30000 });
  assert.equal(p2, 38000); assert.equal(freeOf(acc, BPR.GROSS, p2), 2000);
  // 4) kısmi dolum: yalnız dolmamış kısım · tahmini bilinmeyen piyasa emri 0 (Alpaca alım gücü yedekte)
  assert.equal(pendingOf([{ id: "c", side: "buy", qty: "10", filled_qty: "6", asset_class: "us_equity" }], { c: 1000 }), 400);
  assert.equal(freeOf({ ...acc, non_marginable_buying_power: "5000" }, BPR.GROSS, 0), 5000);
  assert.ok(freeOf({ equity: "100000", cash: "95000", long_market_value: "0" }, BPR.GROSS, 95000) === 0);   // hiçbir senaryoda eksi nakit yok
});

test("🚫 ortak hesapta açığa satış yok: satış adedi kendi adedi ve pozisyondaki serbest adetle sınırlı", async () => {
  const { sellQty } = await import("../bot/paper.mjs");
  assert.equal(sellQty(10, null), 0);                                                    // pozisyon yok (başkası kapattı) → satış yok
  assert.equal(sellQty(10, { qty: "0", qty_available: "0" }), 0);
  assert.equal(sellQty(10, { qty: "-5", qty_available: "-5" }), 0);                      // eksi (açık) pozisyon → asla satış
  assert.equal(sellQty(10, { qty: "25", qty_available: "25" }), 10);                     // ortak pozisyon: yalnız kendi adedi
  assert.equal(sellQty(10, { qty: "25", qty_available: "6" }), 6);                       // diğer modelin braket bacağı adet tutuyor → serbest kadar
  assert.equal(sellQty(10, { qty: "4" }), 4);
  for (const own of [0, 1, 7, 100]) for (const q of [0, 3, 50]) assert.ok(sellQty(own, { qty: String(q), qty_available: String(q) }) <= q);
});

test("📒 model defteri: ortak hesap emirleri modele ayrılır (braket bacağı = Hisse AL, m10- = Model 10, opsiyon ×100) + braket uyumu", async () => {
  const { modelLedger, fmtLedger, bracketOk } = await import("../bot/paper.mjs");
  const o = (sym, side, q, px, t, extra = {}) => ({ symbol: sym, side, filled_qty: String(q), filled_avg_price: String(px), filled_at: t, ...extra });
  const orders = [
    o("AAA", "buy", 10, 100, "2026-12-01T15:00:00Z", { client_order_id: "hs-b-AAA", legs: [o("AAA", "sell", 10, 110, "2026-12-03T15:00:00Z"), { symbol: "AAA", side: "sell", filled_qty: "0" }] }),
    o("AAA", "buy", 5, 101, "2026-12-01T16:00:00Z", { client_order_id: "m10-b-AAA" }),          // aynı hisse, Model 10 — Hisse AL ile karışmaz
    o("AAA", "sell", 5, 99, "2026-12-04T15:00:00Z", { client_order_id: "m10-s-AAA" }),
    o("X1", "buy", 2, 1.5, "2026-12-01T15:00:00Z", { asset_class: "us_option" }), o("X1", "sell", 2, 2.5, "2026-12-02T15:00:00Z", { asset_class: "us_option" }),
  ];
  const L = modelLedger(orders, [{ symbol: "BBB", unrealized_pl: "40" }, { symbol: "CCC", unrealized_pl: "-15" }], new Set(["CCC"]));
  assert.deepEqual([L.hisse.n, L.hisse.pnl, L.hisse.ret, L.hisse.unreal], [1, 100, 0.1, 40]);
  assert.deepEqual([L.m10.n, L.m10.pnl, L.m10.unreal], [1, -10, -15]);
  assert.deepEqual([L.opsiyon.n, L.opsiyon.pnl], [1, 200]);
  assert.match(fmtLedger(L).join(" | "), /Hisse AL: 1 işlem · isabet %100 · gerçekleşen \+\$100 \(\+%10\.0\) · açık \+\$40/);
  const oo = [{ symbol: "AAA", side: "sell", stop_price: "95" }, { symbol: "AAA", side: "sell", limit_price: "120" }, { symbol: "BBB", side: "sell", stop_price: "9" }];
  assert.equal(bracketOk("AAA", oo), true); assert.equal(bracketOk("BBB", oo), false);   // hedef emri yok → uyumsuz
});

test("🔍 ani hareket giriş farkı: canlı giriş (IEX) ↔ birleşik 1 dk mum, R cinsinden; karnede satır", async () => {
  const { settleOne, fmtIdeaReport } = await import("../bot/ideabook.mjs");
  const t0 = Date.parse("2026-12-04T15:00:00Z"), bars = [0, 1, 2].map(k => ({ ts: t0 + k * 60e3, open: 100, high: 100.2, low: 99.9, close: 100 }));
  const it = { sym: "X", dir: "C", ts: t0 + 10e3, hor: 3, S: 100.5, stop: 99.5, target: 102.5 };   // IEX girişi birleşik kapanıştan 0.5 yukarıda (aleyhte), R = 1
  settleOne(it, bars, t0 + 600e3); assert.equal(it.dS, 0.5);
  assert.match(fmtIdeaReport({ fast: { ideas: [{ ...it, src: "fast" }] } }, t0 + 864e5), /Giriş farkı \(canlı IEX ↔ birleşik 1 dk\), 1 fikir: ort\. 0\.50R/);
});

test("🧷 braket: canlı bacaklar dolmuş braket alımından okunur ('held' stop dahil; dolmuş/iptal bacak sayılmaz)", async () => {
  const { bracketOk, bracketLegs } = await import("../bot/paper.mjs");
  const ao = [
    { symbol: "AAA", side: "buy", order_class: "bracket", filled_qty: "10", legs: [{ symbol: "AAA", side: "sell", status: "new", limit_price: "120" }, { symbol: "AAA", side: "sell", status: "held", stop_price: "95" }] },
    { symbol: "BBB", side: "buy", order_class: "bracket", filled_qty: "5", legs: [{ symbol: "BBB", side: "sell", status: "new", limit_price: "50" }, { symbol: "BBB", side: "sell", status: "canceled", stop_price: "40" }] },
    { symbol: "CCC", side: "buy", order_class: "bracket", filled_qty: "0", legs: [{ symbol: "CCC", side: "sell", status: "held", stop_price: "9" }] },
  ];
  assert.equal(bracketOk("AAA", bracketLegs(ao, "AAA")), true);
  assert.equal(bracketOk("BBB", bracketLegs(ao, "BBB")), false);   // stop bacağı iptal → korumasız
  assert.deepEqual(bracketLegs(ao, "CCC"), []);                     // dolmamış alım sayılmaz
});

test("🔍 karne ↔ paper uzlaştırma: kontrat bazında giriş kayması, çıkış farkı, geç kapanış", async () => {
  const { optRecon, fmtRecon, roundTrips } = await import("../bot/optpaper.mjs");
  const f = (sym, side, px, t) => ({ asset_class: "us_option", status: "filled", symbol: sym, side, filled_qty: "1", filled_avg_price: String(px), filled_at: t });
  const tr = roundTrips([f("A1", "buy", 2.2, "2026-12-01T15:00:00Z"), f("A1", "sell", 2.4, "2026-12-03T15:00:00Z"), f("Z9", "buy", 1, "2026-12-01T15:00:00Z"), f("Z9", "sell", 1, "2026-12-02T15:00:00Z")]).trips;
  const r = optRecon(tr, [{ occ: "A1", pq: 1, d: "2026-12-01", prem: 2, rret: 0.5, end: "2026-12-02" }]);
  assert.deepEqual([r.n, r.un, r.es, r.xg, r.gec, r.kr], [1, 1, 0.1, -0.2, 1, 0.5]);   // dolum 2.2 (+%10) · karne çıkışı 3.0, paper 2.4 (−%20) · bir gün geç
  assert.equal(r.pr, +(2.4 / 2.2 - 1).toFixed(4));
  const rb = optRecon(tr, [{ occ: "A1", pq: 1, d: "2026-12-01", prem: 2 }], [{ occ: "Z9", paper: { id: "x" } }]);
  assert.deepEqual(Object.keys(rb.by).sort(), ["gunici", "karne"]); assert.equal(rb.by.gunici.n, 1);
  const { fmtReconBy } = await import("../bot/optpaper.mjs"); assert.match(fmtReconBy(rb), /gün içi \(ani hareket \/ kurulum\) 1 işlem/);
  assert.match(fmtRecon(r), /1 eşleşen opsiyon\): paper ort \+%9 · gerçek fiyatlı 1 işlemde paper \+%9 ↔ karne \+%50 · giriş kayması \+%10 · çıkış farkı −%20 · 1 geç kapanış/);
});

test("🚦 paper kapıları + limit giriş: gün içi / straddle kapalı, karne açık · limit = prim + %1 opsiyon adımına yukarı", async () => {
  const { PAPER_SRC, limitOf } = await import("../bot/optpaper.mjs");
  assert.deepEqual(PAPER_SRC, { karne: true, gunici: false, straddle: false });
  for (const p of [0.05, 0.12, 0.2, 0.3, 0.5, 0.95, 1.2, 2, 2.97, 3, 4, 10, 25.3]) for (const c of [false, true]) { const l = limitOf(p, c); assert.ok(l <= p * 1.03 + 1e-9, `${p} ${c} → ${l}`); assert.ok(l > 0); }
  assert.equal(limitOf(0.2), 0.2); assert.equal(limitOf(0.3), 0.3); assert.equal(limitOf(0.95), 0.96); assert.equal(limitOf(2), 2.02); assert.equal(limitOf(4), 4.05); assert.equal(limitOf(10), 10.1);
  assert.equal(limitOf(0.3, true), 0.3); assert.equal(limitOf(0.2, true), 0.2); assert.equal(limitOf(1.2, true), 1.2); assert.equal(limitOf(4, true), 4.1);   // kaba adım: tavanı aşan yukarı yuvarlama yerine aşağı
  const { fillStats, fmtFill } = await import("../bot/optpaper.mjs");
  const od = [{ side: "buy", type: "limit", symbol: "AAPL261218C00200000", limit_price: "1.02", filled_qty: "1", filled_avg_price: "1.00" }, { side: "buy", type: "limit", symbol: "AAPL261218C00200000", limit_price: "0.31", filled_qty: "0" }, { side: "buy", type: "limit", symbol: "AAPL", limit_price: "5", filled_qty: "1", filled_avg_price: "5" }];
  assert.deepEqual(fillStats(od), { n: 2, fill: 1, miss: 1, vsLim: -0.0196 });
  assert.match(fmtFill({ fill: fillStats(od) }), /2 emir · 1 doldu · 1 dolmadı .*altında ort %2\.0/);
});

test("🧾 kaynak başına kümülatif $ eğrisi (işlem sırasıyla)", async () => {
  const { optRecon } = await import("../bot/optpaper.mjs");
  const r = optRecon([{ sym: "B", t: "2026-12-02", pnl: -50, ret: -0.5, buy: 1, sell: 0.5 }, { sym: "A", t: "2026-12-01", pnl: 100, ret: 1, buy: 1, sell: 2 }, { sym: "B", t: "2026-12-03", pnl: -20, ret: -0.2, buy: 1, sell: 0.8 }], [{ pq: 1, occ: "A", d: "2026-12-01", prem: 1 }], [{ paper: {}, occ: "B" }]);
  assert.deepEqual(r.by.karne.cum, [100]); assert.deepEqual(r.by.gunici.cum, [-50, -70]);
});

test("ℹ️ ani hareket bilgi: karne satırı yalnız fast fikirlerinden, R dayanak fiyatıyla", async () => {
  const { FAST_INFO, fastKarne } = await import("../bot/fast.mjs");
  assert.equal(FAST_INFO, true);
  const I = [{ src: "fast", res: "STOP", r: -1, ts: 1 }, { src: "fast", res: "HEDEF", r: 2, ts: 2 }, { src: "fast", res: "STOP", r: -1, ts: 3 }, { src: "setup", res: "HEDEF", r: 2, ts: 4 }];
  assert.equal(fastKarne(I), "   ℹ️ Kanıtlı kenar yok — karne 3 sonuç · isabet %33 · ort +0.00R (dayanak fiyatıyla)");
  assert.match(fastKarne([]), /ölçüm sürüyor/);
});

test("🛑 son test vetosu: canlı kurulum = doğrulama + son test aynı yön (≥ 10) · model son test AUC + ort", async () => {
  const { setupTeOk, modelTeOk } = await import("../bot/setuplive.mjs");
  assert.equal(setupTeOk({ m: 0.3, te: { n: 12, m: 0.1 } }), true);
  assert.equal(setupTeOk({ m: 0.3, te: { n: 12, m: -0.05 } }), false);   // doğrulamada iyi, son testte ters → veto
  assert.equal(setupTeOk({ m: 0.3, te: { n: 6, m: 0.4 } }), false);      // son test yetersiz → canlı değil
  assert.equal(setupTeOk({ m: 0.3, te: null }), false);
  assert.equal(modelTeOk(0.55, { n: 30, m: 0.02 }), true); assert.equal(modelTeOk(0.5, { n: 30, m: 0.02 }), false); assert.equal(modelTeOk(0.6, { n: 30, m: -0.01 }), false);
});

test("📋 istek zinciri: ✅ yalnız tamam + kabul + commit + test + canlı alan; eksik adıyla yazılır", async () => {
  const { istekEval, fieldOk, fmtIstek } = await import("../bot/istek.mjs");
  const M = { paper: { rec: { fill: { n: 2 } } }, vk: { split: {} }, x: [] };
  assert.equal(fieldOk(M, "paper.rec.fill"), true); assert.equal(fieldOk(M, "vk.split"), false); assert.equal(fieldOk(M, "x"), false); assert.equal(fieldOk(M, "yok.alan"), false);
  const R = { d: "2026-12-08", items: [
    { id: 1, ozet: "limit", durum: "tamam", kabul: 2, commits: ["abc"], eksik: [], canli: ["paper.rec.fill"] },
    { id: 2, ozet: "bh", durum: "tamam", kabul: 1, commits: ["abc"], eksik: [], canli: ["vk.split.gapdown.p"] },
    { id: 3, ozet: "yarım", durum: "acik", kabul: 1, commits: [], eksik: ["commit"], canli: [] },
    { id: 4, ozet: "anahtar", durum: "kullanicida", kabul: 1, commits: [], eksik: [], canli: [] },
    { id: 5, ozet: "vazgeçildi", durum: "iptal", kabul: 1, commits: [], eksik: [], canli: [] }] };
  const E = istekEval(R, M);
  assert.equal(E.n, 3); assert.equal(E.ok, 1); assert.equal(E.puan, 0.333);
  assert.deepEqual(E.eksik, [{ id: 2, ozet: "bh", eksik: ["canlı alan vk.split.gapdown.p"] }]);
  assert.deepEqual(E.acik, [{ id: 3, ozet: "yarım" }]); assert.deepEqual(E.bekle, [{ id: 4, ozet: "anahtar" }]);
  assert.match(fmtIstek(E), /1\/3 doğrulandı \(%33\)[\s\S]*⚠ #2 bh — eksik: canlı alan vk\.split\.gapdown\.p[\s\S]*⏳ #3 yarım[\s\S]*👤 #4 anahtar/);
  assert.match(fmtIstek(null), /defter boş/);
});

test("🧪 kaynak kapısı + 🎯 çıkış ölçümü: kaynak ↔ diğerleri (p + BH) · kâr al ↔ tut eşli bootstrap · Telegram/site aynı", async () => {
  const { srcGate, fmtOptKarne } = await import("../bot/optbook.mjs"), { tpStudy } = await import("../bot/optwatch.mjs");
  const now = Date.parse("2026-12-08");
  const H = i => (i * 7919) % 13 < 6;                                                               // düzensiz atama (periyodik veri dairesel plaseboyu yanıltır)
  const book = Array.from({ length: 60 }, (_, i) => ({ res: "SÜRE", src: H(i) ? "Hacim" : "Formasyon", rret: H(i) ? 1 + (i % 5) * 0.1 : -0.5 + (i % 7) * 0.02, peak: H(i) ? 1.5 : 0.1,
    d: new Date(now - (60 - i) * 864e5).toISOString().slice(0, 10) }));
  const g = srcGate(book, now);
  assert.ok(g.Hacim.p < 0.05 && g.Hacim.bh === true, JSON.stringify(g.Hacim)); assert.equal(g.Formasyon.bh, false);
  assert.equal(srcGate(book.slice(0, 6), now).Hacim, undefined);                                   // < 5 sonuç → sınanmaz
  const tp = tpStudy(book, now); assert.ok(tp.pb.tp50 && tp.pb.tp50.d < 0 && tp.pb.tp50.hi < 0);  // tutmak açıkça iyi → +%50'de çık anlamlı kötü
  const t = fmtOptKarne({ all: { n: 60, real: 60, win: 0.5, avg: 0.3, est: { n: 0 } }, hz: {}, src: { Hacim: { n: g.Hacim.n, win: 1, avg: 1.2 } }, sg: g, tp, open: 0, last: [] });
  assert.match(t, /Hacim: \d+ .* · p 0\.\d+ ✓ kanıtlı kaynak \(bütçe değişikliği onayınla\)/); assert.match(t, /\+%50'de çık ↔ tut \(eşli bootstrap\) · fark .*❌ anlamlı kötü/);
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("↔ tut (eşli bootstrap)") && html.includes("OK.sg[k].bh ? \" ✓ kanıtlı\""));
});

test("💸 kâr atfı + 📈 model eğrisi: model başına gerçekleşen + açık, en çok kaybettiren ve payı · kümülatif $ · Telegram/site aynı", async () => {
  const { attrOf, fmtAttr, modelLedger } = await import("../bot/paper.mjs");
  const A = attrOf({ hisse: { pnl: -900, unreal: -100 }, m10: { pnl: 200, unreal: 50 }, opsiyon: { pnl: -300, unreal: 0 } });
  assert.deepEqual(A, { by: { hisse: -1000, m10: 250, opsiyon: -300 }, tot: -1050, worst: "hisse", share: 0.769 });
  assert.match(fmtAttr(A), /Hisse AL −\$1,000 · Model 10 \+\$250 · Opsiyon −\$300 · toplam −\$1,050 → en çok kaybettiren Hisse AL \(kaybın %77'i\) — bütçe kısma önerisi, değişiklik onayınla/);
  assert.match(fmtAttr(attrOf({ m10: { pnl: 10, unreal: 0 } })), /kaybettiren model yok/); assert.equal(attrOf({}), null);
  const o = (side, px, t, sym = "AAA") => ({ symbol: sym, side, filled_qty: "10", filled_avg_price: String(px), filled_at: t, client_order_id: "eagle-h-x" });
  const L = modelLedger([o("buy", 10, "2026-12-01"), o("sell", 12, "2026-12-02"), o("buy", 10, "2026-12-03"), o("sell", 9, "2026-12-04")]);
  const k = Object.keys(L)[0]; assert.deepEqual(L[k].cum, [20, 10]);
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("— bütçe kısma önerisi, değişiklik onayınla") && html.includes("model başına gerçekleşen kümülatif $"));
});

test("🧪 kurulum listesi sitede + 📋 haftalık istek: Telegram ile aynı süzgeç (son test vetosu), haftalık özette uyum satırı", async () => {
  const { setupsSum } = await import("../bot/setuplive.mjs");
  const su = { d: "2026-12-08", v: 3, trials: 400, allow: [{ name: "orb", dir: "C", hor: 30, part: "tümü", dtg: "tümü", m: 0.3, te: { n: 15, m: -0.1 } }, { name: "vwap", dir: "P", hor: 60, part: "sabah", dtg: "tümü", m: 0.2, te: { n: 12, m: 0.1 } }],
    veto: [{ name: "gap", dir: "C", hor: 30, part: "tümü", dtg: "tümü", m: 0.4, te: { n: 4, m: 0.5 } }], model: { use: true, aucTe: 0.5, testN: 40, testAvgR: 0.1, auc: 0.6 } };
  const S = setupsSum(su);
  assert.deepEqual(S.live.map(a => a.name), ["vwap"]); assert.deepEqual(S.veto.map(a => a.name).sort(), ["gap", "orb"]); assert.equal(S.model.use, false);
  assert.equal(setupsSum(null), null);
  const { readFileSync } = await import("node:fs"); const run = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8"), html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.match(run, /🏆 Strateji ligi ve ayrıntı: \/lig · \/opsiyonlar`, "", \(await import\("\.\/istek\.mjs"\)\)\.fmtIstek/);
  assert.ok(html.includes("⚡ Gün içi kurulumlar") && html.includes("son test yalnız engeller"));
});

test("🔕 ani hareket sorusu: 30 sonuçta kenar yoksa bir kez sorulur · kapalıyken gölge kayıt (mesaj/paper/çıkış yok) · /ani komutu", async () => {
  const F = await import("../bot/fast.mjs");
  const mk = (n, r) => Array.from({ length: n }, (_, i) => ({ src: "fast", ts: i, res: i % 5 ? "STOP" : "HEDEF", r }));
  assert.equal(F.aniAskDue(mk(29, -0.5)), null);                                   // < 30 sonuç → sorma
  const s = F.aniAskDue(mk(30, -0.5)); assert.equal(s.n, 30);
  assert.equal(F.aniAskDue(mk(40, 0.2)), null);                                    // kenar var → sorma
  assert.match(F.fmtAniAsk(s), /30 sonuçta kanıtlı kenar yok .*\n.*\/ani kapat .*ölçüm gölgede sürer.*\/ani ac.*bir kez sorulur/s);
  const book = { ideas: mk(30, -0.5), aniAsk: 1 };
  assert.equal(await F.aniAskStep(book, null), false);                             // daha önce soruldu → tekrar yok
  assert.equal(await F.aniAskStep({ ideas: mk(30, -0.5) }, { on: { ani: false } }), false);   // zaten kapalı → sorma
  const { recentIdeas } = await import("../bot/panel.mjs");
  assert.equal(recentIdeas([{ src: "fast", muted: true, ts: 10, sym: "SPY", dir: "C" }], [], 20)[0].src, "ani hareket (gölge)");
  const { applyPrefCmd, isOn } = await import("../bot/prefs.mjs");
  assert.equal(isOn(applyPrefCmd({}, ["ani", "kapat"]).p, "ani"), false); assert.equal(isOn(applyPrefCmd({ on: { ani: false } }, ["ani", "ac"]).p, "ani"), true);
  const { readFileSync } = await import("node:fs"), rd = f => readFileSync(new URL(f, import.meta.url), "utf8");
  const fast = rd("../bot/fast.mjs"), run = rd("../bot/run.mjs");
  assert.match(fast, /scanFast\(st, Date\.now\(\), toClose, \{ ev, book, mute: !isOn\(prefs, "ani"\) \}\)/);   // kapalıyken de tarar (gölge)
  assert.ok(fast.includes("mute = opts.mute || !hv") && fast.includes("PAPER_SRC.gunici && !mute") && fast.includes("if (!mute) pushOpenLocal"));   // kapalıyken ya da düşük hacimde gölge
  assert.ok(run.includes('cmd === "/ani" ? (args.length ? ["ani", ...args] : []) : args') && run.includes('"/ani kapat · /ani ac'));
});

test("🧰 canlı durum aracı: --bekle + --istek tek komut, istek raporunu testlerle koşar · beceri belgesi aynı", async () => {
  const { readFileSync } = await import("node:fs"), rd = f => readFileSync(new URL(f, import.meta.url), "utf8");
  const L = rd("../tools/live.mjs"), K = rd("../.claude/skills/canli-durum/SKILL.md");
  assert.ok(L.includes('ISTEK = process.argv.includes("--istek")') && L.includes('execSync("node tools/istek.mjs rapor --test"'));
  assert.ok(K.includes("--bekle <kısa sha>") && K.includes("--istek"));
});

test("🎯 kâr al mesajı: tutmak anlamlı iyiyse satış tavsiyesi yok (ℹ + rakam) · anlamlı değil/ölçüm yok → eski tavsiye · stop aynı", async () => {
  const { judge } = await import("../bot/optwatch.mjs");
  const o = { sym: "A", K: 100, dir: "C", exp: "2026-12-31", prem: 4, target: 110, stop: 95, al: {} };
  const bad = { n: 29, hold: 1.9452, tp100: 0.4675, half50: 1.0738, pb: { tp100: { d: -1.48, lo: -1.86, hi: -0.02 }, half50: { d: -0.87, lo: -0.95, hi: -0.59 } } };
  const t1 = judge(o, { v: 6.2, S: 104, today: "2026-11-20", tp: bad }).alerts[0], t2 = judge(o, { v: 8.5, S: 106, today: "2026-11-20", tp: bad }).alerts[0];
  assert.equal(t1.key, "t1"); assert.match(t1.text, /ℹ️ ölçümde tutmak daha iyi \(29 işlem: tut \+%195 ↔ \+%50'de yarısını sat \+%107\) — satış tavsiyesi yok, stop aynı/); assert.doesNotMatch(t1.text, /satmayı düşün/);
  assert.equal(t2.key, "t2"); assert.match(t2.text, /tut \+%195 ↔ \+%100'de sat \+%47/); assert.doesNotMatch(t2.text, /en az yarısını sat/);
  const mixed = { ...bad, pb: { tp100: { d: 0.1, lo: -0.2, hi: 0.4 }, half50: { d: 0.3, lo: 0.1, hi: 0.5 } } };    // şans payında / kâr al iyi → eski tavsiye
  assert.match(judge(o, { v: 6.2, S: 104, today: "2026-11-20", tp: mixed }).alerts[0].text, /yarısını satmayı düşün/);
  assert.match(judge(o, { v: 8.5, S: 106, today: "2026-11-20" }).alerts[0].text, /en az yarısını sat/);
  assert.match(judge(o, { v: 1.9, S: 97, today: "2026-11-20", tp: bad }).alerts.map(a => a.text).join(), /zarar büyüyor/);
  const { checkPos } = await import("../bot/mypos.mjs");                                   // kendi pozisyon uyarısı da aynı ölçümle (eşlenik)
  const p = { sym: "SPY", K: 728, type: "C", exp: "2026-12-31", px: 4, alerts: {} };
  assert.match(checkPos(p, { mid: 6.2, S: 730, today: "2026-11-20", tp: bad }).find(a => a.key === "t1").text, /ℹ️ ölçümde tutmak daha iyi/);
  assert.match(checkPos(p, { mid: 8.2, S: 730, today: "2026-11-20" }).find(a => a.key === "tp").text, /en az yarısını sat/);
});

test("💸 kâr atfı kırılımı: kapatılmış opsiyon kaynağı ayrı · bütçe önerisi yalnız açık kaynaklar · site ikizi birebir aynı metin", async () => {
  const { attrOf, fmtAttr } = await import("../bot/paper.mjs");
  const L = { hisse: { pnl: -1400, unreal: -57 }, opsiyon: { pnl: -2992, unreal: -1500 } }, rec = { by: { gunici: { n: 13, pnl: -3147 }, karne: { n: 4, pnl: 1885 }, diger: { n: 2, pnl: -1730 } } };
  const A = attrOf(L, rec, { karne: true, gunici: false, diger: false });
  assert.equal(A.worst, "hisse"); assert.equal(A.tot, -5949);
  const t = fmtAttr(A);
  assert.match(t, /Opsiyon −\$4,492 \(karne \+\$1,885 · kapatıldı: gün içi −\$3,147 · straddle\/eski −\$1,730\)/);
  assert.match(t, /→ açık kaynaklarda en çok kaybettiren Hisse AL \(kaybın %100'i\) — bütçe kısma önerisi, değişiklik onayınla/);
  assert.equal(attrOf(L, null).worst, "opsiyon");                                                     // kırılım yoksa eski davranış
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const src = html.match(/const attrTxt = (A => \{[\s\S]*?kaybettiren model yok`\}`; \});/)?.[1]; assert.ok(src, "site attrTxt yok");
  const attrTxt = eval(src);
  for (const x of [A, attrOf(L, null), attrOf({ m10: { pnl: 10, unreal: 0 } }), attrOf(L, rec, { karne: true, gunici: true, diger: true })]) assert.equal(attrTxt(x), fmtAttr(x));
});
