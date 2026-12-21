// 📐 #105 ATR TANIMI ÖLÇÜMÜ: motor ATR'si (core/engine.mjs calcATR, 14 günlük basit ortalama) ↔ TradingView ATR (Wilder).
// Hisse AL canlıda stop = giriş − 2,5 ATR, hedef = giriş + 5 ATR (spot/scan.mjs). Aynı seçimler Wilder ATR ile yeniden sonuçlanır → eşli fark.
// Karar kuralı (sonuçtan ÖNCE yazıldı): fark ortalaması > 0, haftalık blok bootstrap %95 alt sınırı > 0 ve 3 dönemin 3'ünde aynı yön → ✓ Wilder
// (kullanıcı onayıyla); alt sınır < 0 < üst sınır → ≈ (değişiklik yok); üst sınır < 0 → ✗ motor tanımı kalır.
import { wilder } from "../tools/atr-olc.mjs";
const wk = d => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
export function eslesik(pairs, B = 2000, seed = 7) {
  const g = {}; for (const p of pairs) (g[wk(p.d)] ||= []).push(p.w - p.m);
  const W = Object.values(g), n = pairs.length; if (n < 30 || W.length < 8) return null;
  const mean = pairs.reduce((a, p) => a + p.w - p.m, 0) / n; let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const bs = []; for (let b = 0; b < B; b++) { let t = 0, c = 0; for (let k = 0; k < W.length; k++) { const x = W[Math.floor(rnd() * W.length)]; for (const v of x) { t += v; c++; } } bs.push(t / c); }
  bs.sort((a, b) => a - b); const lo = bs[Math.floor(0.025 * B)], hi = bs[Math.floor(0.975 * B)];
  const ps = pairs.slice().sort((a, b) => (a.d < b.d ? -1 : 1)), k3 = [0, 1, 2].map(i => ps.slice(Math.floor(i * n / 3), Math.floor((i + 1) * n / 3))).map(a => a.reduce((x, p) => x + p.w - p.m, 0) / a.length);
  const yon = k3.filter(v => Math.sign(v) === Math.sign(mean)).length, karar = mean > 0 && lo > 0 && yon === 3 ? "✓" : hi < 0 ? "✗" : "≈";
  return { n, hafta: W.length, mean, lo, hi, k3, karar };
}
export function wilderKars(done, R, today, settleTrade, upTo) {
  const pairs = [], fark = []; let atla = 0;
  for (const x of done) { const r = R[x.sym], i = upTo(r, x.d), w = r && i >= 20 ? wilder(r.slice(0, i + 1)).at(-1) : null;
    if (!(w > 0) || !(x.entry > 0)) { atla++; continue; }
    const y = { ...x, stop: +(x.entry - 2.5 * w).toFixed(2), target: +(x.entry + 5 * w).toFixed(2), res: null, ret: null, end: null };
    settleTrade(y, r, today); if (!y.res || y.res === "YOK" || y.ret == null) { atla++; continue; }
    pairs.push({ d: x.d, m: x.ret, w: y.ret }); fark.push(Math.abs((x.entry - x.stop) / (x.entry - y.stop) - 1)); }
  const e = eslesik(pairs), pc = v => (v * 100).toFixed(2) + "%", med = fark.sort((a, b) => a - b)[Math.floor(fark.length / 2)];
  if (!e) return `SONUÇ (ATR Wilder): yetersiz eş (${pairs.length}, atlanan ${atla}) — karar yok`;
  return [`SONUÇ (ATR Wilder ↔ motor, aynı ${e.n} Hisse AL seçimi, ${e.hafta} hafta; atlanan ${atla})`,
    `  stop mesafesi farkı medyan %${(med * 100).toFixed(1)}`,
    `  ort. getiri: motor ${pc(pairs.reduce((a, p) => a + p.m, 0) / e.n)} · Wilder ${pc(pairs.reduce((a, p) => a + p.w, 0) / e.n)} · fark ${pc(e.mean)} [%95 ${pc(e.lo)} … ${pc(e.hi)}]`,
    `  isabet: motor %${Math.round(pairs.filter(p => p.m > 0).length / e.n * 100)} · Wilder %${Math.round(pairs.filter(p => p.w > 0).length / e.n * 100)}`,
    `  3 dönem fark: ${e.k3.map(pc).join(" · ")}`,
    `  KARAR: ${e.karar} ${e.karar === "✓" ? "Wilder daha iyi → canlıya yalnız kullanıcı onayıyla" : e.karar === "✗" ? "Wilder daha kötü → motor ATR'si kalır" : "fark gürültüden ayırt edilemez → motor ATR'si kalır"}`].join("\n");
}
