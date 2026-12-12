// ✅ KANIT KARNESİ (#79, 2026-12-12): kapıdan geçen sinyallerin CANLI sonucu ↔ ölçüm beklentisi.
import { luck, winPost } from "./quant.mjs";
// Canlı ≥ 30 sonuç olunca: canlı ortalamanın %95 üst sınırı beklentinin altındaysa "⚠ bozuluyor" → mesaj başlığındaki ✅ kanıtlı otomatik "⚠ canlıda zayıflıyor" olur.
// Beklentiler 2017+ ölçümlerinden (research/rebound, hold, aniprof #74). Beklentisi olmayan (opsiyon gerçek fiyat) yalnız canlı değeri gösterir.
export const KANIT = {
  MIN_N: 30, Z: 1.96, FILE_KEY: "kanit", TRIALS: 30, V: 5,   // V: satır/beklenti tanımı sürümü (2 = o gün S&P beklentisi, #81 · 3 = kayıp otopsisi alanı, #86)
  ROWS: [
    { k: "donus", lab: "🔄 Dönüş CALL · hisse (≤ 10 gün)", book: "tb", m: t => t.src === "Dönüş", E: 0.0039, unit: "%", from: "o gün S&P ölçümü işlem başı (#79)" },
    { k: "tutus", lab: "📈 Momentum lideri · hisse − SPY (1–2 ay)", book: "tb", m: t => String(t.src || "").startsWith("Tutuş"), E: 0.0087, unit: "%", ex: true, from: "o gün S&P ölçümü aylık fazla getiri (#79)" },
    { k: "ani", lab: "⚡ Ani hareket hacimli − gölge (R)", book: "fast", E: 0, unit: "R", diff: true, from: "#74: hacimli > hacimsiz" },
    { k: "donusO", lab: "🔄 Dönüş CALL · opsiyon (gerçek fiyat)", book: "opt", m: o => o.src === "Dönüş", E: null, unit: "%", from: "ölçüm sürüyor (#79)" },
    { k: "tutusO", lab: "📈 Momentum lideri · opsiyon (gerçek fiyat)", book: "opt", m: o => o.src === "Tutuş", E: null, unit: "%", from: "ölçüm yok" },
  ],
};
export function stat(v) {
  const a = (v || []).filter(Number.isFinite), n = a.length; if (!n) return { n: 0, m: null, se: null };
  const m = a.reduce((s, x) => s + x, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : 0;
  return { n, m, se: n > 1 ? sd / Math.sqrt(n) : null };
}
// karar: ⏳ az · ⚠ bozuluyor (üst sınır < beklenti) · ▲ beklenti üstü (alt sınır > beklenti) · ✓ tutuyor · · beklenti yok
export function verdict(s, E, min = KANIT.MIN_N) {
  if (!s?.n || s.n < min || s.se == null) return "⏳";
  if (E == null) return "·";
  if (s.m + KANIT.Z * s.se < E) return "⚠";
  if (s.m - KANIT.Z * s.se > E) return "▲";
  return "✓";
}
const exOf = (t, spy) => { const a = spy?.get(t.d), b = spy?.get(t.end); return a > 0 && b > 0 ? t.ret - (b / a - 1) : null; };
// st: durum · fast: ani hareket fikirleri · spy: Map(tarih → kapanış)
// E: beklenti üzerine yazma (haftalık yeniden ölçümden: { donus: ort })
export function kanitRows(st, fast = [], spy = null, E = {}, trials = KANIT.TRIALS) {
  return KANIT.ROWS.map(R0 => { const R = E[R0.k] != null ? { ...R0, E: E[R0.k], from: "son haftalık ölçüm işlem başı" } : R0;
    let s, s2 = null;
    let xs = null;
    if (R.book === "tb") s = stat(xs = (st.tradeBook || []).filter(t => R.m(t) && t.res && t.res !== "YOK" && Number.isFinite(t.ret)).map(t => (R.ex ? exOf(t, spy) : t.ret)).filter(Number.isFinite));
    else if (R.book === "opt") s = stat(xs = (st.optKarne || []).filter(o => R.m(o) && o.res && Number.isFinite(o.rret)).map(o => o.rret));
    else { const done = (fast || []).filter(i => i.res && i.res !== "geçersiz" && Number.isFinite(i.r) && Number.isFinite(i.volX));
      const a = stat(done.filter(i => i.volX >= 2.26).map(i => i.r)), b = stat(done.filter(i => i.volX < 2.26).map(i => i.r));
      s = a.n && b.n ? { n: Math.min(a.n, b.n), m: a.m - b.m, se: a.se != null && b.se != null ? Math.hypot(a.se, b.se) : null } : { n: 0, m: null, se: null }; s2 = [a.n, b.n]; }
    const lk = xs ? luck(xs, trials) : null, wp = xs?.length ? winPost(xs.filter(x => x > 0).length, xs.length) : null;   // 🎲 #87 şans eşiği + Bayes kazanma olasılığı
    return { k: R.k, lab: R.lab, n: s.n, m: s.m, se: s.se, E: R.E, unit: R.unit, from: R.from, v: verdict(s, R.E), ...(s2 ? { nn: s2 } : {}), ...(lk ? { lk } : {}), ...(wp ? { wp } : {}) };
  });
}
const fv = (x, u) => (x == null ? "—" : u === "R" ? `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(2)}R` : `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(2)}`);
// 🎲 #87: şans eşiği (t ve deneme sayısına göre beklenen en iyi Sharpe) + Bayes kazanma olasılığı (± 1 sd)
export const lkTxt = r => (r.lk ? ` · şans eşiği ${r.lk.ok ? "✓ aşıldı" : "✗ aşılmadı"} (t ${r.lk.t}, Sharpe ${r.lk.sr} ↔ ${KANIT.TRIALS} denemenin şans tepesi ${r.lk.e})` : "") + (r.wp ? ` · kazanma %${Math.round(r.wp.m * 100)} ±${Math.round(r.wp.sd * 100)}` : "");
export function fmtKanit(rows) {
  if (!rows?.length) return null;
  return ["✅ KANIT KARNESİ · canlı sonuç ↔ ölçüm beklentisi (≥ 30 sonuçta karar)",
    ...rows.map(r => `${r.v} ${r.lab}: canlı ${fv(r.m, r.unit)} (${r.nn ? `${r.nn[0]} hacimli / ${r.nn[1]} gölge` : `${r.n} sonuç`})${r.se != null && r.n > 1 ? ` ± ${fv(KANIT.Z * r.se, r.unit).slice(1)}` : ""} · beklenti ${r.E == null ? r.from : `${fv(r.E, r.unit)} (${r.from})`}${lkTxt(r)}`),
    "⏳ az sonuç · ✓ tutuyor · ▲ beklentinin üstünde · ⚠ bozuluyor (başlıktaki ✅ kalkar)"].join("\n");
}
// haftalık yeniden ölçüm (abd_reb.json): dönüş CALL hâlâ geçiyor mu — null = sonuç yok (dokunma)
export const rebOk = R => (!R?.C?.base ? null : R.C.base.p != null && R.C.base.p <= 0.05 && R.C.base.t3 === true);
export const measTag = (txt, ok) => (txt && ok === false ? txt.replace(/(✅ kanıtlı|ℹ )[^\n]*/, "ℹ haftalık yeniden ölçümde geçmedi") : txt);
export const kanitBad = st => new Set((st.kanit?.rows || []).filter(r => r.v === "⚠").map(r => r.k));
// mesaj başlığı: bozulan sinyalde ✅ kanıtlı → ⚠ canlıda zayıflıyor
export const kanitTag = (txt, st, k) => (txt && kanitBad(st).has(k) ? txt.replace(/(✅ kanıtlı|ℹ )[^\n]*/, "⚠ canlıda zayıflıyor (kanıt karnesi)") : txt);
