// 🎯 OPSİYON KARNESİ — opsiyon fikirlerinin OPSİYON üzerinden sonucu (hisse değil): zaman kaybı (theta) ve vade dahil.
// Fikir anındaki kontrat (K, vade, prim, örtük oynaklık) saklanır; çıkış günü değer Black-Scholes ile, GİRİŞTEKİ oynaklıkla
// hesaplanır (oynaklık değişimi bilinmez → tahmin; gerçek dolum değil, karşılaştırma ölçüsü).
// Çıkış: hissede stop / hedef (önce gelen) ya da tutma süresi sonu. Tutma: swing 15 işlem günü, uzun 30 işlem günü (vadeden önce).
// Öğrenme: kaynak başına (Dönüş, Tutuş, Formasyon…) son 90 gün sonucu → motor iyi kaynağı öne alır, kötüsünü durdurur.
import { bs } from "../options/bs.mjs";

export const OB = { HOLD: { swing: 15, long: 30 }, MAX: 500, LEARN_N: 8, PAUSE_N: 12, PAUSE_AVG: -0.15, PAUSE_WIN: 0.35 };
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);
const yrs = (a, b) => Math.max(0, (Date.parse(b + "T21:00:00Z") - Date.parse(a + "T21:00:00Z")) / (365 * 864e5));

export function addOpt(book, o) {
  if (!o?.sym || !(o.K > 0) || !(o.prem > 0) || !(o.iv > 0) || !o.exp || !OB.HOLD[o.hz]) return false;
  if (book.some(b => b.sym === o.sym && b.hz === o.hz && b.dir === o.dir && !b.res)) return false;
  book.push({ src: o.src || "?", hz: o.hz, sym: o.sym, dir: o.dir === "P" ? "P" : "C", d: o.d, S: o.S, K: o.K, exp: o.exp, prem: o.prem, iv: o.iv, target: o.target ?? null, stop: o.stop ?? null, res: null });
  if (book.length > OB.MAX) book.splice(0, book.length - OB.MAX);
  return true;
}
// Opsiyon değeri (çıkış günü, hisse fiyatı Sx): kalan vadeyle BS; vade geçtiyse içsel değer
export const optVal = (o, Sx, day, r = 0.04) => bs(o.dir, Sx, o.K, yrs(day, o.exp), r, 0, o.iv).price;

// rows: günlük mumlar. Bugünün (bitmemiş) mumu sayılmaz.
export function settleOpt(o, rows, today, r = 0.04) {
  if (o.res) return false;
  const j = rows.findIndex(x => dayOf(x.ts) >= o.d);
  if (j < 0) return false;
  const up = o.dir !== "P", lim = OB.HOLD[o.hz];
  for (let k = j + 1, n = 1; k < rows.length; k++, n++) {
    const x = rows[k], day = dayOf(x.ts);
    if (day >= today) break;
    const hs = o.stop && (up ? x.low <= o.stop : x.high >= o.stop), ht = o.target && (up ? x.high >= o.target : x.low <= o.target);
    const done = (res, Sx) => { o.res = res; o.end = day; o.Sx = +Sx.toFixed(2); o.ret = +(optVal(o, Sx, day, r) / o.prem - 1).toFixed(4); return true; };
    if (hs) return done("STOP", o.stop);
    if (ht) return done("HEDEF", o.target);
    if (n >= lim || day >= o.exp) return done("SÜRE", x.close);
  }
  return false;
}
// Son 90 gün: vade başına ve kaynak başına { n, win, avg }
export function optStats(book, now = Date.now()) {
  const done = book.filter(o => o.res && o.ret != null && Date.parse(o.d) >= now - 90 * 864e5), agg = xs => (xs.length ? { n: xs.length, win: +(xs.filter(o => o.ret > 0).length / xs.length).toFixed(3), avg: +(xs.reduce((s, o) => s + o.ret, 0) / xs.length).toFixed(4) } : { n: 0, win: null, avg: null });
  const by = k => Object.fromEntries([...new Set(done.map(o => o[k]))].map(v => [v, agg(done.filter(o => o[k] === v))]));
  return { all: agg(done), hz: by("hz"), src: by("src"), open: book.filter(o => !o.res).length, last: done.slice(-6).reverse().map(o => ({ sym: o.sym, dir: o.dir, src: o.src, res: o.res, ret: o.ret })) };
}
// Öğrenme: kaynağın ölçülmüş sonucu → puan katkısı (yeterli örnek yoksa 0) · çok kötüyse "durdur"
export function learnAdj(st) {
  if (!st || st.n < OB.LEARN_N) return { adj: 0, pause: false };
  const pause = st.n >= OB.PAUSE_N && st.avg <= OB.PAUSE_AVG && st.win <= OB.PAUSE_WIN;
  return { adj: +((st.win - 0.5) + Math.max(-0.5, Math.min(0.5, st.avg))).toFixed(3), pause };
}
export function fmtOptKarne(s) {
  const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(0)}`;
  if (!s.all.n) return `🎯 OPSİYON KARNESİ (opsiyon üzerinden, son 90 gün): henüz kapanan yok · açık ${s.open}`;
  return [`🎯 OPSİYON KARNESİ (opsiyon üzerinden, son 90 gün) · ${s.all.n} fikir · kazanan %${Math.round(s.all.win * 100)} · ort ${P(s.all.avg)} · açık ${s.open}`,
    ...Object.entries(s.src).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${k}: ${v.n} · kazanan %${Math.round(v.win * 100)} · ort ${P(v.avg)}${learnAdj(v).pause ? " · ⏸ durduruldu" : ""}`)].join("\n");
}
