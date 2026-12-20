// 📐 ATR ÖLÇÜMÜ (#104): motorun ATR'si (core/engine.mjs calcATR, 14 günlük BASİT ortalama) ↔ TradingView ATR (Wilder, RMA).
// Stop/hedef/Supertrend bu ATR'den çıkar → iki tanımın son 250 günlük farkı ölçülür. Karar kuralı (önceden yazılı):
// |fark| medyanı < %5 ve 90. yüzdelik < %15 → değişiklik stopları anlamlı oynatmaz, motor tanımı korunur (TV farkı bilinen fark olarak kalır).
// Çalıştır: node tools/atr-olc.mjs [SEMBOL ...]
import { enrichData } from "../core/engine.mjs";
import { fetchDaily } from "../data/yahoo.mjs";
const S = process.argv.slice(2).length ? process.argv.slice(2) : ["AAPL", "MSFT", "NVDA", "AMZN", "META", "GOOGL", "TSLA", "JPM", "XOM", "LLY", "WMT", "V", "AVGO", "AMD", "NFLX", "COST", "UNH", "HD", "PG", "MRK", "CRM", "ORCL", "PLTR", "MSTR", "SMCI", "COIN", "UBER", "BA", "CAT", "GE"];
export function wilder(r, n = 14) {
  const o = new Array(r.length).fill(null); let a = null, s = 0;
  for (let i = 1; i < r.length; i++) {
    const t = Math.max(r[i].high - r[i].low, Math.abs(r[i].high - r[i - 1].close), Math.abs(r[i].low - r[i - 1].close));
    if (i <= n) { s += t; if (i === n) { a = s / n; o[i] = a; } continue; }
    a = (a * (n - 1) + t) / n; o[i] = a;
  }
  return o;
}
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
if (import.meta.url === `file://${process.argv[1]}`) {
  const all = [], son = [];
  for (const s of S) {
    const r = await fetchDaily(s).catch(() => []); if (r.length < 300) { console.log(s, "veri yok"); continue; }
    const e = enrichData(r), w = wilder(r);
    for (let i = r.length - 250; i < r.length; i++) if (e[i]?.atr > 0 && w[i] > 0) all.push(Math.abs(e[i].atr / w[i] - 1));
    if (e.at(-1)?.atr > 0) son.push([s, e.at(-1).atr / w.at(-1) - 1]);
  }
  const med = q(all, 0.5), p90 = q(all, 0.9);
  console.log(`${son.length} hisse · ${all.length} gün · |basit/Wilder − 1| medyan %${(med * 100).toFixed(1)} · 90. yüzdelik %${(p90 * 100).toFixed(1)} · en büyük %${(q(all, 0.999) * 100).toFixed(1)}`);
  console.log("son gün en büyük 5:", son.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5).map(([s, d]) => `${s} ${d > 0 ? "+" : ""}${(d * 100).toFixed(1)}%`).join(" · "));
  console.log(med < 0.05 && p90 < 0.15 ? "✓ KARAR: fark küçük, motor ATR'si korunur" : "✗ KARAR: fark büyük — Wilder'a geçiş simülatörde stop sonucu ile ölçülmeli");
}
