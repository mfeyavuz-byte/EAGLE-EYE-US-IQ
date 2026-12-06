// 🦾 ENDEKS / METAL BOT SİNYALİ — canlı (motorun günlük sinyali, günde bir) + geriye dönük karne (research/ixsig.mjs, haftalık)
// Site: endeks grafiğinin altında. Ölçülmemiş yön "ℹ bilgi" olarak gösterilir (önce ölç sonra aç). Yalnız ALIM: SAT = PUT alımı yönü.
import { fetchDaily } from "../data/yahoo.mjs";
import { analyze, getMomCuts, setMomCuts } from "../spot/scan.mjs";
import { sampleP95 } from "./gate.mjs";

export const IXSIG_FILE = "abd_ixsig.json";
export const IXSIG = { SPLIT: "2020-01-01", MIN_N: 10,
  SYMS: [["SPX", "^GSPC", "S&P 500"], ["NDX", "^NDX", "NASDAQ 100"], ["RUT", "^RUT", "RUSSELL 2000"], ["XAU", "GC=F", "XAUUSD"], ["XAG", "SI=F", "XAGUSD"]] };

const avg = xs => (xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(4) : null);
// Karne: hepsi + eğitim/test · taban = aynı dönemde her gün pasif tutuş (25 iş günü) · ölçülmüş = iki dönemde de ≥ MIN_N işlem, ortalama > 0 ve > taban
// + plasebo: aynı sayıda RASTGELE günün pasif getirisinin %95'lik değerini aşmalı (pl)
export function ixAgg(T, B = [], split = IXSIG.SPLIT) {
  const r = T.map(t => t.ret), tr = T.filter(t => t.d < split).map(t => t.ret), te = T.filter(t => t.d >= split).map(t => t.ret);
  const btr = avg(B.filter(x => x.d < split).map(x => x.f)), bte = avg(B.filter(x => x.d >= split).map(x => x.f));
  const pl = sampleP95(B.map(x => x.f), r.length);
  return { n: r.length, win: r.length ? +(r.filter(x => x > 0).length / r.length).toFixed(3) : null, avg: avg(r), pl,
    tr: { n: tr.length, avg: avg(tr), base: btr }, te: { n: te.length, avg: avg(te), base: bte },
    pass: tr.length >= IXSIG.MIN_N && te.length >= IXSIG.MIN_N && avg(tr) > 0 && avg(te) > 0 && avg(tr) > (btr ?? 0) && avg(te) > (bte ?? 0) && pl != null && avg(r) > pl };   // plasebo ölçülemezse kanıt yetersiz → geçmez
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
// Ölçülmüş karne seçimi: AL'de haftalık trend yukarıysa trend filtreli varyant (ALt) · SAT endekste yalnız bilgi (karne gösterilir)
export const ixSide = (s, b) => (s?.sig === "AL" ? (s.htf === "YUKARI" && b?.ALt ? b.ALt : b?.AL) : s?.sig === "SAT" ? b?.SAT : null);
// Telegram /endeks ve haftalık özet: canlı sinyal + geriye dönük karne (site ile aynı)
export function fmtIxSig(M, short = false) {
  const S = M?.ixsig; if (!S?.s) return short ? null : "🦾 Endeks / metal bot sinyali henüz hesaplanmadı (günde bir).";
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), H = { YUKARI: "yukarı", ASAGI: "aşağı", YAN: "yatay" };
  const L = IXSIG.SYMS.map(([k, , lab]) => { const s = S.s[k]; if (!s) return null; const sd = ixSide(s, S.bt?.s?.[k]);
    return `${s.sig === "AL" ? "🟢" : s.sig === "SAT" ? "🔴" : "⚪"} ${lab}: ${s.sig === "NÖTR" ? "Nötr" : s.sig}${s.conf ? ` (güven ${s.conf})` : ""} · trend ${H[s.htf] || "—"}` +
      (s.sig !== "NÖTR" && !short ? ` · ${s.sig === "AL" ? "CALL" : "PUT"} alımı yönü · stop ${s.st} · hedef ${s.tg}` : "") +
      (sd?.n ? ` · geçmiş ${sd.n} işlem ort ${p(sd.avg)} ↔ pasif ${p(sd.te?.base)} ${sd.pass ? "✅" : "ℹ"}` : ""); }).filter(Boolean);
  const W = M?.breadth, E = M?.vk?.bf?.ew, ew = W?.p != null && !short ? `🛡️ Piyasa genişliği: hisselerin yüzde ${Math.round(W.p * 100)} kadarı 50g ortalama üstünde${W.near ? " · SPY tepeye yakın" : ""}${W.ew ? ` · ⚠ erken uyarı (uyumsuzluk) ${E?.live ? "✅ ölçülmüş" : "ℹ bilgi"}` : ""}` : null;
  return [short ? "🦾 Endeks / metal sinyalleri" : "🦾 ENDEKS / METAL BOT SİNYALİ (günlük · 25 iş günü · yalnız ALIM)", ...L, ...(ew ? [ew] : []),
    ...(short ? [] : ["✅ ölçülmüş (2008–2019 ve 2020 sonrası kârlı + pasif tutuştan iyi + rastgele günlerin %95'inden iyi) · ℹ bilgi"])].join("\n");
}
