// 📐 GÖSTERGE DENETİMİ (BIST'ten, 2026-12-07): motorun (core/engine.mjs enrichData) son gün göstergelerini TradingView tarayıcısıyla kıyaslar.
// Çalıştır: node tools/indcheck.mjs [NASDAQ:AAPL NYSE:JPM ...]  → fark %1'i aşan gösterge ✗ · son mum farklıysa (seans içi) kıyas atlanır.
// Bilinen farklar (ölçülerek bırakılan, BIST ile aynı motor): Stoch RSI %K=1, ATR basit ortalama (TV Wilder), MFI hacim kaynağı.
import { enrichData } from "../core/engine.mjs";
import { fetchDaily } from "../data/yahoo.mjs";
const S = process.argv.slice(2).length ? process.argv.slice(2) : ["NASDAQ:AAPL", "NASDAQ:MSFT", "NASDAQ:NVDA", "NASDAQ:AMZN", "NASDAQ:META", "NYSE:JPM", "NYSE:XOM", "NYSE:LLY", "NASDAQ:WMT", "NYSE:V"];
const M = [["rsi", "RSI"], ["macdLine", "MACD.macd"], ["macdSig", "MACD.signal"], ["adx", "ADX"], ["bbU", "BB.upper"], ["ma50", "SMA50"], ["ma200", "SMA200"], ["mfi", "MoneyFlow"], ["atr", "ATR"], ["stochRsi", "Stoch.RSI.K"]];
const tv = await fetch("https://scanner.tradingview.com/america/scan", { method: "POST", body: JSON.stringify({ columns: ["close", ...M.map(m => m[1])], symbols: { tickers: S } }) }).then(r => r.json()).catch(() => ({}));
const T = Object.fromEntries((tv.data || []).map(r => [r.s, r.d]));
let bad = 0, cmp = 0;
for (const s of S) {
  const sym = s.split(":").pop(), L = enrichData(await fetchDaily(sym).catch(() => [])).at(-1), t = T[s];
  if (!t || !L) { console.log(sym, "veri yok"); continue; }
  if (Math.abs(L.close / t[0] - 1) > 0.002) { console.log(`${sym}: son mum farklı (motor ${L.close} · TV ${t[0]}) — seans içi gecikme, kıyas atlandı`); continue; }
  cmp++;
  const out = M.map(([k], i) => { const a = L[k], b = t[i + 1]; if (a == null || b == null) return `${k} –`; const d = Math.abs(a - b) / (Math.abs(b) || 1), ok = d <= 0.01 || Math.abs(a - b) < 0.02;
    if (!ok && !["atr", "stochRsi", "mfi"].includes(k)) bad++; return `${ok ? "✓" : "✗"}${k} ${(+a).toFixed(2)}/${(+b).toFixed(2)}`; });
  console.log(sym.padEnd(6), out.join(" · "));
}
console.log(!cmp ? "\n⚠ kıyaslanan hisse yok (TradingView yanıtı / seans içi)" : bad ? `\n✗ ${bad} beklenmeyen fark (${cmp} hisse)` : `\n✓ ${cmp} hisse: RSI · MACD · sinyal · ADX · Bollinger · SMA50/200 TradingView ile aynı`);
process.exit(bad || !cmp ? 1 : 0);
