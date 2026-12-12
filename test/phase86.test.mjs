import { test } from "node:test";
import assert from "node:assert/strict";
import { peadAt, parabAt, nfailAt, evxOk, fmtEvx, EVX } from "../bot/evx.mjs";
import { classify, otopsi, fmtOto } from "../bot/otopsi.mjs";
import { fitLogit, metaScore, metaSplit, cbShadow } from "../bot/metalabel.mjs";
import { parseFredCsv, parseFomc, nfpDates, macroTags, fmtKalshi } from "../bot/rejim2.mjs";
import { secPass, secFeat, SEC } from "../bot/vixbw.mjs";
import { evDecide } from "../research/evx.mjs";
import { EO } from "../research/etfopt.mjs";

const bar = (i, c, o = c, h = Math.max(o, c) * 1.002, l = Math.min(o, c) * 0.998, v = 1e6) => ({ ts: Date.UTC(2020, 0, 1) + i * 864e5, open: o, high: h, low: l, close: c, volume: v });
test("#86 olay sinyalleri: PEAD, parabolik, haber tepkisi (uç değerler)", () => {
  const r = Array.from({ length: 230 }, (_, i) => bar(i, 100 + i * 0.1)); const p = r[229].close;
  r.push(bar(230, p * 1.06, p * 1.05, p * 1.065, p * 1.045, 4e6)); assert.equal(peadAt(r, 230), true);
  r[230] = bar(230, p * 1.06, p * 1.035, p * 1.065, p * 1.03, 4e6); assert.equal(peadAt(r, 230), false);        // boşluk %3.5 < %4
  r[230] = bar(230, p * 1.06, p * 1.05, p * 1.065, p * 1.045, 2.5e6); assert.equal(peadAt(r, 230), false);      // hacim 2.5× < 3×
  const q = Array.from({ length: 40 }, (_, i) => bar(i, 50)); for (let i = 40; i < 52; i++) q.push(bar(i, 50 * 1.045 ** (i - 39)));
  const z = q.at(-1).close; q.push(bar(52, z * 1.01, z * 1.03)); assert.equal(parabAt(q, 52), true); q[52] = bar(52, z * 1.03, z * 1.01); assert.equal(parabAt(q, 52), false);   // yeşil gün → yok
  assert.equal(nfailAt(-0.02, 1), "P"); assert.equal(nfailAt(-0.0199, 1), null); assert.equal(nfailAt(0.02, -1), "C"); assert.equal(nfailAt(0.05, 1), null);
  assert.equal(evxOk({ v: EVX.V, pead: { ok: true } }, "pead"), true); assert.equal(evxOk({ v: 0, pead: { ok: true } }, "pead"), false);
  assert.match(fmtEvx("parab", [{ sym: "XYZ", dir: "P", S: 10, stop: 11 }], {}), /PUT AL/); assert.doesNotMatch(fmtEvx("pead", [{ sym: "A", dir: "C", S: 1, stop: 0.9 }], {}), /yaz|satış yap/i);
  const sp = { pead: { ok: true, p: 0.001 }, parab: { ok: true, p: 0.04 }, nfail: { ok: false, p: 0.5 } }, op = { pead: { n: 30, y: 0.1, c: -0.05 }, parab: { n: 8, y: 0.3, c: 0 }, nfail: null };
  const d = evDecide(sp, op); assert.equal(d.pead.ok, true); assert.equal(d.parab.ok, false); assert.equal(d.nfail.ok, false);
});
test("#86 kayıp otopsisi sınıfları", async () => {
  const rows = [bar(0, 100), bar(1, 99), bar(2, 95, 94), bar(3, 101), bar(4, 102)], spy = [bar(0, 400), bar(1, 400), bar(2, 401), bar(3, 401), bar(4, 401)], d = i => new Date(rows[i].ts).toISOString().slice(0, 10);
  assert.equal(classify({ dir: "C", S: 100, stop: 96, res: "STOP", d: d(0), end: d(2), Sx: 95 }, rows, spy), "bosluk");
  assert.equal(classify({ dir: "C", S: 100, stop: 94, res: "STOP", d: d(0), end: d(2), Sx: 95 }, rows, spy), "dar");
  assert.equal(classify({ dir: "C", S: 100, stop: 90, res: "SÜRE", d: d(0), end: d(1), Sx: 98.5 }, rows, spy), "yon");
  assert.equal(classify({ dir: "C", S: 100, stop: 90, res: "SÜRE", d: d(0), end: d(1), Sx: 100.5 }, rows, spy), "zaman");
  const spyDn = spy.map((b, i) => bar(i, 400 - i * 5)); assert.equal(classify({ dir: "C", S: 100, stop: 90, res: "SÜRE", d: d(0), end: d(3), Sx: 99 }, rows, spyDn), "piyasa");
  const O = await otopsi([{ sym: "A", dir: "C", S: 100, stop: 90, res: "SÜRE", d: d(0), end: d(1), Sx: 98.5, rret: -0.4 }, { sym: "A", res: "HEDEF", end: d(1), rret: 0.5 }], async () => rows, spy);
  assert.equal(O.n, 1); assert.equal(O.cls[0].k, "yon"); assert.match(fmtOto(O), /yanlış yön %100/); assert.equal(fmtOto({ n: 0 }), null);
});
test("#86 meta-etiket öğrenir, devre kesici gölgesi düşüşü azaltır", () => {
  const X = [], y = []; for (let i = 0; i < 400; i++) { const a = i % 2, b = (i >> 1) % 2; X.push([a, b, 0.5]); y.push(a ? 1 : 0); }
  const f = fitLogit(X, y); assert.ok(f.w[0] > 1 && Math.abs(f.w[1]) < 0.5, JSON.stringify(f));
  const M = { keys: ["k1", "k2"], ...f }; assert.ok(metaScore(M, { vt: ["k1"], conf: 50 }) > metaScore(M, { vt: [], conf: 50 }));
  assert.equal(metaSplit([{ d: "2020-01-01", vt: [], ret: 0.1 }], ["k1"], "2022-01-01").ok, false);
  const T = []; for (let i = 0; i < 60; i++) T.push({ d: `2021-${String(1 + (i >> 4)).padStart(2, "0")}-${String(1 + (i % 16)).padStart(2, "0")}`, end: `2021-${String(1 + (i >> 4)).padStart(2, "0")}-${String(2 + (i % 16)).padStart(2, "0")}`, ret: i >= 10 && i < 30 ? -0.08 : 0.03 });
  const C = cbShadow(T); assert.ok(C.cb.dd > C.base.dd, JSON.stringify(C)); assert.ok(C.cb.skip >= 0); assert.equal(C.n, 60);
});
test("#86 makro veri ayrıştırma + Kalshi satırı + sektör süzgeci", () => {
  assert.deepEqual(parseFredCsv("observation_date,X\n2026-01-02,3.4\n2026-01-03,\n2026-01-05,3.5\n"), [{ d: "2026-01-02", v: 3.4 }, { d: "2026-01-05", v: 3.5 }]);
  const h = `<h4><a id="1">2024 FOMC Meetings</a></h4><div class="fomc-meeting__month x"><strong>Apr/May</strong></div><div class="fomc-meeting__date y">30-1</div><div class="fomc-meeting__month"><strong>August</strong></div><div class="fomc-meeting__date">22 (notation vote)</div><h5 class="p">Jul/Aug 31-1 Meeting - 2018</h5><h5>March 15 (unscheduled) Meeting - 2020</h5>`;
  assert.deepEqual(parseFomc(h), ["2018-08-01", "2020-03-15", "2024-05-01"]);
  assert.deepEqual(nfpDates("2026-01-01", "2026-03-31"), ["2026-01-02", "2026-02-06", "2026-03-06"]);
  const oas = Array.from({ length: 30 }, (_, k) => ({ d: `2026-01-${String(k + 1).padStart(2, "0")}`, v: 3 + (k >= 25 ? 0.8 : 0) }));
  assert.ok(macroTags({ oas }, "2026-01-31").includes("hyw")); assert.ok(!macroTags({ oas }, "2026-01-26").includes("hyw"));
  assert.deepEqual(macroTags({ ev: new Set(["2026-01-28"]) }, "2026-01-28"), ["veri"]);
  const t = fmtKalshi({ events: [{ markets: [{ yes_sub_title: "Hold", last_price: 82, close_time: "2027-01-27T19:00:00Z" }, { yes_sub_title: "Cut 25bps", last_price: 17, close_time: "2027-01-27T19:00:00Z" }, { yes_sub_title: "Hike", last_price: 1, close_time: "2027-01-27T19:00:00Z" }] }] }, { markets: [{ title: "Recession 2027", last_price: 27, close_time: "2028-01-01" }] });
  assert.match(t, /Hold %82 · Cut 25bps %17 · resesyon %27/); assert.doesNotMatch(t, /Hike/); assert.equal(fmtKalshi(null, null), null);
  assert.deepEqual(SEC.SYMS, EO.SEC);
  const sec = { ok: true, keys: ["52h tepeye yakın", "50g ort. üstünde uzaklık"], th: { "52h tepeye yakın": { m: -0.025, up: false, bin: false }, "50g ort. üstünde uzaklık": { m: 0.025, up: false, bin: false } } };
  assert.equal(secPass({ "52h tepeye yakın": -0.05, "50g ort. üstünde uzaklık": 0.01 }, sec), true); assert.equal(secPass({ "52h tepeye yakın": -0.01, "50g ort. üstünde uzaklık": 0.01 }, sec), false);
  assert.equal(secPass({ "52h tepeye yakın": null, "50g ort. üstünde uzaklık": 0.01 }, sec), false); assert.equal(secPass({}, { ok: false }), false);
  const r = Array.from({ length: 300 }, (_, i) => bar(i, 50 + i * 0.1)); assert.ok(secFeat(r, 299, r, 299)["126 gün getiri yüksek"] > 0);
});
