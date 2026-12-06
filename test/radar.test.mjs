import { test } from "node:test";
import assert from "node:assert/strict";
import { radarAt, fmtRadar } from "../bot/radar.mjs";

test("risk radarı: kredi stresi, vade yapısı, faiz şoku alarmları; eksik veri atlanır", () => {
  const n = 60, flat = v => Array(n).fill(v);
  const S = { SPY: flat(100), HYG: flat(80), IEF: flat(100), "^VIX": flat(30), "^VIX3M": flat(25), "^TNX": flat(4), "^IRX": flat(4.5) };
  S.HYG[59] = 76; S["^TNX"][59] = 4.6;
  const it = radarAt(S, 59), a = Object.fromEntries(it.map(x => [x.k, x.a]));
  assert.equal(a.CREDIT, true); assert.equal(a.TERM, true); assert.equal(a.RATES, true); assert.equal(a.CURVE, false);
  assert.ok(!it.some(x => x.k === "MOVE" || x.k === "BANKS"));             // verisi olmayan gösterge listede yok
  const t = fmtRadar(it, { base: 0.08, ind: { CREDIT: { ok: true, lift: 2.08 }, TERM: { ok: true, lift: 1.93 } } });
  assert.match(t, /^🛰️ RİSK RADARI: 3\/\d alarm → ⚠️ DİKKAT — Kredi \(geçmişte düşüş riski ×2\.08\), VIX vade yapısı/);
  assert.match(fmtRadar(it, null), /bilgi \(alarm veren göstergeler ölçümde güvenilir değil\)/);
});
