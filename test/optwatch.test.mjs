import { test } from "node:test";
import assert from "node:assert/strict";
import { ivRank, ivBucket, addOpt, optStats, variantChoice, OB, fmtOptKarne } from "../bot/optbook.mjs";
import { judge, exitValue, watchIdeas, tpStudy, chainSnap, fmtEarnWeek } from "../bot/optwatch.mjs";
import { oi } from "../bot/portfolio.mjs";

test("IV sırası ve dilimi", () => {
  const h = Array.from({ length: 100 }, (_, i) => 0.2 + i * 0.002);            // 0.20 … 0.398
  assert.equal(ivRank(h, 0.2), 0); assert.equal(ivRank(h, 0.398), 1); assert.equal(ivRank(h.slice(0, 30), 0.3), null);
  assert.equal(ivBucket(0.1), "ucuz"); assert.equal(ivBucket(0.5), "orta"); assert.equal(ivBucket(0.9), "pahalı"); assert.equal(ivBucket(null), null);
});

test("karne: YALNIZ gerçek fiyat (model tahmini ayrı, karara girmez); gölge ana istatistiğe girmez; daha iyi kontrat türü seçilir", () => {
  const b = [], d = "2026-11-20", base = { hz: "swing", dir: "C", d, S: 100, K: 100, exp: "2026-12-30", prem: 4, iv: 0.3 };
  for (let i = 0; i < 10; i++) {
    addOpt(b, { ...base, src: "F", sym: "A" + i }); Object.assign(b.at(-1), { res: "SÜRE", ret: 0.5, rret: -0.1 });
    addOpt(b, { ...base, src: "F · OTM", sym: "A" + i, shadow: true }); Object.assign(b.at(-1), { res: "SÜRE", ret: 0.3, rret: 0.3 });
    addOpt(b, { ...base, src: "M", sym: "B" + i }); Object.assign(b.at(-1), { res: "HEDEF", ret: 2 });   // yalnız model (gerçek bilinmiyor)
  }
  const s = optStats(b, Date.parse("2026-11-25"));
  assert.equal(s.all.n, 10); assert.equal(s.all.real, 10); assert.equal(s.all.avg, -0.1);              // gerçek (rret) kullanıldı
  assert.equal(s.src.M, undefined); assert.deepEqual(s.all.est, { n: 10, avg: 2 });                    // model +200% karara/kaynağa girmez, yalnız bilgi
  assert.match(fmtOptKarne(s), /Tahmini \(model fiyatı, karara girmez\): 10 fikir/);
  assert.equal(s.src["F · OTM"].n, 10);
  assert.equal(variantChoice(s.src, "F"), "OTM");                                                        // OTM %30 > ana −%10
  assert.equal(variantChoice({ F: { n: 3, avg: 0 } }, "F"), null);
});

test("çıkış asistanı: hedef/stop kapatır; +%50 / +%100 / −%50 / vade / bilanço bir kez", () => {
  const o = { sym: "A", dir: "C", K: 100, exp: "2026-12-10", d: "2026-11-01", prem: 4, target: 110, stop: 95, al: {} };
  assert.deepEqual(judge({ ...o, d: "2026-12-03", al: {} }, { v: 4, S: 100, today: "2026-12-05" }).alerts.map(a => a.key), []);   // baştan kısa vadeli → vade uyarısı yok
  assert.equal(judge(o, { v: 5, S: 111, today: "2026-12-01" }).close, "HEDEF");
  assert.equal(judge(o, { v: 2, S: 94, today: "2026-12-01" }).close, "STOP");
  assert.deepEqual(judge(o, { v: 6.2, S: 104, today: "2026-11-20" }).alerts.map(a => a.key), ["t1"]);
  assert.deepEqual(judge(o, { v: 8.5, S: 106, today: "2026-11-20" }).alerts.map(a => a.key), ["t2"]);
  assert.deepEqual(judge(o, { v: 1.9, S: 97, today: "2026-12-05", earnD: "2026-12-08" }).alerts.map(a => a.key).sort(), ["dt", "er", "sl"]);
  o.al = { sl: 1, dt: 1, er: 1 }; assert.equal(judge(o, { v: 1.9, S: 97, today: "2026-12-05", earnD: "2026-12-08" }).alerts.length, 0);
  assert.equal(exitValue(o, { calls: [{ strike: 100, bid: 4, ask: 5 }] }), 4.2);                          // orta − %30 spread
});

test("izleme: gerçek fiyatla kapanış, paper satış, gölgeye uyarı yok; kapanmış fikre SONRAKİ günün zinciri yazılmaz, paper günde bir kapatılır", async () => {
  const book = [{ src: "F", hz: "swing", sym: "A", dir: "C", d: "2026-11-20", K: 100, exp: "2026-12-30", prem: 4, iv: 0.3, target: 110, stop: 95, occ: "A1", pq: 1, res: null },
    { src: "F · OTM", hz: "swing", sym: "A", dir: "C", d: "2026-11-20", K: 105, exp: "2026-12-30", prem: 2, iv: 0.3, target: 110, stop: 95, shadow: true, res: null },
    { src: "G", hz: "swing", sym: "B", dir: "C", d: "2026-11-10", K: 50, exp: "2026-12-30", prem: 1, iv: 0.3, res: "SÜRE", ret: 0.2, end: "2026-11-28", occ: "B1", pq: 1 }];
  const closed = [];
  const lines = await watchIdeas(book, "2026-11-30", { now: 1, live: async () => ({ A: 112 }), paperClose: async occ => closed.push(occ),
    chain: async sym => (sym === "A" ? { calls: [{ strike: 100, bid: 11, ask: 12, sym: "A1" }, { strike: 105, bid: 7, ask: 8 }] } : { calls: [{ strike: 50, bid: 1.5, ask: 1.7 }] }) });
  assert.equal(book[0].res, "HEDEF"); assert.equal(book[0].rret, 1.8); assert.equal(book[0].rk, "an"); assert.deepEqual(closed.sort(), ["A1", "B1"]);
  assert.equal(book[1].res, "HEDEF"); assert.equal(lines.length, 1);                                    // gölge de kapanır ama uyarı yok
  assert.equal(book[2].rret, undefined); assert.equal(book[2].pcD, "2026-11-30");                     // eski: 2 gün sonraki zincir "gerçek" sayılıyordu
  await watchIdeas(book, "2026-11-30", { now: 2, live: async () => ({}), paperClose: async occ => closed.push(occ), chain: async () => null });
  assert.equal(closed.filter(x => x === "B1").length, 1);                                               // aynı gün tekrar denemez
});

test("kâr alma eşiği ölçümü, zincir özeti, bilanço haftası metni", () => {
  const xs = Array.from({ length: 6 }, (_, i) => ({ d: "2026-11-20", res: "SÜRE", rret: i < 3 ? -0.5 : 0.2, peak: i < 3 ? 0.6 : 1.2 }));
  const t = tpStudy(xs, Date.parse("2026-11-30"));
  assert.equal(t.n, 6); assert.equal(t.hold, -0.15); assert.equal(t.tp50, 0.5); assert.equal(t.tp100, 0.25);
  const ch = { exp: Date.parse("2026-12-05") / 1e3, calls: [90, 95, 100, 105, 110, 115].map(K => ({ strike: K, bid: 1, ask: 1.1, yIV: 0.31, vol: 5, oi: 9 })), puts: [{ strike: 100, bid: 2, ask: 2.2, yIV: 0.3, vol: 1, oi: 2 }] };
  const c = chainSnap([ch], 101);
  assert.deepEqual(c.ex[0].rows.map(r => r.K), [95, 100, 105, 110, 90].sort((a, b) => a - b));
  assert.equal(c.ex[0].rows.find(r => r.K === 100).p.b, 2);
  assert.match(fmtEarnWeek([{ sym: "OKTA", sig: "AL", d: "2026-12-01", implied: 0.151, real: 0.188, n: 4, ratio: 0.8, K: 220, cost: 33.4 }]), /OKTA 01\.12 · fiyatlanan ±%15\.1 · geçmiş ort ±%18\.8 \(4\) · opsiyon UCUZ · CALL yönü/);
});

test("opsiyon fikri: IV pahalı uyarısı, gölge kontratlar ölçüme, bilançolu kontrat atılır", async () => {
  const st = {}, alt = async k => ({ K: k === "OTM" ? 110 : 100, exp: "2027-02-19", prem: 2, iv: 0.3, occ: "X" + k });
  assert.equal(await oi(st, { src: "F", hz: "swing", sym: "A", dir: "C", d: "2026-11-30", why: "test" }, { soon: true, K: 100 }), false);
  await oi(st, { src: "F", hz: "swing", sym: "A", dir: "C", d: "2026-11-30", why: "test" }, { K: 100, exp: "2026-12-30", prem: 4, iv: 0.3, ivr: 0.85, alt });
  assert.match(st.optIdeas[0].why, /opsiyon pahalı \(IV sırası %85\)/);
  assert.deepEqual(st.optKarne.map(o => o.src), ["F", "F · OTM", "F · uzun vade", "F · ITM", "F · kısa vade"]);
  assert.equal(st.optKarne.filter(o => o.shadow).length, 4); assert.equal(st.optKarne[0].ivr, 0.85);
  assert.equal(OB.HOLD.short, 5);
});


import { isLottery, ivhvBucket } from "../bot/optbook.mjs";
import { hedgeStudy } from "../bot/hedge.mjs";
import { flowOf } from "../bot/optflow.mjs";
test("piyango opsiyonu önerilmez (≤1 gün, < $0.10, > %1 uzak); hacim listesinde atlanır ama ölçüm için saklanır", () => {
  assert.equal(isLottery({ prem: 0.05, K: 95, S: 100, exp: "2026-12-01", today: "2026-12-01" }), true);
  assert.equal(isLottery({ prem: 0.05, K: 99.5, S: 100, exp: "2026-12-01", today: "2026-12-01" }), false);     // başa başa yakın
  assert.equal(isLottery({ prem: 0.5, K: 95, S: 100, exp: "2026-12-01", today: "2026-12-01" }), false);       // pahalı değil piyango
  assert.equal(isLottery({ prem: 0.05, K: 95, S: 100, exp: "2026-12-10", today: "2026-12-01" }), false);      // vade uzun
  const now = Date.parse("2026-12-01T17:00:00Z") / 1e3, exp = Date.parse("2026-12-01T00:00:00Z") / 1e3;
  const f = flowOf({ sym: "A", signal: "AL", price: 100 }, [{ exp, calls: [{ strike: 110, bid: 0.01, ask: 0.03, vol: 50000, oi: 10 }, { strike: 100, bid: 1, ask: 1.1, vol: 900, oi: 50, sym: "A100" }], puts: [] }], now);
  assert.equal(f.K, 100); assert.equal(f.tot, 50900); assert.equal(f.lotto.K, 110);
  assert.equal(ivhvBucket(0.8), "ucuz"); assert.equal(ivhvBucket(1.3), "pahalı"); assert.equal(ivhvBucket(1), "normal");
});
test("ucuz koruma testi: tek dönemde geçmesi yetmez, her dönemde geçmeli", () => {
  const spy = [], vix = [];
  for (let i = 0; i < 1500; i++) { const ts = Date.parse("2000-01-03") + i * 864e5; spy.push({ ts, close: 100 * (1 + 0.0002 * i) }); vix.push({ ts, close: i % 40 < 20 ? 12 : 22 }); }
  const h = hedgeStudy(spy, vix);
  assert.equal(h.periods.length, 3); assert.ok(h.all.n > 0);
  assert.equal(h.pass, h.periods.every(p => p.ok) && h.calm.avg > h.all.avg && h.calm.n >= 30);
});


import { holdStop } from "../bot/hold.mjs";
import { badStop } from "../bot/optbook.mjs";
import { addTrade } from "../bot/tradebook.mjs";
test("stop her zaman doğru tarafta: tutuş stop'u fiyatın altında; yanlış taraftaki stop kabul edilmez", () => {
  assert.equal(holdStop(100, 98, 90), 95.06);                                 // fiyat 50g'nin üstünde → 50g × 0.97
  assert.equal(holdStop(234.68, 244.6, 220), 213.4);                           // CRWD durumu: 50g × 0.97 = 237.3 fiyatın üstünde → 200g × 0.97
  assert.ok(holdStop(234.68, 244.6, 220) < 234.68);
  assert.equal(badStop("C", 100, 101), true); assert.equal(badStop("P", 100, 99), true); assert.equal(badStop("C", 100, 95), false); assert.equal(badStop("C", 100, null), false);
  const b = []; addOpt(b, { src: "T", hz: "long", sym: "X", dir: "C", d: "2026-12-01", S: 100, K: 100, exp: "2027-01-15", prem: 5, iv: 0.3, stop: 103 });
  assert.equal(b[0].stop, null);
  const t = []; addTrade(t, { hz: "m", sym: "X", d: "2026-12-01", entry: 100, stop: 103 }); assert.equal(t[0].stop, null);
});

import { trimState } from "../bot/state.mjs";
test("durum boyut koruması yeni kayıtları da budar; açık kayıtlara dokunmaz", () => {
  const big = "x".repeat(200);
  const st = { optKarne: [...Array.from({ length: 50 }, (_, i) => ({ res: "SÜRE", pad: big, i })), { res: null, open: 1, pad: big }],
    tradeBook: Array.from({ length: 50 }, (_, i) => ({ res: i < 40 ? "HEDEF" : null, pad: big })) };
  const n = trimState(st, 6000);
  assert.ok(n > 0); assert.ok(JSON.stringify(st).length <= 6000 || st.optKarne.every(o => !o.res));
  assert.ok(st.optKarne.some(o => o.open)); assert.equal(st.tradeBook.filter(t => !t.res).length, 10);
});

test("vade gölgesi: kısa vade ölçülür ama kendiliğinden seçilmez · dönüş opsiyon karnesine girer", async () => {
  const { VARS, VAR_AUTO } = await import("../bot/optbook.mjs"), { readFileSync } = await import("node:fs");
  assert.equal(VARS.kisa, " · kısa vade"); assert.ok(!VAR_AUTO.includes("kisa"));
  assert.equal(variantChoice({ F: { n: 30, avg: 0 }, "F · kısa vade": { n: 30, avg: 2 } }, "F"), null);       // ölçüm var, otomatik geçiş yok
  const run = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8");
  assert.ok(run.includes('k === "kisa" ? optTxt(sym, dir, r, Math.max(2, Math.round(lo / 2))'));
  assert.ok(/await oi\(st, \{ src: "Dönüş", hz: "swing", sym: x\.sym, dir: "C", contract: x\.contract/.test(run));   // Dönüş → karne (gerçek zincir fiyatı, optwatch)
});
