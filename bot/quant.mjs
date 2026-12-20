// 🧮 NİCEL MATEMATİK (#87, 51bodila/quant-trading-math seviyeleri, JS'e taşındı · numpy/scipy yok) — araştırma ve canlı AYNI kod
// L5 log getiri + GARCH(1,1) · L3 Ledoit-Wolf daraltma + özdeğer (Jacobi) + etkin bahis sayısı · L8 VaR/ES · L10 Gauss HMM (Baum-Welch eğitim, yalnız ileri filtre)
// L1/L8 Beta-Binom kazanma olasılığı → Kelly alt sınırı · L2/L10 t, beklenen en iyi Sharpe (deneme sayısı)
import { ninv } from "./gate.mjs";
import { bs } from "../options/bs.mjs";
const fin = Number.isFinite, sum = a => a.reduce((s, x) => s + x, 0), mean = a => (a.length ? sum(a) / a.length : NaN);
export const logRets = c => { const o = []; for (let i = 1; i < c.length; i++) if (c[i] > 0 && c[i - 1] > 0) o.push(Math.log(c[i] / c[i - 1])); return o; };

// ── GARCH(1,1): varyans hedefleme (ω = σ̄²(1−α−β)) + (α, β) ızgara MLE · deterministik, ıraksamaz
export function garch11(r) {
  const x = (r || []).filter(fin); if (x.length < 120) return null;
  const m = mean(x), e = x.map(v => v - m), v0 = mean(e.map(v => v * v)); if (!(v0 > 0)) return null;
  let best = null;
  for (let a = 0.02; a <= 0.2001; a += 0.02) for (let b = 0.7; b <= 0.9701; b += 0.01) { if (a + b >= 0.995) continue;
    const w = v0 * (1 - a - b); let h = v0, ll = 0; for (const v of e) { ll -= Math.log(h) + v * v / h; h = w + a * v * v + b * h; }
    if (fin(ll) && (!best || ll > best.ll)) best = { a: +a.toFixed(2), b: +b.toFixed(2), w, ll, h }; }   // h = σ²(t+1) son tahmin
  return best && { a: best.a, b: best.b, w: best.w, lr: v0, next: best.h };
}
// h gün boyunca ortalama günlük varyans tahmini → yıllık oynaklık
export function garchVol(g, h) {
  if (!g || !(h >= 1)) return null; const p = g.a + g.b; let s = 0, d = g.next - g.lr;
  for (let k = 0; k < h; k++) { s += g.lr + d; d *= p; } return Math.sqrt(Math.max(0, s / h) * 252);
}

// ── Ledoit-Wolf (2004) ölçekli birim matrise daraltma, KORELASYON matrisinde · X: [gözlem][varlık]
export function lwCorr(X) {
  const T = X.length, N = X[0]?.length || 0; if (T < 20 || N < 2) return null;
  const mu = Array.from({ length: N }, (_, j) => mean(X.map(r => r[j]))), sd = mu.map((m, j) => Math.sqrt(mean(X.map(r => (r[j] - m) ** 2))));
  if (sd.some(s => !(s > 0))) return null;
  const Z = X.map(r => r.map((v, j) => (v - mu[j]) / sd[j])), S = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => mean(Z.map(z => z[i] * z[j]))));
  let d2 = 0, b2 = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) d2 += (S[i][j] - (i === j ? 1 : 0)) ** 2;
  for (const z of Z) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) b2 += (z[i] * z[j] - S[i][j]) ** 2;
  b2 = Math.min(b2 / (T * T), d2); const k = d2 > 0 ? b2 / d2 : 1;
  return { k: +k.toFixed(3), C: S.map((r, i) => r.map((v, j) => k * (i === j ? 1 : 0) + (1 - k) * v)) };
}
// simetrik matris özdeğerleri (Jacobi dönüşleri), büyükten küçüğe
export function eigSym(A0) {
  const n = A0.length, A = A0.map(r => [...r]);
  for (let sw = 0; sw < 60; sw++) { let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2; if (off < 1e-14) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { if (Math.abs(A[p][q]) < 1e-15) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; } } }
  return A.map((r, i) => r[i]).sort((a, b) => b - a);
}
// etkin bağımsız bahis = (Σλ)² / Σλ² · pc1 = en büyük özdeğerin payı · rows: { sym: kapanışlar } (aynı tarihler), dirs: { sym: ±1 }
export const RISK = { LB: 60, PC1: 0.7, MIN: 3, COND: 1e6 };   // COND (#90): korelasyon matrisi koşul sayısı tavanı — üstü sayısal olarak güvenilmez → satır yok
export function effBets(closes, dirs = {}) {
  const syms = Object.keys(closes).filter(s => closes[s]?.length > RISK.LB); if (syms.length < 2) return null;
  const R = syms.map(s => logRets(closes[s].slice(-RISK.LB - 1)).map(v => v * (dirs[s] ?? 1))), T = Math.min(...R.map(r => r.length));
  const X = Array.from({ length: T }, (_, t) => R.map(r => r[r.length - T + t])); if (T < 20 || X.some(r => r.some(v => !Number.isFinite(v)))) return null;   // bozuk fiyat (≤ 0) → log NaN
  const L = lwCorr(X); if (!L) return null;
  const ev = eigSym(L.C).map(v => Math.max(0, v)).sort((a, b) => b - a), s1 = sum(ev), s2 = sum(ev.map(v => v * v)), cond = ev[0] / Math.max(ev.at(-1), 1e-300);
  if (!(s1 > 0 && s2 > 0) || !Number.isFinite(cond) || cond > RISK.COND) return null;
  return { n: syms.length, eff: +(s1 * s1 / s2).toFixed(2), pc1: +(ev[0] / s1).toFixed(3), k: L.k, cond: +cond.toFixed(1) };
}
export const fmtBets = b => (b && b.n >= RISK.MIN ? `🧩 ${b.n} fikir ≈ ${b.eff.toFixed(1)} bağımsız bahis${b.pc1 >= RISK.PC1 ? ` · ⚠ tek risk: ilk bileşen %${Math.round(b.pc1 * 100)} (aynı yöne kilitli, boyutu böl)` : ""}` : null);

// ── VaR / ES (tarihsel, kayıp pozitif sayı) · a = kuyruk payı
export function varEs(pnl, a = 0.05) {
  const x = (pnl || []).filter(fin).sort((p, q) => p - q); if (x.length < 20) return null;
  const k = Math.max(1, Math.floor(a * x.length)); return { var: -x[k - 1], es: -mean(x.slice(0, k)), n: x.length };
}

// ── Gauss HMM (çok boyutlu, köşegen kovaryans) · Baum-Welch YALNIZ eğitim verisinde · canlı = ileri filtre (geleceğe bakmaz)
const npdf = (x, m, v) => Math.exp(-((x - m) ** 2) / (2 * v)) / Math.sqrt(2 * Math.PI * v);
const emis = (o, s) => o.reduce((p, x, d) => p * npdf(x, s.m[d], s.v[d]), 1) + 1e-300;
export function hmmFit(O, K = 3, it = 60) {
  const T = O.length, D = O[0].length; if (T < 200) return null;
  const srt = [...O.keys()].sort((a, b) => O[a][0] - O[b][0]), S = Array.from({ length: K }, (_, k) => { const ix = srt.slice(Math.floor(k * T / K), Math.floor((k + 1) * T / K));
    return { m: Array.from({ length: D }, (_, d) => mean(ix.map(i => O[i][d]))), v: Array.from({ length: D }, (_, d) => Math.max(1e-8, mean(ix.map(i => O[i][d] ** 2)) - mean(ix.map(i => O[i][d])) ** 2)) }; });
  let A = Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => (i === j ? 0.9 : 0.1 / (K - 1)))), pi = Array(K).fill(1 / K);
  for (let r = 0; r < it; r++) {
    const al = [], c = [], B = O.map(o => S.map(s => emis(o, s)));
    for (let t = 0; t < T; t++) { const a = S.map((_, j) => (t ? sum(al[t - 1].map((x, i) => x * A[i][j])) : pi[j]) * B[t][j]), z = sum(a) || 1e-300; c.push(z); al.push(a.map(x => x / z)); }
    const be = Array(T); be[T - 1] = Array(K).fill(1);
    for (let t = T - 2; t >= 0; t--) be[t] = S.map((_, i) => sum(S.map((_, j) => A[i][j] * B[t + 1][j] * be[t + 1][j])) / c[t + 1]);
    const g = al.map((a, t) => { const x = a.map((v, i) => v * be[t][i]), z = sum(x) || 1; return x.map(v => v / z); });
    const xi = Array.from({ length: K }, () => Array(K).fill(0));
    for (let t = 0; t < T - 1; t++) { let z = 0; const m = []; for (let i = 0; i < K; i++) { m.push([]); for (let j = 0; j < K; j++) { const v = al[t][i] * A[i][j] * B[t + 1][j] * be[t + 1][j]; m[i].push(v); z += v; } }
      for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) xi[i][j] += m[i][j] / (z || 1); }
    pi = g[0]; A = xi.map(r => { const z = sum(r) || 1; return r.map(v => v / z); });
    for (let k = 0; k < K; k++) { const w = g.map(x => x[k]), W = sum(w) || 1e-12;
      S[k].m = Array.from({ length: D }, (_, d) => sum(O.map((o, t) => w[t] * o[d])) / W);
      S[k].v = Array.from({ length: D }, (_, d) => Math.max(1e-8, sum(O.map((o, t) => w[t] * (o[d] - S[k].m[d]) ** 2)) / W)); }
  }
  const ord = S.map((s, k) => [k, -(s.m[1] ?? -s.m[0])]).sort((a, b) => a[1] - b[1]).map(x => x[0]);   // oynaklığa göre (2. boyut; tek boyutta getiri): stres · geçiş · sakin — getiri sıralaması kriz durumunu (sert düşüş + sert tepki) ortaya koyuyordu
  return { K, A, pi, S, lab: Object.fromEntries(ord.map((k, i) => [k, i === 0 ? "bear" : i === K - 1 ? "bull" : "chop"])) };
}
// ileri filtre: her gün yalnız o güne KADARKİ gözlemlerle durum olasılığı
export function hmmFilter(M, O) {
  let a = null; const out = [];
  for (const o of O) { const b = M.S.map(s => emis(o, s)), x = M.S.map((_, j) => (a ? sum(a.map((v, i) => v * M.A[i][j])) : M.pi[j]) * b[j]), z = sum(x) || 1e-300; a = x.map(v => v / z);
    const p = { bear: 0, chop: 0, bull: 0 }; a.forEach((v, k) => (p[M.lab[k]] += v)); out.push(p); }
  return out;
}
// gözlem: [günlük log getiri, 10g gerçekleşen oynaklık (log)] · c: kapanışlar
export const hmmObs = c => { const r = logRets(c), o = []; for (let i = 10; i < r.length; i++) { const w = r.slice(i - 9, i + 1), m = mean(w); o.push([r[i], Math.log(Math.sqrt(mean(w.map(v => (v - m) ** 2))) + 1e-6)]); } return o; };

// ── Beta-Binom kazanma olasılığı (Jeffreys önseli) · lo = alt çeyrek (normal yaklaşım) · Kelly alt sınırı
export function winPost(w, n, a0 = 0.5, b0 = 0.5) {
  if (!(n >= 1)) return null; const a = a0 + w, b = b0 + n - w, m = a / (a + b), sd = Math.sqrt(a * b / ((a + b) ** 2 * (a + b + 1)));
  return { m: +m.toFixed(3), sd: +sd.toFixed(3), lo: +Math.max(0, m - 0.674 * sd).toFixed(3) };
}
// (Kelly alt sınırı tek kaynakta: options/zerosum.mjs kellyFrac — winPost alt çeyreği · #90 ölü kellyLo kaldırıldı)

// ── şans eşiği: t-değeri · N denemenin beklenen en iyi Sharpe'ı (işlem başı) · srVar yoksa 1/n (sıfır kenar altında SR'nin varyansı)
export function luck(xs, trials) {
  const a = (xs || []).filter(fin), n = a.length; if (n < 10) return null;
  const m = mean(a), sd = Math.sqrt(sum(a.map(v => (v - m) ** 2)) / (n - 1)); if (!(sd > 0)) return null;
  const sr = m / sd, g = 0.5772156649, N = Math.max(1, trials | 0), e = N < 2 ? 0 : Math.sqrt(1 / n) * ((1 - g) * ninv(1 - 1 / N) + g * ninv(1 - 1 / (N * Math.E)));
  return { t: +(sr * Math.sqrt(n)).toFixed(2), sr: +sr.toFixed(3), e: +e.toFixed(3), ok: sr > e && sr * Math.sqrt(n) > 1.96, fw: +(1 - 0.95 ** N).toFixed(2) };
}

// ── PORTFÖY KUYRUK RİSKİ (#87, gölge): pozisyon = { qty, px, beta, opt?: { dir, K, Ty, iv } } · SPY'ın geçmiş günlük getirileri senaryo
//   dayanak şoku = beta × SPY getirisi (piyasa kaynaklı kuyruk) · opsiyon Black-Scholes ile 1 gün sonra yeniden fiyatlanır (IV sabit)
//   ES_MAX: hesabın %'si — aşıldığı günler yalnız KAYDEDİLİR (gölge), alım engellenmez
export const ESC = { A: 0.05, ES_MAX: 0.03, S3: -0.03 };
export function portRisk(pos, spyR, equity) {
  if (!(equity > 0) || !pos?.length || !(spyR?.length >= 250)) return null;
  const val = (p, s) => (p.opt ? 100 * p.qty * (p.opt.Ty > 1 / 365 ? bs(p.opt.dir, p.px * Math.exp(p.beta * s), p.opt.K, p.opt.Ty - 1 / 365, 0.04, 0, p.opt.iv).price : Math.max(0, p.opt.dir === "C" ? p.px * Math.exp(p.beta * s) - p.opt.K : p.opt.K - p.px * Math.exp(p.beta * s)))
    : p.qty * p.px * Math.exp(p.beta * s));
  const v0 = pos.map(p => val(p, 0)), pnl = s => pos.reduce((u, p, i) => u + val(p, s) - v0[i], 0) / equity;
  const R = varEs(spyR.map(pnl), ESC.A); if (!R) return null;
  return { n: pos.length, var: +R.var.toFixed(4), es: +R.es.toFixed(4), s3: +pnl(Math.log(1 + ESC.S3)).toFixed(4), over: R.es > ESC.ES_MAX };
}
export const fmtRisk = k => (k ? `🧯 Kuyruk riski (paper ${k.n} pozisyon, SPY'ın son ${k.days ?? "~6"} yıl günleri): en kötü %5 günde ortalama ${(k.es * 100).toFixed(1)}% · SPY −%3 olursa ${(k.s3 * 100).toFixed(1)}%${k.es > 0.05 ? " · 🛑 %5 tavanı aşıldı: yeni paper alımı yok, satış ve stoplar sürer (#104)" : k.over ? ` · ⚠ bütçe (%${ESC.ES_MAX * 100}) aşıldı (gölge, ${k.od || 1} gün)` : ""}` : null);
