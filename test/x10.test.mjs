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
  assert.equal(ltAt([1, 2, 3], 2), null); assert.ok(LT_LAB.AZALT.includes("AZALT"));
});

import { runRule } from "../research/x10hold.mjs";
test("endeks etf 10X tutuş ölçümü: çöküşte kural korur, kazananda iz sürer", () => {
  const crash = [...Array.from({ length: 60 }, (_, i) => 100 + i), ...Array.from({ length: 60 }, (_, i) => 160 - i * 2.5)];
  const r = runRule(crash, 40); assert.ok(r.rule > r.bh, JSON.stringify(r)); assert.ok(r.dd > r.bdd);
  const win = Array.from({ length: 150 }, (_, i) => 10 * 1.03 ** i), w = runRule(win, 40); assert.ok(w.rule > 0.9 * w.bh && w.rule > 10, JSON.stringify(w));
});
