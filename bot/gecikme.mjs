// ⏱ #108 GERÇEKTE ALINABİLİR FİYAT TESTİ (Hacim): fikrin primi Yahoo zincirinden gelir (gecikebilir). Alpaca'nın gerçek opsiyon işlem mumlarıyla:
// k: listeden 1/3/5 dk sonraki ilk gerçek işlem fiyatı (≤ 5 dk içinde işlem yoksa boş) · gun: o günün kapanışından alınsaydı · disi: fikir primi o gün hiç işlem görmediği bir fiyattaysa.
// Aynı fikirler, aynı çıkış; yalnız giriş fiyatı değişir. Ölçümdür, alım kararına girmez.
export const GEC = { K: [1, 3, 5], TOL: 5, BEKLE: 25 * 60e3, DENE: 4, KARAR: 30 };
const hc = o => /^Hacim/.test(o?.src) && o.occ && !o.shadow && o.prem > 0, r4 = v => +v.toFixed(4), av = a => a.reduce((s, v) => s + v, 0) / a.length;
export const yeniGetiri = (r, prem, px) => (1 + r) * prem / px - 1;
export function dkFiyat(bars, ts, k, tol = GEC.TOL) { const t = ts + k * 60e3, b = (bars || []).find(x => x.t >= t && x.t < t + tol * 60e3 && x.o > 0); return b ? b.o : null; }
const dilim = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
export async function gecikmeOlc(book, { bars, now = Date.now(), today }) {
  const B = (book || []).filter(hc), gun = B.filter(o => !o.gd && o.d < today && (o.gdT || 0) < GEC.DENE), dk = B.filter(o => o.ts && !o.gk && now - o.ts > GEC.BEKLE && (o.gkT || 0) < GEC.DENE); let n = 0;
  for (const L of dilim(gun, 100)) { const g = L.map(o => o.d).sort(), r = await bars([...new Set(L.map(o => o.occ))], g[0], today, "1Day"); if (!r) continue;   // ağ hatası deneme sayılmaz
    for (const o of L) { const b = (r[o.occ] || []).find(x => x.d === o.d); if (b?.c > 0) { o.gd = { c: b.c, h: b.h, l: b.l }; n++; } else o.gdT = (o.gdT || 0) + 1; } }
  const G = dk.reduce((m, o) => ((m[o.d] ||= []).push(o), m), {});
  for (const L0 of Object.values(G)) for (const L of dilim(L0, 100)) { const t = L.map(o => o.ts), r = await bars([...new Set(L.map(o => o.occ))], new Date(Math.min(...t)).toISOString(), new Date(Math.max(...t) + 11 * 60e3).toISOString(), "1Min"); if (!r) continue;
    for (const o of L) { const g = Object.fromEntries(GEC.K.map(k => [k, dkFiyat(r[o.occ], o.ts, k)])), lows = (r[o.occ] || []).filter(x => x.t >= o.ts && x.t <= o.ts + 10 * 60e3 && x.l > 0).map(x => x.l); if (Object.values(g).some(Boolean)) { o.gk = g; if (lows.length) o.gl = Math.min(...lows); n++; } else o.gkT = (o.gkT || 0) + 1; } }
  return n;
}
export function gecOzet(book) {
  const X = (book || []).filter(o => hc(o) && o.res && Number.isFinite(o.rret)), es = f => { const a = X.map(o => [o, f(o)]).filter(x => x[1] > 0); return a.length ? { n: a.length, karne: r4(av(a.map(([o]) => o.rret))), gercek: r4(av(a.map(([o, p]) => yeniGetiri(o.rret, o.prem, p)))), pahali: r4(av(a.map(([o, p]) => p / o.prem - 1))) } : null; };
  const D = (book || []).filter(o => hc(o) && o.gd), out = { gun: es(o => o.gd?.c), k: Object.fromEntries(GEC.K.map(k => [k, es(o => o.gk?.[k])]).filter(x => x[1])), disi: D.length ? { n: D.length, p: r4(D.filter(o => o.prem < o.gd.l * 0.99 || o.prem > o.gd.h * 1.01).length / D.length) } : null };
  return out.gun || out.disi || Object.keys(out.k).length ? out : null;
}
const p = v => `${v >= 0 ? "+" : "−"}%${Math.round(Math.abs(v) * 100)}`;
export const fmtGec = g => { if (!g) return ""; const a = Object.entries(g.k || {}).map(([k, x]) => `${k} dk sonra ${p(x.gercek)} (karne ${p(x.karne)}, ${x.n} işlem)`); if (g.gun) a.push(`gün kapanışından alınsaydı ${p(g.gun.gercek)} (karne ${p(g.gun.karne)}, ${g.gun.n} işlem)`); return a.length ? `⏱ Hacim, gerçek alış fiyatıyla: ${a.join(" · ")}` : ""; };
