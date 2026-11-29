// 📊 TRADE PORTFÖYÜ — bot "AL" verdiği hisseleri vadesine göre sanal olarak tutar ve sonucunu ölçer (siteye + /trade).
// Vadeler: gün içi (1 g) · 1–3 gün (≤ 5 g) · haftalık (≤ 10 g) · aylık (≤ 25 g) · 3 aylık (≤ 65 g). Hedef/stop varsa önce gelen;
// yoksa vade sonu kapanışı. Getiri hisse üzerinden (yön C = artış kazanç, P = düşüş kazanç).
export const HZ = { intra: { lab: "Gün içi", days: 1 }, d3: { lab: "1–3 gün", days: 5 }, w: { lab: "Haftalık", days: 10 }, m: { lab: "Aylık", days: 25 }, q: { lab: "3 aylık", days: 65 } };
export const HZ_ORDER = ["intra", "d3", "w", "m", "q"];
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);

export function addTrade(book, t) {
  if (!t?.sym || !(t.entry > 0) || !HZ[t.hz]) return false;
  if (book.some(b => b.sym === t.sym && b.hz === t.hz && !b.res)) return false;           // aynı vadede açık olan tekrar eklenmez
  book.push({ dir: "C", ...t, res: null });
  if (book.length > 600) book.splice(0, book.length - 600);
  return true;
}
// rows: günlük mumlar · today: bugünün mumu tamamlanmadıysa sayılmaz
export function settleTrade(t, rows, today) {
  if (t.res) return false;
  const j = rows.findIndex(r => dayOf(r.ts) >= t.d);
  if (j < 0) return false;
  const up = t.dir !== "P", lim = HZ[t.hz].days, sgn = up ? 1 : -1;
  if (t.trig) {                                                                             // tetik fiyatlı plan (açılış öncesi): giriş görülmediyse işlem yok sayılır
    const x = rows[j];
    if (!(up ? x.high >= t.entry : x.low <= t.entry)) { if (dayOf(x.ts) >= today) return false; t.res = "YOK"; t.ret = null; t.end = dayOf(x.ts); return true; }
  }
  for (let k = j + (t.hz === "intra" ? 0 : 1), n = 0; k < rows.length; k++, n++) {
    if (dayOf(rows[k].ts) >= today && t.hz !== "intra") break;
    const x = rows[k], hs = t.stop && (up ? x.low <= t.stop : x.high >= t.stop), ht = t.target && (up ? x.high >= t.target : x.low <= t.target);
    if (hs) { t.res = "STOP"; t.ret = +(sgn * (t.stop / t.entry - 1)).toFixed(4); t.end = dayOf(x.ts); return true; }
    if (ht) { t.res = "HEDEF"; t.ret = +(sgn * (t.target / t.entry - 1)).toFixed(4); t.end = dayOf(x.ts); return true; }
    if (n + 1 >= lim) { if (t.hz === "intra" && dayOf(x.ts) >= today) return false; t.res = "SÜRE"; t.ret = +(sgn * (x.close / t.entry - 1)).toFixed(4); t.end = dayOf(x.ts); return true; }
  }
  return false;
}
// Site için özet: vade başına açıklar (güncel getiri) + kapananların istatistiği (son 90 gün)
export function tradeSummary(book, priceOf, now = Date.now()) {
  const out = {};
  for (const k of HZ_ORDER) {
    const a = book.filter(t => t.hz === k), open = a.filter(t => !t.res), done = a.filter(t => t.res && t.res !== "YOK" && Date.parse(t.d) >= now - 90 * 864e5);
    out[k] = { lab: HZ[k].lab,
      open: open.slice(-12).reverse().map(t => { const px = priceOf(t.sym); return { sym: t.sym, dir: t.dir, src: t.src, d: t.d, entry: t.entry, target: t.target ?? null, stop: t.stop ?? null, px: px ?? null, ret: px > 0 ? +((t.dir === "P" ? -1 : 1) * (px / t.entry - 1)).toFixed(4) : null }; }),
      n: done.length, win: done.length ? +(done.filter(t => t.ret > 0).length / done.length).toFixed(3) : null, avg: done.length ? +(done.reduce((s, t) => s + t.ret, 0) / done.length).toFixed(4) : null,
      last: done.slice(-5).reverse().map(t => ({ sym: t.sym, d: t.d, res: t.res, ret: t.ret })) };
  }
  return out;
}
export function fmtTrades(sum) {
  const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`, L = ["📊 TRADE PORTFÖYÜ (vadeye göre, son 90 gün)"];
  for (const k of HZ_ORDER) { const s = sum[k]; L.push(`${s.lab}: açık ${s.open.length}${s.n ? ` · kapanan ${s.n} · kazanan %${Math.round(s.win * 100)} · ort ${P(s.avg)}` : " · henüz kapanan yok"}`); }
  return L.join("\n");
}
