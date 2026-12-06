import { test } from "node:test";
import assert from "node:assert/strict";
import { verdictOf, verdictGroups, fmtVerdict, myStats, isBotIdea } from "../bot/verdict.mjs";
import { riskOff } from "../bot/ta.mjs";

test("karar: güven aralığına göre güçlü / kapat / izle / veri az", () => {
  assert.equal(verdictOf(Array(20).fill(0).map((_, k) => (k % 4 === 0 ? -1 : 2))).v, "✅ güçlü");
  assert.equal(verdictOf(Array(20).fill(0).map((_, k) => (k % 4 === 0 ? 1 : -1))).v, "❌ kapat");
  assert.equal(verdictOf(Array(20).fill(0).map((_, k) => (k % 2 ? 2 : -1.9))).v, "⏳ izle");
  assert.equal(verdictOf([2, 2, 2]).v, "veri az");
});

test("karar raporu: kaynaklar ayrı gruplanır, eski kayıt sayılmaz", () => {
  const now = Date.parse("2026-12-01T20:00:00Z");
  const fast = [{ src: "fast", kind: "burst", dir: "C", ts: now - 864e5, res: "HEDEF", r: 2 }, { src: "setup", setup: "RECLAIM", dir: "C", ts: now - 864e5, res: "STOP", r: -1 },
    { src: "fast", kind: "burst", dir: "C", ts: now - 200 * 864e5, res: "HEDEF", r: 2 }];
  const ta = [{ src: "ta", name: "EW2", dir: "C", d: "2026-11-25", res: "SÜRE", r: 0.4 }, { src: "wma", name: "UP", dir: "C", d: "2026-11-20", res: null }];
  const g = verdictGroups({ fast, ta }, now);
  assert.deepEqual(g.map(x => [x.lab, x.r.length]).sort(), [["Ani hareket CALL", 1], ["Formasyon EW2 CALL", 1], ["Kurulum RECLAIM CALL", 1]]);
  const t = fmtVerdict(g, [{ ret: 0.5, bot: true }, { ret: -0.3, bot: false }]);
  assert.match(t, /^🧮 HAFTALIK KARAR/); assert.match(t, /veri az \(≥ 15 gerekli\)/);
  assert.match(t, /🦾 Bot fikriyle: 1 işlem · ort \+%50/); assert.match(t, /🧠 Kendi kararınla: 1 işlem · ort −%30/);
  assert.equal(myStats([]), null);
});

test("bot fikri mi: gün içi, formasyon ya da tutuş listesinde son 2 gün aynı sembol+yön", () => {
  const now = Date.parse("2026-12-01T20:00:00Z");
  assert.ok(isBotIdea({ sym: "NVDA", type: "C" }, { fast: [{ sym: "NVDA", dir: "C", ts: now - 3600e3 }] }, now));
  assert.ok(!isBotIdea({ sym: "NVDA", type: "P" }, { fast: [{ sym: "NVDA", dir: "C", ts: now - 3600e3 }] }, now));
  assert.ok(isBotIdea({ sym: "AAPL", type: "C" }, { ta: [{ sym: "AAPL", dir: "C", d: "2026-11-30" }] }, now));
  assert.ok(isBotIdea({ sym: "MRNA", type: "C" }, { holdTxt: "📈 ORTA VADELİ TREND HİSSELERİ (x)\nMRNA ~228.64 · stop 207" }, now));
  assert.ok(!isBotIdea({ sym: "MRN", type: "C" }, { holdTxt: "📈 ORTA VADELİ TREND HİSSELERİ (x)\nMRNA ~228.64 · stop 207" }, now));
});

test("piyasa rejimi: SPY 50 günlük ortalamanın altı ya da VIX > 25 → risk kapalı", () => {
  const up = Array.from({ length: 60 }, (_, k) => 100 + k), down = Array.from({ length: 60 }, (_, k) => 160 - k);
  assert.equal(riskOff(up, 15), false); assert.equal(riskOff(up, 30), true); assert.equal(riskOff(down, 15), true); assert.equal(riskOff([1, 2], 40), false);
});
