import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom, inTrain } from "../research/period.mjs";
import { macdUp, maStack, rsiDiv, haTrail, VK_RULES, VK_NEG } from "../bot/video.mjs";

const mk = cs => cs.map((c, i) => ({ ts: Date.parse("2020-01-01") + i * 864e5, open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1e6 }));
test("2017 eğitim dönemi: tüm araştırma betikleri period.mjs'e bağlı", () => {
  assert.equal(TRAIN_FROM, "2017-01-01"); assert.equal(SPLIT_FROM, "2022-01-01"); assert.ok(warmFrom(450) < "2015-10-15"); assert.ok(inTrain("2017-01-03") && !inTrain("2016-12-30"));
  for (const f of ["vkbf", "ta", "brk", "hold", "rebound", "vix", "radar", "ixsig", "emtia", "themes", "etf", "premarket", "feargreed", "ped"]) assert.match(readFileSync(`research/${f}.mjs`, "utf8"), /period\.mjs/, f);
});
test("2017 spec etiketleri: MACD kesişim, EMA200 altı/dizilim, RSI uyumsuzluk, başabaş + HA iz", () => {
  for (const k of ["macd", "alt200", "emadiz", "rsidiv"]) assert.ok(VK_RULES[k], k); assert.ok(VK_NEG.has("alt200") && !VK_NEG.has("macd"));
  const up = mk(Array.from({ length: 260 }, (_, i) => 100 + i * 0.5)), dn = mk(Array.from({ length: 260 }, (_, i) => 300 - i * 0.5));
  assert.deepEqual(maStack(up, 259), { below: false, stack: true, full: true }); assert.equal(maStack(dn, 259).below, true); assert.equal(maStack(up, 100), null);
  const v = mk([...Array.from({ length: 80 }, (_, i) => 200 - i), ...Array.from({ length: 6 }, (_, i) => 121 + i * 3)]);   // düşüşten dönüş → MACD yukarı kesişim
  assert.equal([80, 81, 82, 83, 84, 85].some(i => macdUp(v, i)), true); assert.equal(macdUp(dn, 259), false);
  // uyumsuzluk: sert düşüşle dip (RSI çok düşük) → toparlanma → yavaş daha düşük dip (RSI daha yüksek)
  const cs = [...Array.from({ length: 30 }, () => 100), ...Array.from({ length: 10 }, (_, i) => 100 - i * 3), ...Array.from({ length: 15 }, (_, i) => 73 + i * 1.2), ...Array.from({ length: 25 }, (_, i) => 91 - i * 0.8)];
  const dv = mk(cs); dv.push({ ...dv.at(-1), ts: dv.at(-1).ts + 864e5, close: 72.5, low: 71.5, high: 73 });
  assert.equal(rsiDiv(dv, dv.length - 1), true); assert.equal(rsiDiv(dn, 259), false);
  // başabaş: +1R görüp girişe dönen işlem 0 civarı kapanır (eski stop −%5 yerine)
  const rows = mk([100, 100, 100, 100, 106, 104, 102, 99.5, 95, 94]), t = { dir: "C", d: "2020-01-04", entry: 100, stop: 95, end: "2020-01-10" };
  const r5 = haTrail(t, rows); assert.ok(r5 > -0.01 && r5 < 0.07, String(r5));
  assert.equal(haTrail({ ...t, stop: 101 }, rows), null);
});

import { ind, to5, exits, signalsOf } from "../research/dtspec.mjs";
test("2017 spec gün içi: 5 dk kova, HA/MACD, giriş ve iki çıkış (R)", () => {
  const m1 = []; let px = 100;
  for (let k = 0; k < 390; k++) { const dlt = k < 150 ? -0.03 : k < 200 ? 0.0 : (k % 16 < 11 ? 0.06 : -0.07); const o = px; px += dlt; m1.push({ ts: k * 60e3, day: "2024-01-02", mn: k, open: o, high: Math.max(o, px) + 0.02, low: Math.min(o, px) - 0.02, close: px, volume: 1 }); }
  const { b5, k5 } = to5(m1); assert.equal(b5.length, 78); assert.equal(k5[4], 0); assert.equal(k5[5], 0); assert.equal(k5[9], 1);
  const I1 = ind(m1), I5 = ind(b5), sg = signalsOf(m1, I1, I5, k5);
  assert.ok(sg.some(s => s.dir === 1 && s.j > 200), "yükselişte AL sinyali");
  const s = sg.find(x => x.dir === 1 && x.j > 200), e = exits(m1, s.j, 1, s.stop, I1);
  assert.ok(e.fx === 3 || e.fx > 0); assert.ok(e.dy > 0); assert.equal(exits(m1, s.j, 1, m1[s.j].open + 1, I1), null);
});

import { friNear, optRet, exitDay } from "../research/optreal.mjs";
test("kanıt karnesi gerçek opsiyon ölçümü: vade seçimi, maliyetli getiri, dayanak çıkışı", () => {
  assert.deepEqual(friNear("2025-03-03", 10, 30, 18).slice(0, 2), ["2025-03-21", "2025-03-14"]);
  assert.ok(Math.abs(optRet(1, 1) + 0.0296) < 0.001); assert.equal(optRet(0, 1), null);
  const r = [100, 100, 99, 103, 98].map((c, i) => ({ ts: i, open: c, high: c + 0.5, low: c - 0.5, close: c }));
  assert.equal(exitDay(r, 1, "C", 95, 103.2, 10), 3); assert.equal(exitDay(r, 1, "P", 102.8, null, 10), 3); assert.equal(exitDay(r, 1, "C", 98.6, null, 2), 2);
});

import { parsePit, memberAt, qAt } from "../research/rebuild.mjs";
test("kanıt karnesi o gün S&P üyeliği: liste, nokta-zaman üyelik, eşik", () => {
  const M = parsePit("ticker,start_date,end_date\nAAA,2000-01-01,\nBRK.B,2010-02-16,\nOLD,2005-01-01,2016-05-01\nGONE,2012-01-01,2019-06-30\n", "2017-01-01");
  assert.ok(!M.has("OLD") && M.has("BRK-B"));
  assert.equal(memberAt(M, "GONE", "2018-01-02"), true); assert.equal(memberAt(M, "GONE", "2020-01-02"), false); assert.equal(memberAt(M, "AAA", "2026-01-02"), true);
  assert.equal(qAt([1, 2, 3, 4, 5], 0.8), 5); assert.equal(qAt([], 0.8), Infinity);
});

import { biasWarn } from "../research/pit.mjs";
test("kanıt karnesi iki evren uyarısı", () => {
  assert.match(biasWarn(0.0029, 0.0008), /evren yanlılığı/); assert.equal(biasWarn(0.003, 0.002), null); assert.match(biasWarn(0.03, -0.01), /yanlılı/); assert.equal(biasWarn(null, 0.1), null);
});

import { monthLeaders } from "../research/etfopt.mjs";
test("endeks etf: aylık sektör lideri seçimi (ayın ilk günü, 126 gün getirisi)", () => {
  const mk = (g) => { const rows = Array.from({ length: 400 }, (_, i) => ({ ts: Date.UTC(2023, 8, 1) + i * 864e5, close: 100 * (1 + g) ** i })); return { rows, at: new Map(rows.map((b, i) => [new Date(b.ts).toISOString().slice(0, 10), i])) }; };
  const D = { A: mk(0.003), B: mk(0.001), C: mk(-0.001), E: mk(0.002) }, out = monthLeaders(D, ["A", "B", "C", "E"], 2);
  assert.ok(out.length > 0 && out.every(([s]) => s === "A" || s === "E"));
});
