// 🔭 İLERİYE BAKMA KESME TESTİ (#86, risk-aware-trading-agents fikri): her sinyal fonksiyonu i. günde yalnız i'ye kadarki veriyi görmeli.
// Veri i. günde kesilip çalıştırılınca sonuç, tüm veriyle i. gündeki sonuçla birebir aynı olmalı. Ayrılırsa gelecek sızıyor demektir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rng } from "../bot/gate.mjs";
import { vkBarTags, mktGate, lodFar, volDry, volPop, distRegime } from "../bot/video.mjs";
import { ltAt, weekly } from "../bot/x10.mjs";
import { vixConds } from "../bot/vix.mjs";
import { series, sigAt } from "../bot/rebstudy.mjs";
import { macroTags } from "../bot/rejim2.mjs";

const walk = (seed, n = 420, p0 = 100, vol = 0.02) => { const r = rng(seed); let p = p0; return Array.from({ length: n }, (_, i) => {
  const o = p; p = Math.max(1, p * (1 + (r() - 0.48) * vol * 2)); const h = Math.max(o, p) * (1 + r() * vol), l = Math.min(o, p) * (1 - r() * vol);
  return { ts: Date.UTC(2020, 0, 2) + i * 864e5, open: o, high: h, low: l, close: p, volume: 1e6 * (0.5 + r() * 1.5 + (i % 37 === 0 ? 3 : 0)) }; }); };
const day = ts => new Date(ts).toISOString().slice(0, 10), cut = (a, i) => a.slice(0, i + 1), IS = [70, 130, 211, 300, 419];
const S = walk(1), SPY = walk(2, 420, 300, 0.012), VIX = walk(3, 420, 18, 0.06), QQQ = walk(4, 420, 250, 0.015), V3 = VIX.map(b => b.close * 1.05);
const MAC = { oas: VIX.map(b => ({ d: day(b.ts), v: 3 + b.close / 20 })), cot: Array.from({ length: 60 }, (_, k) => ({ d: day(Date.UTC(2020, 0, 7) + k * 7 * 864e5), v: Math.sin(k / 3) * 1e5 })), ev: new Set([day(S[130].ts), day(S[300].ts)]) };
const cutMac = d => ({ oas: MAC.oas.filter(x => x.d <= d), cot: MAC.cot.filter(x => x.d <= d), ev: MAC.ev });

test("ileriye bakma kesme testi: vkBarTags (tüm VK etiketleri + makro) kesik veriyle aynı", () => {
  for (const i of IS) { const t = { d: day(S[i].ts), dir: "C" };
    assert.deepEqual(vkBarTags(t, cut(S, i), cut(SPY, i), cut(VIX, i), cut(QQQ, i), cutMac(t.d)), vkBarTags(t, S, SPY, VIX, QQQ, MAC), `gün ${i}`); }
});
test("ileriye bakma kesme testi: tek tek kural fonksiyonları", () => {
  for (const i of IS) {
    assert.deepEqual(mktGate(cut(QQQ, i), i), mktGate(QQQ, i)); assert.equal(lodFar(cut(S, i), i), lodFar(S, i));
    assert.equal(volDry(cut(S, i), i), volDry(S, i)); assert.equal(volPop(cut(S, i), i), volPop(S, i));
    assert.deepEqual(distRegime(cut(SPY, i), i), distRegime(SPY, i));
    const vc = VIX.map(b => b.close); assert.deepEqual(vixConds(cut(vc, i), cut(V3, i), i), vixConds(vc, V3, i));
    for (const dir of ["C", "P"]) assert.equal(!!sigAt(series(cut(S, i)), i, dir), !!sigAt(series(S), i, dir));
    const d = day(S[i].ts); assert.deepEqual(macroTags(cutMac(d), d), macroTags(MAC, d));
  }
  const c = weekly(S).map(w => w.close); for (const i of [35, 50, c.length - 1]) assert.deepEqual(ltAt(c.slice(0, i + 1), i), ltAt(c, i));
});
