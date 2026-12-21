import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { gecikmeOlc, gecOzet, dkFiyat, yeniGetiri, fmtGec } from "../bot/gecikme.mjs"; import { kaynakCarpan, hacimKiyas, kararlar, kararStep } from "../bot/karartakvim.mjs"; import { freeOf } from "../bot/paper.mjs";
const T = Date.parse("2026-12-21T16:00:00Z"), hc = (i, o = {}) => ({ src: "Hacim", occ: "O" + i, d: "2026-12-21", prem: 1, res: "SÜRE", rret: 1, ...o });
test("gelişim #108: brüt tavan doluyken Hacim yine nakdiyle alır, nakit eksiye düşmez", () => {
  const a = { equity: 87021, cash: 8857, non_marginable_buying_power: 8857, long_market_value: 78157 }; assert.equal(Math.round(freeOf(a, 0.9)), 162); assert.equal(freeOf(a, 1), 8857); assert.equal(freeOf({ ...a, cash: -5, non_marginable_buying_power: -5 }, 1), 0);
  assert.match(readFileSync(new URL("../bot/optpaper.mjs", import.meta.url), "utf8"), /pay != null \? \{ gross: 1 \} : \{\}/);
});
test("gelişim #108: gecikmeli gerçek fiyat, ağ hatası deneme sayılmaz, ölçüm bir kez", async () => {
  assert.equal(dkFiyat([{ t: T, o: 1 }, { t: T + 4 * 60e3, o: 1.5 }], T, 1), 1.5); assert.equal(dkFiyat([{ t: T + 9 * 60e3, o: 2 }], T, 1), null); assert.equal(yeniGetiri(1, 1, 2), 0);
  const b = [hc(1, { ts: T }), hc(2, { d: "2026-12-20" }), { src: "Dönüş", occ: "Z", d: "2026-12-20", prem: 1, ts: T }], c = []; await gecikmeOlc(b, { bars: async () => null, now: T + 36e5, today: "2026-12-22" }); assert.equal(b[0].gkT, undefined); assert.equal(b[1].gdT, undefined);
  const bars = async (s, a, z, tf) => (c.push([tf, s]), tf === "1Day" ? { O1: [{ d: "2026-12-21", c: 2, h: 2, l: 1.5 }], O2: [{ d: "2026-12-20", c: 1, h: 1.2, l: 0.9 }] } : { O1: [{ t: T + 60e3, o: 1.25 }, { t: T + 3 * 60e3, o: 1.6 }] });
  await gecikmeOlc(b, { bars, now: T + 36e5, today: "2026-12-22" }); assert.deepEqual(b[0].gk, { 1: 1.25, 3: 1.6, 5: null }); assert.ok(!c.flat(2).includes("Z")); const n = c.length; await gecikmeOlc(b, { bars, now: T + 36e5, today: "2026-12-22" }); assert.equal(c.length, n);
  const g = gecOzet(b); assert.equal(g.k[3].gercek, 0.25); assert.equal(g.gun.gercek, 0.5); assert.equal(g.disi.p, 0.5); assert.match(fmtGec(g), /3 dk sonra \+%25/); assert.equal(gecOzet([]), null);
});
test("gelişim #108: zararlı kaynağın alım boyu küçülür, az işlemde değişmez", () => {
  const cum = x => { let s = 0; return { n: x.length, cum: x.map(v => (s += v)) }; }; assert.equal(kaynakCarpan(cum(Array(9).fill(-5))), 1); assert.equal(kaynakCarpan(cum([-9, -8, -10, -7, -9, -8, -10, -9, -8, -9])), 0.25);
  assert.equal(kaynakCarpan(cum([50, -60, 40, -45, 30, -50, 45, -40, 35, -30])), 0.5); assert.equal(kaynakCarpan(cum(Array(12).fill(4))), 1); assert.equal(kaynakCarpan(null), 1);
});
test("gelişim #108: Hacim kıyası gün kümeli, karar mesajı eşikte bir kez", async () => {
  const bk = Array.from({ length: 120 }, (_, i) => hc(i, { src: i % 2 ? "Hacim ⚡" : "Hacim", d: `2026-1${i % 4 < 2 ? 0 : 1}-${10 + (i >> 2) % 18}`, rret: i % 2 ? 0.1 : 0.9 })), k = hacimKiyas(bk); assert.deepEqual(k.n, [60, 60]); assert.ok(k.ar[0] > 0.7); assert.equal(hacimKiyas([hc(1)]), null);
  const st = { optKarne: bk }, m = [], s = async x => (m.push(x), true); await kararStep(st, "2026-12-22", s); await kararStep(st, "2026-12-23", s); assert.equal(m.filter(x => /Hacim ⚡'ye mi/.test(x)).length, 1); assert.ok(m.every(x => /Karar senin/.test(x))); assert.equal(await kararStep({ optKarne: bk.slice(0, 10) }, "2026-12-22", s), 0);
  const bas = { optKarne: bk }; await kararStep(bas, "2026-12-22", async () => false); assert.deepEqual(bas.kararS, {}); assert.equal(kararlar({}).length, 4);
});
