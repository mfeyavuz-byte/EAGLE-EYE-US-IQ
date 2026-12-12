import { test } from "node:test";
import assert from "node:assert/strict";
import { weekly, ltAt, ltState, LT_LAB } from "../bot/x10.mjs";

const D0 = Date.UTC(2024, 0, 1), rowsOf = f => Array.from({ length: 400 }, (_, k) => ({ ts: D0 + k * 864e5, close: f(k) }));
test("endeks etf 10X uzun vade: haftalık kapanış, TUT/EKLE/AZALT/DİKKAT", () => {
  const W = weekly(rowsOf(k => 100 + k)); assert.ok(W.length >= 57 && W.length <= 59); assert.equal(W[1].close, 100 + 13);   // 2024-01-01 Pazartesi → haftanın son günü Pazar (k=13)
  assert.equal(ltState(rowsOf(k => 100 + k)).k, "EKLE");                                         // sürekli yeni tepe
  assert.equal(ltState(rowsOf(k => (k < 330 ? 100 + k : 430 - (k - 330) * 0.5))).k, "TUT");      // tepeden −%8, ortalama üstü
  assert.equal(ltState(rowsOf(k => 500 - k)).k, "AZALT");
  const c = Array.from({ length: 40 }, (_, i) => (i < 35 ? 100 + i : 120)); assert.equal(ltAt(c, 39).k, "DIKKAT");   // ortalama yükselen ama fiyat altında
  assert.equal(ltAt([1, 2, 3], 2), null); assert.ok(LT_LAB.AZALT.includes("YARIYA İN"));
});

import { runRule, POL } from "../research/x10hold.mjs";
test("endeks etf 10X tutuş ölçümü: çöküşte kural korur, kazananda iz sürer", () => {
  const crash = [...Array.from({ length: 60 }, (_, i) => 100 + i), ...Array.from({ length: 60 }, (_, i) => 160 - i * 2.5)];
  const r = runRule(crash, 40); assert.ok(r.rule > r.bh, JSON.stringify(r)); assert.ok(r.dd > r.bdd);
  const win = Array.from({ length: 150 }, (_, i) => 10 * 1.03 ** i), w = runRule(win, 40); assert.ok(w.rule > 0.9 * w.bh && w.rule > 10, JSON.stringify(w));
});
test("10X gevşek varyantlar (#82): her biri çöküşte al-tutu geçer, 2× yarı satış bir kez", () => {
  const crash = [...Array.from({ length: 60 }, (_, i) => 100 + i), ...Array.from({ length: 60 }, (_, i) => 160 - i * 2.5)];
  for (const k of Object.keys(POL)) if (k !== "x2") { const r = runRule(crash, 40, k); assert.ok(r.rule > r.bh, k + JSON.stringify(r)); }
  const win = Array.from({ length: 150 }, (_, i) => 10 * 1.03 ** i), x = runRule(win, 40, "x2");
  assert.equal(x.sw, 2); assert.ok(x.rule > 0.5 * x.bh && x.rule < 0.6 * x.bh, JSON.stringify(x));
  const t = runRule(win, 40, "tr50"); assert.equal(t.sw, 1); assert.ok(Math.abs(t.rule / t.bh - 0.995) < 1e-9);
  const y = runRule(crash, 40, "y30"); assert.equal(y.sw, 2);
});
