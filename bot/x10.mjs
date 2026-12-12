// 🚀 10X UZUN VADE TUTUŞ (#81, kullanıcı 12-12: "küçük hisseleri opsiyonsuz portföyde tut, aralarından %10.000 yapan çıkabilir — trade mantığı işlesin")
// Weinstein aşama mantığı, HAFTALIK kapanış: 30 hafta ortalaması üstü + yükselen → 🟢 TUT · üstüne 52 hafta tepesine ≤ %3 → 🚀 EKLE (kırılım)
// altı + düşen → 🔴 YARIYA İN (#83: 1187 küçük hisse 2017+ ölçümünde tam çıkıştan ve al-tuttan dengeli) · arası → 🟠 DİKKAT. Kazananı bırakır, kaybedeni keser. ℹ bilgi: research/x10hold.mjs ölçümü bitene kadar kanıt değil.
export const X10H = { MA: 30, SLOPE_W: 4, HH_W: 52, HH_TOL: 0.03 };
const wk = ts => { const t = new Date(ts); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
// günlük → haftalık kapanış (haftanın son işlem günü)
export function weekly(rows) { const W = []; for (const b of rows || []) { if (!(b.close > 0)) continue; const k = wk(b.ts); if (W.length && W.at(-1).w === k) W[W.length - 1] = { w: k, close: b.close, ts: b.ts }; else W.push({ w: k, close: b.close, ts: b.ts }); } return W; }
const sma = (c, i, n) => (i >= n - 1 ? c.slice(i - n + 1, i + 1).reduce((s, x) => s + x, 0) / n : null);
// haftalık kapanış dizisinde i. haftanın durumu
export function ltAt(c, i) {
  const m = sma(c, i, X10H.MA), m0 = sma(c, i - X10H.SLOPE_W, X10H.MA); if (m == null || m0 == null) return null;
  const up = m >= m0, x = c[i], hh = Math.max(...c.slice(Math.max(0, i - X10H.HH_W + 1), i + 1));
  const k = x > m && up ? (x >= hh * (1 - X10H.HH_TOL) ? "EKLE" : "TUT") : x < m && !up ? "AZALT" : "DIKKAT";
  return { k, ma: +m.toFixed(2), d: +(x / m - 1).toFixed(4) };
}
export const ltState = rows => { const W = weekly(rows), c = W.map(w => w.close); return c.length ? ltAt(c, c.length - 1) : null; };
export const LT_LAB = { EKLE: "🚀 EKLE (52h tepe kırılımı)", TUT: "🟢 TUT", DIKKAT: "🟠 DİKKAT", AZALT: "🔴 YARIYA İN (30h ort. altı, düşen)" };
