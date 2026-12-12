// 🧠 META-ETİKET + 🧯 DEVRE KESİCİ GÖLGESİ (#86, ml4t meta-labels / tradermonty drawdown-circuit-breaker) — saf hesap, araştırma + canlı aynı kod
// Meta: ana sinyal (Hisse AL) alınsın mı? Özellik = kural etiketleri (0/1) + güven/100 · L2 lojistik regresyon · eğitim < SPLIT, embargo, son test yalnız rapor.
//   Karar ÖNCEDEN yazılı: test üst yarı ↔ alt yarı farkı tarih bloğu plasebosunu aşar + 3 dönem + p < 0.05 → ok → canlıda "🧠 meta üst yarı" notu.
// Devre kesici (gölge, paper/karne DEĞİŞMEZ): 4 ardışık kayıp → sonraki 10 işlem yarı boyut · günlük hesap −%3 → ertesi gün yeni giriş yok.
import { gate, circOf, embargo } from "./gate.mjs";

export const META = { L2: 1, IT: 300, LR: 0.5, EMB_D: 30, P: 0.05 };
const sig = z => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
export const featOf = (x, keys) => [...keys.map(k => ((x.vt || []).includes(k) ? 1 : 0)), Number.isFinite(x.conf) ? x.conf / 100 : 0.5];
// tam yığın gradyan inişi (özellikler 0–1 ölçekli → yakınsar) · y = işlem kârlı mı
export function fitLogit(X, y, l2 = META.L2, it = META.IT, lr = META.LR) {
  const n = X.length, m = X[0]?.length || 0, w = Array(m).fill(0); let b = 0;
  for (let t = 0; t < it; t++) { const gw = Array(m).fill(0); let gb = 0;
    for (let i = 0; i < n; i++) { const e = sig(b + X[i].reduce((s, v, j) => s + v * w[j], 0)) - y[i]; gb += e; for (let j = 0; j < m; j++) gw[j] += e * X[i][j]; }
    for (let j = 0; j < m; j++) w[j] -= lr * (gw[j] / n + l2 * w[j] / n); b -= lr * gb / n; }
  return { w: w.map(v => +v.toFixed(4)), b: +b.toFixed(4) };
}
export const metaScore = (M, x) => sig(M.b + featOf(x, M.keys).reduce((s, v, j) => s + v * (M.w[j] || 0), 0));
const am = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
export function metaSplit(done, keys, split) {
  const tr = done.filter(x => x.d < split), te = embargo(done.filter(x => x.d >= split), split, META.EMB_D, x => x.d);
  if (tr.length < 200 || te.length < 100) return { ok: false, why: "örnek az", ntr: tr.length, nte: te.length };
  const fit = fitLogit(tr.map(x => featOf(x, keys)), tr.map(x => (x.ret > 0 ? 1 : 0))), M = { keys, ...fit };
  const st = tr.map(x => metaScore(M, x)).sort((a, b) => a - b), thr = st[st.length >> 1];
  const rows = te.map(x => ({ tag: metaScore(M, x) >= thr ? 1 : 0, v: x.ret, t: Date.parse(x.d) })).sort((a, b) => a.t - b.t);
  const g = gate(rows, 1, 400, 11, circOf(rows.map(r => r.t), 30)), y = am(rows.filter(r => r.tag).map(r => r.v)), n = am(rows.filter(r => !r.tag).map(r => r.v));
  const ok = g.pl != null && y - n > g.pl && !!g.t3 && g.p != null && g.p < META.P;
  const top = keys.map((k, j) => [k, fit.w[j]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  return { ok, ...M, thr: +thr.toFixed(4), split, ntr: tr.length, nte: te.length, y: +(y ?? 0).toFixed(4), n: +(n ?? 0).toFixed(4), ny: rows.filter(r => r.tag).length, pl: g.pl, p: g.p, d: g.d, t3: g.t3, top };
}
// Devre kesici gölgesi (#87 düzeltme: bileşik hesap, ileriye bakmadan): giriş günü d'de yalnız d'den ÖNCE kapanmış işlemler bilinir.
//   seri = ardışık kayıp (kapanış sırasıyla) ≥ N → sonraki K giriş yarı boyut · kapanış günü hesap getirisi ≤ DAY → ertesi gün giriş yok
//   gün getirisi = Σ ağırlık × SIZE × getiri / max(1, kapanan × SIZE) (hesap 1/SIZE eşit yuva; aynı gün çok kapanış → ortalama) · eq bileşik
export const CB = { N: 4, K: 10, W: 0.5, SIZE: 0.1, DAY: -0.03 };
export function cbShadow(trades, o = CB) {
  const T = [...trades].filter(x => Number.isFinite(x.ret) && x.end && x.d).sort((a, b) => a.d.localeCompare(b.d));
  // #90: hesap kaldıraçsız — işlem ağırlığı = min(SIZE, 1 / girişte açık işlem sayısı) (eskisi aynı anda yüzlerce açık işlemi %10'ar sayıp bileşikte patlıyordu: +%114 milyar)
  const ds = T.map(x => x.d), es = T.map(x => x.end).sort(), bs = (a, v, le) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (le ? a[m] <= v : a[m] < v) lo = m + 1; else hi = m; } return lo; };
  const fr = T.map(x => Math.min(o.SIZE, 1 / Math.max(1, bs(ds, x.d, true) - bs(es, x.d, false))));
  const run = useCb => { const E = T.map((x, i) => ({ x, w: null, f: fr[i] })), byEnd = [...E].sort((a, b) => a.x.end.localeCompare(b.x.end)); let k = 0, streak = 0, half = 0; const block = new Set(), dayR = new Map();
    const close = d => { while (k < byEnd.length && byEnd[k].x.end < d) { const e = byEnd[k++]; if (!(e.w > 0)) continue; streak = e.x.ret > 0 ? 0 : streak + 1; if (useCb && streak >= o.N) { half = o.K; streak = 0; }
      const a = dayR.get(e.x.end) || { s: 0, n: 0 }; a.s += e.w * e.f * e.x.ret; a.n++; dayR.set(e.x.end, a);
      if (useCb && byEnd[k]?.x.end !== e.x.end && a.s <= o.DAY) block.add(new Date(Date.parse(e.x.end) + 864e5).toISOString().slice(0, 10)); } };
    for (const e of E) { close(e.x.d); if (useCb && block.has(e.x.d)) { e.w = 0; continue; } e.w = useCb && half > 0 ? o.W : 1; if (half > 0) half--; }
    close("9999"); let eq = 1, pk = 1, dd = 0;
    for (const [, a] of [...dayR].sort((p, q) => p[0].localeCompare(q[0]))) { eq *= Math.max(0, 1 + a.s); pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); }
    const taken = E.filter(e => e.w > 0).length;
    const yrs = Math.max(1 / 12, (Date.parse(es.at(-1)) - Date.parse(ds[0])) / (365.25 * 864e5)), cagr = eq > 0 ? eq ** (1 / yrs) - 1 : -1;
    return { tot: +(eq - 1).toFixed(4), cagr: +cagr.toFixed(4), yrs: +yrs.toFixed(1), dd: +dd.toFixed(4), n: taken, skip: T.length - taken, mar: dd < 0 ? +(cagr / -dd).toFixed(2) : null };
  };
  return { base: run(false), cb: run(true), n: T.length };
}
