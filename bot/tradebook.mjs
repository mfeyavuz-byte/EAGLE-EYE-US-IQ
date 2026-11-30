// 📊 TRADE PORTFÖYÜ — bot "AL" verdiği hisseleri vadesine göre sanal olarak tutar ve sonucunu ölçer (siteye + /trade).
// Vadeler: gün içi (1 g) · 1–3 gün (≤ 5 g) · haftalık (≤ 10 g) · aylık (≤ 25 g) · 3 aylık (≤ 65 g). Hedef/stop varsa önce gelen;
// yoksa vade sonu kapanışı. Getiri hisse üzerinden (yön C = artış kazanç, P = düşüş kazanç).
export const HZ = { intra: { lab: "Gün içi", days: 1 }, d3: { lab: "1–3 gün", days: 5 }, w: { lab: "Haftalık", days: 10 }, m: { lab: "Aylık", days: 25 }, q: { lab: "3 aylık", days: 65 } };
export const HZ_ORDER = ["intra", "d3", "w", "m", "q"];
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);

export function addTrade(book, t) {
  if (t && t.stop != null && t.entry > 0 && (t.dir === "P" ? t.stop <= t.entry : t.stop >= t.entry)) t = { ...t, stop: null };   // yanlış taraftaki stop yok sayılır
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
  const up = t.dir !== "P";
  if (t.trig) {                                                                             // tetik fiyatlı plan (açılış öncesi): giriş görülmediyse işlem yok sayılır
    const x = rows[j];
    if (!(up ? x.high >= t.entry : x.low <= t.entry)) { if (dayOf(x.ts) >= today) return false; t.res = "YOK"; t.ret = null; t.end = dayOf(x.ts); return true; }
  }
  const o1 = sim(t, rows, j, today, false);
  if (!o1) return false;
  Object.assign(t, o1);
  const o2 = t.stop ? sim(t, rows, j, today, true) : null;                                  // ölçülen çıkış kuralı: 1R'de yarısını kapat, kalanında stop girişe
  t.ret2 = o2 ? o2.ret : t.ret;
  return true;
}
// Tek geçiş: scale=true → +1R'de yarı kâr al, ertesi günden itibaren stop = giriş (başa baş)
function sim(t, rows, j, today, scale) {
  const up = t.dir !== "P", lim = HZ[t.hz].days, sgn = up ? 1 : -1, R = t.stop ? Math.abs(t.entry - t.stop) : 0, h1 = up ? t.entry + R : t.entry - R;
  const r = px => sgn * (px / t.entry - 1);
  let half = false, stop = t.stop, halfNext = false;
  const fin = (res, px, x) => ({ res, ret: +(half ? 0.5 * r(h1) + 0.5 * r(px) : r(px)).toFixed(4), end: dayOf(x.ts) });
  for (let k = j + (t.hz === "intra" ? 0 : 1), n = 0; k < rows.length; k++, n++) {
    if (dayOf(rows[k].ts) >= today && t.hz !== "intra") break;
    if (halfNext) { stop = t.entry; halfNext = false; }
    const x = rows[k], hs = stop && (up ? x.low <= stop : x.high >= stop), ht = t.target && (up ? x.high >= t.target : x.low <= t.target);
    if (hs) return fin("STOP", stop, x);
    if (scale && !half && R > 0 && (up ? x.high >= h1 : x.low <= h1) && !(t.target && (up ? h1 >= t.target : h1 <= t.target))) { half = true; halfNext = true; }
    if (ht) return fin("HEDEF", t.target, x);
    if (n + 1 >= lim) { if (t.hz === "intra" && dayOf(x.ts) >= today) return null; return fin("SÜRE", x.close, x); }
  }
  return null;
}
// Site için özet: vade başına açıklar (güncel getiri) + kapananların istatistiği (son 90 gün)
export function tradeSummary(book, priceOf, now = Date.now()) {
  const out = {};
  for (const k of HZ_ORDER) {
    const a = book.filter(t => t.hz === k), open = a.filter(t => !t.res), done = a.filter(t => t.res && t.res !== "YOK" && Date.parse(t.d) >= now - 90 * 864e5);
    out[k] = { lab: HZ[k].lab,
      open: open.slice(-12).reverse().map(t => { const px = priceOf(t.sym); return { sym: t.sym, dir: t.dir, src: t.src, d: t.d, entry: t.entry, target: t.target ?? null, stop: t.stop ?? null, px: px ?? null, ret: px > 0 ? +((t.dir === "P" ? -1 : 1) * (px / t.entry - 1)).toFixed(4) : null }; }),
      avg2: done.length ? +(done.reduce((s, t) => s + (t.ret2 ?? t.ret), 0) / done.length).toFixed(4) : null,
      n: done.length, win: done.length ? +(done.filter(t => t.ret > 0).length / done.length).toFixed(3) : null, avg: done.length ? +(done.reduce((s, t) => s + t.ret, 0) / done.length).toFixed(4) : null,
      last: done.slice(-5).reverse().map(t => ({ sym: t.sym, d: t.d, res: t.res, ret: t.ret })) };
  }
  // Getiri eğrisi: kapanan tüm işlemler (eşit tutar) — kapanış gününe göre kümülatif toplam (% puan)
  let cum = 0; const all = book.filter(t => t.res && t.res !== "YOK" && t.ret != null && t.end).sort((a, b) => (a.end < b.end ? -1 : 1));
  out.curve = all.map(t => [t.end, +(cum += t.ret).toFixed(4)]).filter((p, i, A) => i === A.length - 1 || A[i + 1][0] !== p[0]).slice(-120);
  return out;
}
export function fmtTrades(sum) {
  const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`, L = ["📊 TRADE PORTFÖYÜ (vadeye göre, son 90 gün)"];
  for (const k of HZ_ORDER) { const s = sum[k]; L.push(`${s.lab}: açık ${s.open.length}${s.n ? ` · kapanan ${s.n} · kazanan %${Math.round(s.win * 100)} · ort ${P(s.avg)}${s.avg2 != null && s.avg2 !== s.avg ? ` (1R'de yarı çıkış: ${P(s.avg2)})` : ""}` : " · henüz kapanan yok"}`); }
  return L.join("\n");
}
