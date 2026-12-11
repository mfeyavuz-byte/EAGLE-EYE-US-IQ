// 🗺️ HİSSE AL KENAR HARİTASI + 🌡️ DAĞITIM GÜNÜ VARYANTLARI (Gemini denetimi 2026-12-11) — yalnız rapor, canlıya dokunmaz.
// edgeMap: her fikir için SPY'a göre fazla getiri (aynı giriş→çıkış süresi), gruplar: rejim (SPY 200G) · sektör · güven dilimi (üçte bir) · rejim × güven.
//   Grup başına eşli blok bootstrap (hafta) → fark, %95 aralık, p (tek yönlü); BH %10 çoklu deneme → ok. Grup ≥ 20 fikir.
// distAlt: eşik 6/7/8 × (yalnız dağıtım | dağıtım + SPY 50G altı) → temkinli ↔ temkinsiz Hisse AL getirisi + son 1 yıl günlerin tetiklenme oranı.
export const AMAP = { MIN: 20 };
export function edgeMap(done, secOf, pairBoot, bhKeys) {
  const ex = (done || []).filter(x => x.spyR != null && x.ret != null), cs = ex.map(x => x.conf).filter(v => v != null).sort((a, b) => a - b);
  const q1 = cs[Math.floor(cs.length / 3)], q2 = cs[Math.floor(cs.length * 2 / 3)];
  const band = x => (x.conf == null || q1 == null ? null : x.conf >= q2 ? "güven üst" : x.conf >= q1 ? "güven orta" : "güven alt");
  const reg = x => (x.up200 == null ? null : x.up200 ? "SPY 200G üstü" : "SPY 200G altı");
  const G = { rejim: reg, sektor: x => secOf(x.sym), guven: band, "rejim×güven": x => (reg(x) && band(x) ? `${reg(x)} · ${band(x)}` : null) };
  const P = x => ({ d: x.d, a: x.ret, b: x.spyR }), out = [];
  for (const [gk, f] of Object.entries(G)) for (const k of [...new Set(ex.map(f).filter(Boolean))]) {
    const xs = ex.filter(x => f(x) === k); if (xs.length < AMAP.MIN) continue;
    const b = pairBoot(xs.map(P)); if (b) out.push([`${gk}: ${k}`, { n: xs.length, ...b }]);
  }
  const ok = bhKeys(out.map(([k, g]) => [k, g.p]));
  for (const [k, g] of out) g.ok = ok.has(k) && g.lo > 0;
  out.sort((a, b) => b[1].d - a[1].d);
  return { n: ex.length, q: [q1 ?? null, q2 ?? null], all: pairBoot(ex.map(P)), rows: out };
}
export function distAlt(done, spy, upTo, distRegime, iso) {
  const ma50 = j => (j >= 49 ? spy.slice(j - 49, j + 1).reduce((s, b) => s + b.close, 0) / 50 : null);
  const am = a => (a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(4) : null), res = [];
  const days = spy.slice(-252).map((_, k) => { const j = spy.length - 252 + k, r = distRegime(spy, j), m = ma50(j); return r ? { ...r, b50: m != null && spy[j].close < m } : null; }).filter(Boolean);
  const xs = (done || []).filter(x => x.dr).map(x => { const j = upTo(spy, x.d), m = j >= 0 ? ma50(j) : null; return { ...x, b50: m != null && spy[j].close < m }; });
  for (const N of [6, 7, 8]) for (const w50 of [false, true]) {
    const on = r => r.dist >= N && !r.ftd && (!w50 || r.b50), y = xs.filter(x => on({ ...x.dr, b50: x.b50 })).map(x => x.ret), n = xs.filter(x => !on({ ...x.dr, b50: x.b50 })).map(x => x.ret);
    res.push({ k: `${N}${w50 ? "+50G altı" : ""}`, y: { n: y.length, avg: am(y) }, n: { n: n.length, avg: am(n) }, rate: +(days.filter(on).length / Math.max(1, days.length)).toFixed(3) });
  }
  return res;
}
