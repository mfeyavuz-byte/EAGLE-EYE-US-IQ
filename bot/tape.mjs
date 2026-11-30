// 📜 KAYAN ŞERİT (sitenin üstü, BIST tarafındaki gibi): SPY, QQQ, GLD, SLV + piyasanın en hacimli 100 hissesi, canlı fiyat ve günlük %.
// Yayıncı (fast.mjs) her panel yayınında Alpaca anlık fiyatlarından üretir. Yalnız piyasa verisi.
export const TAPE_ETF = ["SPY", "QQQ", "GLD", "SLV"];
export const tapeSyms = (U, n = 100) => [...TAPE_ETF, ...Object.entries(U?.meta || {}).filter(([s, m]) => m?.dv > 0 && !TAPE_ETF.includes(s))
  .sort((a, b) => b[1].dv - a[1].dv).slice(0, n).map(([s]) => s)];
// live: liveQuotes sonucu { SYM: { price, prev } } → [{ s, p, c }] (sıra korunur, fiyatı olmayan atlanır)
export const buildTape = (syms, live) => syms.filter(s => live?.[s]?.price > 0)
  .map(s => ({ s, p: live[s].price, c: live[s].prev > 0 ? +(live[s].price / live[s].prev - 1).toFixed(4) : null }));
