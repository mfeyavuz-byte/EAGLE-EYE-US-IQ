// Grafik geçmişi — ortak (araştırma yazar, site aynı kuralla okur). Site tarafı aynı bucketOf'u kullanır (panel/index.html).
export const HIST_BUCKETS = 32;
// Son tamamlanan seans günü (22:00 UTC sonrası; hafta sonu → Cuma). Grafik geçmişi bu günden eskiyse yeniden yazılır.
export function histDue(now = Date.now()) {
  let t = new Date(now - 22 * 3600e3);
  while (t.getUTCDay() === 0 || t.getUTCDay() === 6) t = new Date(t - 864e5);
  return t.toISOString().slice(0, 10);
}
// Sembol → parça (basit, kararlı karma; sitede birebir aynısı var)
export function bucketOf(sym) { let h = 0; for (const ch of String(sym)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % HIST_BUCKETS; }
const day = ts => Math.floor(ts / 864e5), r = x => (x >= 100 ? Math.round(x * 10) / 10 : x >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1e4) / 1e4);
// rows: günlük mumlar (eskiden yeniye) → { t0, dt, c }: 5 yıldan eski AYLIK son kapanış, son 5 yıl HAFTALIK, son 6 ay GÜNLÜK
export function encodeHist(rows, now = Date.now()) {
  const d6 = day(now) - 183, d5y = day(now) - 5 * 365, pts = [];
  let lastKey = null;
  for (const b of rows) {
    const d = day(b.ts), dt = new Date(b.ts);
    const key = d >= d6 ? `d${d}` : d >= d5y ? `w${Math.floor((d + 3) / 7)}` : `m${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
    if (key === lastKey) pts[pts.length - 1] = [d, b.close]; else pts.push([d, b.close]);   // dönemin SON kapanışı
    lastKey = key;
  }
  if (!pts.length) return null;
  return { t0: pts[0][0], dt: pts.slice(1).map((p, i) => p[0] - pts[i][0]), c: pts.map(p => r(p[1])) };
}
export function decodeHist(h) {
  if (!h?.c?.length) return [];
  const out = [{ t: h.t0 * 864e5, c: h.c[0] }];
  let d = h.t0;
  for (let i = 0; i < h.dt.length; i++) { d += h.dt[i]; out.push({ t: d * 864e5, c: h.c[i + 1] }); }
  return out;
}
