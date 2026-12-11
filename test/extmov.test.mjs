import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { favLine } from "../bot/morning.mjs";

const H = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
test("açılış öncesi hareketliler: seans dışı en çok yükselen/düşen, Tara sıralaması, tema değişimi", () => {
  const src = H.slice(H.indexOf("function extMovers"), H.indexOf("function extPaint"));
  const extMovers = new Function("extOf", "isIdx", "XMOV", src + "; return extMovers;")((E, s) => E.s[s], r => r.sec === "Endeks", { N: 2, MIN_P: 5 });
  const E = { s: { A: { p: 10, c: 0.05 }, B: { p: 10, c: 0.02 }, C: { p: 3, c: 0.3 }, D: { p: 20, c: -0.04 }, E: { p: 20, c: -0.01 }, SPY: { p: 600, c: 0.5 } } };
  const m = extMovers(E, ["A", "B", "C", "D", "E"].map(s => ({ s })).concat({ s: "SPY", sec: "Endeks" }));
  assert.deepEqual(m.up.map(x => x.sym), ["A", "B"]);          // $5 altı (C) ve endeks (SPY) yok
  assert.deepEqual(m.dn.map(x => x.sym), ["D", "E"]);
  assert.match(H, /<div id="pmMov"><\/div>/); assert.match(H, /<option value="pre">Seans dışı %<\/option>/); assert.match(H, /class="thx sub" data-etf=/);
  assert.match(H, /dseg\("mkt", parts\); extPaint\(\);/);
});
test("sabah özeti ⭐ listende satırı: en büyük mutlak değişim önce, veri yoksa yok", () => {
  const pq = { NVDA: { price: 101, prev: 100 }, TSLA: { price: 95, prev: 100 }, X: { price: 0, prev: 1 } };
  assert.equal(favLine(pq, ["NVDA", "TSLA", "X"]), "⭐ Listende: TSLA 95.00 (−%5.0) · NVDA 101.00 (+%1.0)");
  assert.equal(favLine(pq, ["X"]), null); assert.equal(favLine({}, []), null);
});

import { emMove, emRecord, emStats, fmtEm, fmtEarnWeek } from "../bot/optwatch.mjs";
test("beklenen hareket karnesi: saat yönü, kayıt, istatistik, takvimde ±%", () => {
  const D = (d, c) => ({ ts: Date.parse(d + "T20:00:00Z"), close: c });
  const daily = [D("2026-12-08", 100), D("2026-12-09", 110), D("2026-12-10", 99)];
  const bmo = Date.parse("2026-12-09T12:00:00Z") / 1e3, amc = Date.parse("2026-12-09T21:05:00Z") / 1e3;
  assert.ok(Math.abs(emMove(daily, "2026-12-09", bmo) - 0.1) < 1e-9);           // açılış öncesi → D / D−1
  assert.ok(Math.abs(emMove(daily, "2026-12-09", amc) - 0.1) < 1e-9);           // kapanış sonrası → D+1 / D = 99/110
  assert.equal(emMove(daily.slice(0, 2), "2026-12-09", amc), null);             // D+1 yok → bekle
  assert.equal(emMove(daily, "2026-12-08", bmo), null);
  const b = emRecord([], [{ sym: "A", d: "2026-12-12", implied: 0.05 }, { sym: "B", d: "2026-12-01", implied: 0.05 }], "2026-12-11");
  assert.equal(b.length, 1); b[0].rm = 0.08; emRecord(b, [{ sym: "A", d: "2026-12-12", implied: 0.09 }], "2026-12-11"); assert.equal(b[0].im, 0.05);   // sonuçlanan değişmez
  b.push({ sym: "C", d: "2026-12-03", im: 0.1, rm: 0.05 });
  assert.deepEqual(emStats(b), { n: 2, ratio: 1.05, over: 0.5 });
  assert.match(fmtEm(emStats(b)), /2 bilanço · gerçekleşen\/fiyatlanan ort\. 1\.05 · fiyatlananı aşan %50/);
  assert.match(fmtEarnWeek([{ sym: "A", sig: "AL", d: "2026-12-12", implied: 0.05, K: 10, cost: 1 }], null), /ilk bilançolar sonuçlanınca/);
  assert.match(H, /emTxt\(EW\.em\)/); assert.match(H, /±% opsiyonların fiyatladığı hareket/);
});

import { vr, volSlots, nightAdd, encodeNight, INGT } from "../bot/intraday.mjs";
test("1G hacim çubukları ve gece seansı: hacim sıkıştırma, gece dilimleri, site çizimi", () => {
  assert.equal(vr(4900), 49); assert.equal(vr(123456), 1200); assert.equal(vr(2.5e6), 25000); assert.equal(vr(0), 0);
  assert.deepEqual(volSlots([{ ts: 1000 + 300e3, volume: 5000 }], 1000, 3), [0, 50, 0]);
  const tn = Date.parse("2026-12-11T01:00:00Z"), C = { tn, dn: "2026-12-11", s: {} };   // 20:00 NY
  nightAdd(C, { AAPL: { p: 200, t: tn + 60e3 }, MSFT: { p: 0, t: tn } });
  nightAdd(C, { AAPL: { p: 201.5, t: tn + 3 * 300e3 + 5e3 }, X: { p: 5, t: tn - 1 } });
  const f = encodeNight(C, tn + 3 * 300e3 + 10e3), hit = Object.values(f).find(x => x.s.AAPL);
  assert.equal(Object.keys(f).length, 32); assert.deepEqual(hit.s.AAPL, [200, 200, 200, 201.5]); assert.equal(hit.tn, tn); assert.equal(hit.dn, "2026-12-11");
  assert.ok(!Object.values(f).some(x => x.s.MSFT || x.s.X)); assert.equal(INGT.N, 108);
  assert.match(H, /class="vb"/); assert.match(H, /const ngSer = /); assert.match(H, /ig\?\.dn > it\.d/); assert.match(H, /ig\?\.dn === today \? N\.filter/);
});

import { earnDay, earnTimeKnown, yahooTiming } from "../bot/earnings.mjs";
test("bilanço tarihi NY standardı: UTC gece yarısı, yaz/kış saati, yalnız tarih, erken kapanış", () => {
  const S = iso => Date.parse(iso) / 1e3;
  assert.equal(earnDay(S("2026-12-10T01:30:00Z")), "2026-12-09");        // 20:30 EST (kış) → NY'de önceki akşam
  assert.equal(earnDay(S("2026-07-15T00:30:00Z")), "2026-07-14");        // 20:30 EDT (yaz)
  assert.equal(earnDay(S("2026-07-14T11:00:00Z")), "2026-07-14");        // 07:00 EDT açılış öncesi
  assert.equal(earnDay(S("2026-12-09T00:00:00Z")), "2026-12-09"); assert.equal(earnTimeKnown(S("2026-12-09T00:00:00Z")), false);   // yalnız tarih
  assert.deepEqual(yahooTiming(S("2026-12-10T01:30:00Z")), { date: "2026-12-09", when: "amc" });
  assert.equal(yahooTiming(S("2026-12-09T00:00:00Z")).when, null);
  const D = (d, c) => ({ ts: Date.parse(d + "T21:00:00Z"), close: c }), daily = [D("2026-11-25", 100), D("2026-11-27", 104), D("2026-11-30", 101)];
  assert.ok(Math.abs(emMove(daily, "2026-11-27", S("2026-11-27T18:30:00Z")) - 0.04) < 1e-9);   // erken kapanış (13:00) sonrası 13:30 → saat belirsiz → iki günün büyüğü
  assert.ok(Math.abs(emMove(daily, "2026-12-09", S("2026-12-09T00:00:00Z")) ?? 0) === 0);       // veri yok → null
});

import { quoteAge } from "../bot/idx15.mjs";
test("ani hareket başlığı ve kotasyon saati: CALL fikri · kanıtsız, son işlem NY saati, eski kotasyon uyarısı", () => {
  const F = readFileSync(new URL("../bot/fast.mjs", import.meta.url), "utf8");
  assert.match(F, /"CALL" : "PUT"\} fikri — \$\{c\.contract\}/); assert.match(F, /ℹ️ kanıtsız/); assert.match(F, /✅ hacimli/);
  const lt = Date.parse("2026-12-11T15:42:00Z") / 1e3;
  assert.equal(quoteAge(lt, lt * 1e3 + 60e3), "   ⏱ Zincir ~15 dk gecikmeli (son işlem 10:42 NY) · limit emir, göndermeden canlı fiyata bak");
  assert.match(quoteAge(lt, lt * 1e3 + 2 * 3600e3), /1 saatten eski/); assert.doesNotMatch(quoteAge(null), /son işlem/);
});

import { nightWin } from "../bot/intraday.mjs";
test("gece/hacim sınırları: 20:00/04:00, yaz/kış geçiş gecesi, boş gece, eksik dilim, aralık dışı", () => {
  const Z = s => Date.parse(s);
  // kış (EST, UTC−5): 20:00 NY = 01:00Z ertesi gün
  assert.deepEqual(nightWin(Z("2026-12-11T01:00:00Z")), { tn: Z("2026-12-11T01:00:00Z"), dn: "2026-12-11" });   // tam 20:00 (10 Aralık akşamı)
  assert.deepEqual(nightWin(Z("2026-12-11T08:59:00Z")), { tn: Z("2026-12-11T01:00:00Z"), dn: "2026-12-11" });   // 03:59 → aynı gece
  assert.deepEqual(nightWin(Z("2026-12-11T05:10:00Z")).dn, "2026-12-11");                                      // gece yarısından sonra
  assert.deepEqual(nightWin(Z("2026-07-15T00:00:00Z")), { tn: Z("2026-07-15T00:00:00Z"), dn: "2026-07-15" });   // yaz (EDT): 20:00 = 00:00Z
  // kışa geçiş gecesi (1 Kasım 2026): 20:00 EDT → 04:00 EST = 9 saat = 108 dilim, son dilim kaybolmaz
  const w = nightWin(Z("2026-11-01T08:55:00Z")); assert.equal(w.tn, Z("2026-11-01T00:00:00Z")); assert.equal(w.dn, "2026-11-01");
  const C = { ...w, s: {} }; nightAdd(C, { A: { p: 10, t: w.tn + 60e3 }, B: { p: 5, t: w.tn + 107 * 300e3 + 1e3 } }); nightAdd(C, { A: { p: 11, t: w.tn + 107 * 300e3 } });
  assert.equal(C.s.A.length, 108); assert.equal(C.s.B[107], 5);                                                   // 9. saatin son dilimi (eskiden 96 dilimde kayboluyordu)
  const f = encodeNight(C, w.tn + 9 * 3600e3), a = Object.values(f).find(x => x.s.A).s.A;
  assert.equal(a.length, 108); assert.equal(a[50], 10); assert.equal(a.at(-1), 11);                       // eksik dilimler önceki fiyatla dolar
  nightAdd(C, { X: { p: 9, t: w.tn - 1 }, Y: { p: 9, t: w.tn + 108 * 300e3 } }); assert.ok(!C.s.X && !C.s.Y);   // aralık dışı yazılmaz
  const E = encodeNight({ ...w, s: {} }, w.tn + 3600e3); assert.equal(Object.keys(E).length, 32); assert.ok(Object.values(E).every(x => !Object.keys(x.s).length));   // boş gece: 32 boş dosya
  assert.deepEqual(volSlots([], 0, 3), [0, 0, 0]); assert.deepEqual(volSlots([{ ts: 900e3, volume: 1e5 }], 0, 3), [0, 0, 0]);   // aralık dışı hacim atılır
});

test("grafik işaretçi nokta: elips değil, ölçeklenmeyen yuvarlak uç", () => {
  const H = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(H, /<circle id="cd2?"/); assert.match(H, /<line id="cd" [^>]*stroke-linecap="round" vector-effect="non-scaling-stroke"/); assert.match(H, /<line id="cd2" [^>]*stroke-linecap="round"/);
  assert.doesNotMatch(H, /setAttribute\("cx"/);
});
