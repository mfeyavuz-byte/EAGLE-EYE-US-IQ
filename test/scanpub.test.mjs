import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScanRows } from "../bot/scanpub.mjs";

test("tara: kompakt satır, yalnız filtreyi geçen sinyal ve seviyeler, bayraklar, küçük grafik", () => {
  const rows = Array.from({ length: 70 }, (_, k) => ({ close: 100 + k }));
  const all = [
    { sym: "AAA", price: 170, rsi: 61, adx: 30, a200: 0.01, hi52: 0.98, mom12: 0.4, volPace: 3.1, signal: "AL", passed: true, stopLoss: 160, target1: 190 },
    { sym: "BBB", price: 170, rsi: 40, adx: 12, a200: 0.2, signal: "SAT", passed: false, stopLoss: 180, target1: 150 },
    { sym: "CCC", price: 0 },
  ];
  const out = buildScanRows(all, () => rows, { exch: s => (s === "AAA" ? "Q" : "N"), sec: () => "Tech", earn: new Set(["AAA"]), lead: { XLK: true }, etfOf: () => "XLK",
    momOf: s => s === "AAA", revOf: () => false, taOf: s => (s === "AAA" ? ["EW2C"] : []) });
  assert.deepEqual(out.map(x => x.s), ["AAA", "BBB"]);                       // fiyatı olmayan atlanır
  const a = out[0], b = out[1];
  assert.equal(a.x, "Q"); assert.equal(b.x, "N");
  assert.equal(a.sig, "AL"); assert.equal(a.tg, 190); assert.equal(a.st, 160);
  assert.equal(b.sig, null); assert.equal(b.st, null);                       // filtreyi geçmeyen motor sinyali gösterilmez
  assert.equal(a.f, "MVEYL"); assert.deepEqual(a.ta, ["EW2C"]);
  assert.equal(a.sp.length, 22); assert.ok(Math.abs(a.c - (170 / 168 - 1)) < 1e-4);
  assert.ok(JSON.stringify(out).length < 1200);                              // kompakt
});
