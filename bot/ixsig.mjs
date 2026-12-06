// 🦾 ENDEKS / METAL BOT SİNYALİ — canlı (motorun günlük sinyali, günde bir) + geriye dönük karne (research/ixsig.mjs, haftalık)
// Site: endeks grafiğinin altında. Ölçülmemiş yön "ℹ bilgi" olarak gösterilir (önce ölç sonra aç). Yalnız ALIM: SAT = PUT alımı yönü.
import { fetchDaily } from "../data/yahoo.mjs";
import { analyze, getMomCuts, setMomCuts } from "../spot/scan.mjs";

export const IXSIG_FILE = "abd_ixsig.json";
export const IXSIG = { SPLIT: "2020-01-01", MIN_N: 10,
  SYMS: [["SPX", "^GSPC", "S&P 500"], ["NDX", "^NDX", "NASDAQ 100"], ["RUT", "^RUT", "RUSSELL 2000"], ["XAU", "GC=F", "XAUUSD"], ["XAG", "SI=F", "XAGUSD"]] };

const avg = xs => (xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(4) : null);
// Karne: hepsi + eğitim/test · taban = aynı dönemde her gün pasif tutuş (25 iş günü) · ölçülmüş = iki dönemde de ≥ MIN_N işlem, ortalama > 0 ve > taban
export function ixAgg(T, B = [], split = IXSIG.SPLIT) {
  const r = T.map(t => t.ret), tr = T.filter(t => t.d < split).map(t => t.ret), te = T.filter(t => t.d >= split).map(t => t.ret);
  const btr = avg(B.filter(x => x.d < split).map(x => x.f)), bte = avg(B.filter(x => x.d >= split).map(x => x.f));
  return { n: r.length, win: r.length ? +(r.filter(x => x > 0).length / r.length).toFixed(3) : null, avg: avg(r),
    tr: { n: tr.length, avg: avg(tr), base: btr }, te: { n: te.length, avg: avg(te), base: bte },
    pass: tr.length >= IXSIG.MIN_N && te.length >= IXSIG.MIN_N && avg(tr) > 0 && avg(te) > 0 && avg(tr) > (btr ?? 0) && avg(te) > (bte ?? 0) };
}
// Canlı sinyal (günlük mum): AL / SAT / NÖTR + güven, stop, hedef, haftalık trend
export async function ixSignals() {
  const out = {}, D = {}, mc = getMomCuts();
  for (const [k, y] of IXSIG.SYMS) D[k] = await fetchDaily(y).catch(() => []);
  setMomCuts(null);                                                          // hisse momentum seçimi endekse uygulanmaz → geriye dönük ölçümle aynı seviyeler
  try { for (const [k, y] of IXSIG.SYMS) { if ((D[k] || []).length < 60) continue; const a = await analyze(y, { daily: D[k] }).catch(() => null);
    if (a?.price > 0) out[k] = { sig: a.engSignal, conf: a.confidence ?? null, px: +a.price.toFixed(2), st: a.stopLoss ?? null, tg: a.target1 ?? null, htf: a.htf || null }; } }
  finally { setMomCuts(mc); }
  return out;
}
