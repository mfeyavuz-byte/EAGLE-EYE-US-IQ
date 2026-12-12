// 📰 HİSSE OLAY SİNYALLERİ (#86, tradermonty pead-screener / parabolic / news-reaction-failure fikirleri) — araştırma + canlı AYNI kod, yalnız ALIM
//   pead  : olay boşluğu (≥ %4 yukarı açılış, hacim ≥ 3× 50g ort., kapanış günün üst %30'u, 200g üstü) → sürüklenme · CALL
//   parab : parabolik uzama (10 günde ≥ %40, kapanış ≥ EMA20 + 4 ATR, RSI14 ≥ 80) + ilk zayıf gün (kapanış < açılış) → PUT AL / elde varsa sat
//   nfail : haber tepkisi başarısızlığı — olumlu başlığa rağmen SPY'a göre ≤ −%2 → PUT · olumsuz başlığa rağmen ≥ +%2 → CALL
// Karar ÖNCEDEN yazılı (research/evx.mjs): dayanak (o gün S&P üyeleri, 2017+) kapı [fark > plasebo + 3 dönem + p < 0.05 + ort > 0] VE aile içi BH
//   VE gerçek opsiyon 2024+ ≥ 10 işlem, ort > 0 ve rastgele günden iyi → ok → canlı fikir (günde bir, 15:45 NY, ölçümle aynı: o günün kapanışı).
export const EVX = { FILE: "abd_evx.json", V: 1, GAP: 0.04, VOLX: 3, TOPR: 0.7, PAR_R: 0.4, PAR_ATR: 4, PAR_RSI: 80, NF_R: 0.02, MAX: 5,
  H: { pead: 20, parab: 10, nfail: 5 }, CFG: { pead: { lo: 35, hi: 60, t: 45, H: 20 }, parab: { lo: 20, hi: 45, t: 30, H: 10 }, nfail: { lo: 10, hi: 30, t: 18, H: 5 } } };
const sma = (r, i, n, f = b => b.close) => (i >= n - 1 ? r.slice(i - n + 1, i + 1).reduce((s, b) => s + f(b), 0) / n : null);
const ema = (r, i, n) => { if (i < n) return null; let e = sma(r, n - 1, n); for (let k = n; k <= i; k++) e = r[k].close * 2 / (n + 1) + e * (1 - 2 / (n + 1)); return e; };
const atr = (r, i, n = 14) => { if (i < n + 1) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += Math.max(r[k].high - r[k].low, Math.abs(r[k].high - r[k - 1].close), Math.abs(r[k].low - r[k - 1].close)); return s / n; };
const rsi = (r, i, n = 14) => { if (i < n + 1) return null; let g = 0, l = 0; for (let k = i - n + 1; k <= i; k++) { const d = r[k].close - r[k - 1].close; if (d > 0) g += d; else l -= d; } return l === 0 ? 100 : 100 - 100 / (1 + g / l); };
export function peadAt(r, i) {
  if (i < 200) return false; const b = r[i], g = b.open / r[i - 1].close - 1, v50 = sma(r, i - 1, 50, x => x.volume || 0), rng = b.high - b.low;
  return g >= EVX.GAP && v50 > 0 && (b.volume || 0) >= EVX.VOLX * v50 && rng > 0 && (b.close - b.low) / rng >= EVX.TOPR && b.close > sma(r, i, 200);
}
export function parabAt(r, i) {
  if (i < 30) return false; const e = ema(r, i, 20), a = atr(r, i), b = r[i];
  return r[i].close / r[i - 10].close - 1 >= EVX.PAR_R && e != null && a != null && b.close >= e + EVX.PAR_ATR * a && (rsi(r, i) ?? 0) >= EVX.PAR_RSI && b.close < b.open;
}
// rel = günün SPY'a göre getirisi · s = o günün başlık puanı ortalaması (bot/news.mjs headlineScore) → "C" | "P" | null
export const nfailAt = (rel, s) => (s > 0 && rel <= -EVX.NF_R ? "P" : s < 0 && rel >= EVX.NF_R ? "C" : null);
export const evxOk = (res, k) => !!res?.[k]?.ok && res.v >= EVX.V;
const f2 = x => (x == null ? "—" : (+x).toFixed(2)), pc = x => (x >= 0 ? "+" : "−") + "%" + Math.abs(x * 100).toFixed(1);
export const EVX_LAB = { pead: "📈 BİLANÇO/OLAY SONRASI SÜRÜKLENME — CALL AL", parab: "🧨 PARABOLİK UZAMA KIRILIYOR — PUT AL (elde varsa sat)", nfail: "📰 HABER TEPKİSİ TERS — " };
export function fmtEvx(k, list, res) {
  const s = res?.[k]?.spot, o = res?.[k]?.opt;
  return [`${EVX_LAB[k]}${k === "nfail" ? "(olumlu habere düşüş → PUT · olumsuz habere yükseliş → CALL)" : ""} (✅ ölçümle kanıtlı)`,
    ...list.map(x => `${x.dir === "C" ? "🟢" : "🔴"} ${x.sym} ${x.dir === "C" ? "CALL" : "PUT"} AL — ~${f2(x.S)} · Stop ${f2(x.stop)} · ≤ ${EVX.H[k]} gün${x.why ? ` · ${x.why}` : ""}${x.contract ? `\n   ${x.contract}` : ""}`),
    `Kanıt: o gün S&P 2017+ ${s ? `${s.n} olay ort ${pc(s.y)} ↔ rastgele ${pc(s.c)}` : "—"} · gerçek opsiyon ${o ? `${o.n} işlem ort ${pc(o.y)} ↔ ${pc(o.c)}` : "—"}`].join("\n");
}
