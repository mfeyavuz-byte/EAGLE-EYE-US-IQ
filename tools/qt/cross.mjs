// 🔬 qtmath çapraz kontrolü (#88) — bizim JS formüllerimizin çıktısı + girdileri JSON'a; tools/qt/cross.py aynı girdilerle qtmath'i çalıştırır ve karşılaştırır.
// Yalnız elle tetiklenen iş akışı (qtmath-check.yml). Canlı bota ve araştırmalara Python bağımlılığı EKLENMEZ.
import { psr, dsr, rng } from "../../bot/gate.mjs";
import { garch11, garchVol, lwCorr, eigSym, luck, hmmFilter } from "../../bot/quant.mjs";
import { ols } from "../../bot/ff.mjs";
const r = rng(5), g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const xs = Array.from({ length: 400 }, () => 0.01 + 0.05 * g() + (r() < 0.05 ? -0.15 : 0)), n = xs.length, m = xs.reduce((s, x) => s + x, 0) / n;
const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)), sr = m / sd, sk = xs.reduce((s, x) => s + ((x - m) / sd) ** 3, 0) / n, ku = xs.reduce((s, x) => s + ((x - m) / sd) ** 4, 0) / n;
const gr = []; let h = 1e-4; for (let i = 0; i < 2000; i++) { const e = Math.sqrt(h) * g(); gr.push(e); h = 2e-6 + 0.08 * e * e + 0.88 * h; }
const G = garch11(gr);
const X = Array.from({ length: 80 }, () => { const f = g(); return [f + 0.3 * g(), f + 0.5 * g(), f + 0.8 * g(), g(), 0.5 * f + g()]; });
const L = lwCorr(X), mu = X[0].map((_, j) => X.reduce((s, x) => s + x[j], 0) / X.length), sdj = mu.map((m0, j) => Math.sqrt(X.reduce((s, x) => s + (x[j] - m0) ** 2, 0) / X.length));
const Z = X.map(x => x.map((v, j) => (v - mu[j]) / sdj[j])), ev = eigSym(L.C);
const hr = Array.from({ length: 300 }, (_, i) => (i > 150 && i < 200 ? -0.004 + 0.03 * g() : 0.001 + 0.008 * g()));
const HM = { A: [[0.97, 0.03], [0.05, 0.95]], pi: [0.5, 0.5], S: [{ m: [0.001], v: [0.008 ** 2] }, { m: [-0.004], v: [0.03 ** 2] }], lab: { 0: "bull", 1: "bear" } };
const hf = hmmFilter(HM, hr.map(v => [v]));
const FX = Array.from({ length: 120 }, () => [g() * 0.04, g() * 0.02, g() * 0.02]), FY = FX.map(f => 0.003 + 1.1 * f[0] + 0.4 * f[1] - 0.2 * f[2] + 0.01 * g()), O = ols(FY, FX);
console.log(JSON.stringify({
  psr: { sr, n, sk, ku, sr0: 0.05, js: psr(xs, 0.05) },
  dsr: { sr, n, sk, ku, trials: 30, srStd: 0.06, js: dsr(xs, 30, 0.06 ** 2) },
  emax: { trials: 30, n, js: luck(xs, 30).e },
  garch: { w: G.w, a: G.a, b: G.b, next: G.next, h: 20, js: garchVol(G, 20) },
  lw: { Z, js: L.k, pc1: ev[0] / ev.reduce((s, v) => s + v, 0), C: L.C },
  hmm: { r: hr, P: HM.A, means: [0.001, -0.004], stds: [0.008, 0.03], init: [0.5, 0.5], js: [hf[170].bear, hf[100].bear, hf.at(-1).bear] },
  kelly: { p: 0.45, b: 2.2, js: 0.45 - 0.55 / 2.2 },
  ols: { y: FY, X: FX, js: O.b },
}));
