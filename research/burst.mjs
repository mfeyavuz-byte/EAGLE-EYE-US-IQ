// ⚡ ANİ HAREKET OTOPSİSİ (salt ölçüm, canlıya dokunmaz): node research/burst.mjs
// Son 7 günün gerçek 1 dk mumlarında canlı dedektörü (detectFast) dakika dakika koşar, 30 dk ufukta stop/hedef/süre sonucunu ölçer.
// Varyantlar: ideal giriş · 1 dk gecikme (sonraki mum açılışı) · geniş stop ×1.5 · eski yarım geri çekilme stopu · hedef 1R · 60 dk ufuk · ilk 30 dk hariç · SPY rejimi.
import { fetchChart, fetchDaily } from "../data/yahoo.mjs";
import { nyParts } from "../data/market.mjs";
import { FAST, detectFast } from "../bot/fast.mjs";

const ETF = new Set(["SPY", "QQQ", "IWM"]), RR = 2;
let H = 30;
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
// Sonuç (R): girişten sonra H dk içinde önce stop mu hedef mi (aynı mumda ikisi → stop, kötümser)
function walk(b, j, dir, E, stop, tgt) {
  const sg = dir === "C" ? 1 : -1, R = Math.abs(E - stop);
  if (!(R > 0)) return null;
  for (let k = j; k < Math.min(b.length, j + H); k++) {
    const lo = b[k].low, hi = b[k].high;
    if (sg > 0 ? lo <= stop : hi >= stop) return { r: -1, x: "stop" };
    if (sg > 0 ? hi >= tgt : lo <= tgt) return { r: (tgt - E) * sg / R, x: "hedef" };
  }
  const last = b[Math.min(b.length, j + H) - 1];
  return { r: (last.close - E) * sg / R, x: "süre" };
}
const spyD = await fetchDaily("SPY").catch(() => []), bad = {};
for (let i = 50; i < spyD.length; i++) { const m = spyD.slice(i - 49, i + 1).reduce((s, x) => s + x.close, 0) / 50; bad[nyParts(new Date(spyD[i].ts)).date] = spyD[i - 1].close < m; }
const V = { ideal: [], gecikme: [], genis: [], eski_stop: [], hedef_1R: [], ufuk_60: [], acilis_haric: [] }, meta = [];
for (const sym of FAST.SYMS) {
  const all = await fetchChart(sym, "1m", "7d").catch(() => []);
  const days = {};
  for (const x of all) { const p = nyParts(new Date(x.ts)); if (p.mins >= 570 && p.mins < 960) (days[p.date] ||= []).push(x); }
  for (const [d, b] of Object.entries(days)) {
    let cool = -1e9;
    for (let i = FAST.MIN_BARS; i < b.length - 1; i++) {
      if (i - cool < FAST.COOL_MS / 60e3) continue;
      const s = detectFast(b.slice(0, i + 1), null, ETF.has(sym));
      if (!s || !["burst", "turn"].includes(s.kind)) continue;
      cool = i;
      const R = Math.abs(s.S - s.stop), sg = s.dir === "C" ? 1 : -1, E1 = b[i + 1].open;
      const a = walk(b, i + 1, s.dir, s.S, s.stop, s.target);
      const g = walk(b, i + 1, s.dir, E1, s.stop, E1 + sg * RR * Math.abs(E1 - s.stop));
      const w = walk(b, i + 1, s.dir, s.S, s.S - sg * 1.5 * R, s.S + sg * RR * 1.5 * R);
      const l5 = b.slice(i - 4, i + 1), ext = sg > 0 ? Math.min(...l5.map(x => x.low)) : Math.max(...l5.map(x => x.high));
      const Ro = Math.max(Math.abs(s.S - ext) / 2, (ETF.has(sym) ? FAST.MIN_R.etf : FAST.MIN_R.stk) * s.S);
      const o = walk(b, i + 1, s.dir, s.S, s.S - sg * Ro, s.S + sg * RR * Ro), t1 = walk(b, i + 1, s.dir, s.S, s.stop, s.S + sg * R);
      H = 60; const u = walk(b, i + 1, s.dir, s.S, s.stop, s.target); H = 30;
      if (!a) continue;
      if (o) V.eski_stop.push(o.r); if (t1) V.hedef_1R.push(t1.r); if (u) V.ufuk_60.push(u.r);
      const m = nyParts(new Date(b[i].ts)).mins;
      V.ideal.push(a.r); if (g) V.gecikme.push(g.r); if (w) V.genis.push(w.r); if (m >= 600) V.acilis_haric.push(a.r);
      meta.push({ sym, d, m, dir: s.dir, rPct: R / s.S, slip: (E1 - s.S) * sg / R, bad: !!bad[d], r: a.r, x: a.x });
    }
  }
}
const f = a => `${a.length} · isabet %${Math.round(a.filter(x => x > 0).length / Math.max(1, a.length) * 100)} · ort. ${(am(a) ?? 0).toFixed(2)}R`;
console.log(`SONUÇ\n⚡ Ani hareket otopsisi (son 7 gün, ${FAST.SYMS.length} sembol, 1 dk, ${H} dk ufuk, 1:${RR})`);
for (const [k, a] of Object.entries(V)) console.log(`${k}: ${f(a)} · stop ${a.filter(x => x === -1).length}`);
const st = x => meta.filter(x).map(y => y.r);
console.log(`rejim kötü (SPY < 50g): ${f(st(y => y.bad))} · rejim iyi: ${f(st(y => !y.bad))}`);
console.log(`stop mesafesi ort. %${((am(meta.map(y => y.rPct)) ?? 0) * 100).toFixed(2)} · 1 dk gecikme kayması ort. ${(am(meta.map(y => y.slip)) ?? 0).toFixed(2)}R`);
console.log(`çıkış: ${["stop", "hedef", "süre"].map(x => `${x} ${meta.filter(y => y.x === x).length}`).join(" · ")}`);
