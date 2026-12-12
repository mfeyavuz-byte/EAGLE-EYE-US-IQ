// 🚀 10X UZUN VADE TUTUŞ ÖLÇÜMÜ (#81–#82, salt ölçüm): küçük hisselerde tutuş kuralları ↔ al-tut, 2017+ haftalık
// Hepsi başlangıçta İÇERİDE (portföyde tutulan hisse) · adet + nakit izlenir (satılan kısım nakitte %0) · işlem başına %0.5 maliyet
// Varyantlar (#82, 12-12 kullanıcı "evet ölç"): 30h çık (bot/x10.mjs) · 30h'te yarıya in · 40h altı + tepeden −%40 · 2×'te yarısını sat · tepeden −%50 iz
// Yanlılık: batan küçük hisselerin verisi yok → al-tut LEHİNE yanlı (kuralın koruduğu çöküşler eksik) · tüm kollar aynı hisse kümesinde.
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { X10 } from "../bot/terminal.mjs";
import { weekly, ltAt } from "../bot/x10.mjs";
import { TRAIN_FROM } from "./period.mjs";
import { pbo } from "../bot/gate.mjs";
import { logTrials } from "./trials.mjs";

export const XH = { COST: 0.005, MCAP_B: 3, DD40: 0.4, TR: 0.5, X2: 2 };
const sma = (c, i, n) => (i >= n - 1 ? c.slice(i - n + 1, i + 1).reduce((s, x) => s + x, 0) / n : null);
const hh = (c, i, n = 52) => Math.max(...c.slice(Math.max(0, i - n + 1), i + 1));
const inn = k => k === "TUT" || k === "EKLE";
// s: { u adet, cash, e giriş, pk girişten beri tepe, h yarı satıldı } → "in" | "out" | "half" | null
export const POL = {
  r30: { lab: "30h altı + düşen → çık", f: (c, i, s) => { const k = ltAt(c, i)?.k; return inn(k) && s.cash > 0 ? "in" : k === "AZALT" && s.u > 0 ? "out" : null; } },
  y30: { lab: "30h altı + düşen → yarıya in", f: (c, i, s) => { const k = ltAt(c, i)?.k; return inn(k) && s.cash > 0 ? "in" : k === "AZALT" && s.u > 0 && !s.h ? "half" : null; } },
  r40: { lab: "40h altı + tepeden −%40 → çık", f: (c, i, s) => { const m = sma(c, i, 40), m0 = sma(c, i - 4, 40); if (m == null || m0 == null) return null;
    return s.u > 0 && c[i] < m && c[i] <= s.pk * (1 - XH.DD40) ? "out" : s.u === 0 && c[i] > m && m >= m0 ? "in" : null; } },
  x2: { lab: "2×'te yarısını sat, kalan serbest", f: (c, i, s) => (!s.h && s.u > 0 && c[i] >= s.e * XH.X2 ? "half" : null) },
  tr50: { lab: "tepeden −%50 → çık, 52h tepede geri gir", f: (c, i, s) => (s.u > 0 && c[i] <= s.pk * (1 - XH.TR) ? "out" : s.u === 0 && c[i] >= hh(c, i) * 0.97 ? "in" : null) },
};
// haftalık kapanış c, başlangıç i0, kural anahtarı → { bh, rule, dd, bdd, sw }
export function runRule(c, i0, key = "r30") {
  const f = POL[key].f, s = { u: (1 - XH.COST) / c[i0], cash: 0, e: c[i0], pk: c[i0], h: false };
  let peak = 1, dd = 0, sw = 1;
  for (let i = i0 + 1; i < c.length; i++) {
    s.pk = Math.max(s.pk, c[i]);
    const a = f(c, i, s);
    if (a === "in") { s.u += s.cash * (1 - XH.COST) / c[i]; s.cash = 0; s.e = c[i]; s.pk = c[i]; s.h = false; sw++; }
    else if (a === "out") { s.cash += s.u * c[i] * (1 - XH.COST); s.u = 0; sw++; }
    else if (a === "half") { s.cash += s.u / 2 * c[i] * (1 - XH.COST); s.u /= 2; s.h = true; sw++; }
    const v = s.cash + s.u * c[i]; peak = Math.max(peak, v); dd = Math.min(dd, v / peak - 1);
  }
  let bp = 1, bdd = 0; for (let i = i0; i < c.length; i++) { const b = c[i] / c[i0]; bp = Math.max(bp, b); bdd = Math.min(bdd, b / bp - 1); }
  return { bh: c.at(-1) / c[i0], rule: s.cash + s.u * c.at(-1), dd, bdd, sw };
}
const md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), gm = a => Math.exp(a.reduce((s, x) => s + Math.log(Math.max(x, 1e-6)), 0) / a.length);
const row = (lab, V, D, B) => `   ${lab}: medyan ${md(V).toFixed(2)}× · geo ${gm(V).toFixed(2)}× · ≥10× ${V.filter(x => x >= 10).length} · düşüş medyan %${Math.round(md(D) * 100)}` + (B ? ` · al-tutu geçti %${Math.round(V.filter((x, j) => x > B[j]).length / V.length * 100)}` : "");
if (import.meta.url === `file://${process.argv[1]}`) {
  const U = loadUniverse(), small = Object.entries(U.meta || {}).filter(([, m]) => m?.mcapB > 0 && m.mcapB < XH.MCAP_B).map(([s]) => s);
  const syms = [...new Set([...X10, ...small])], R = [];
  for (let q = 0; q < syms.length; q += 8) await Promise.all(syms.slice(q, q + 8).map(async s => {
    const W = weekly((await fetchHistory(s, "2016-01-01").catch(() => [])).filter(b => b.close > 0)), c = W.map(w => w.close);
    const i0 = Math.max(W.findIndex(w => w.w >= TRAIN_FROM), 40); if (c.length - i0 < 52) return;
    const P = Object.fromEntries(Object.keys(POL).map(k => [k, runRule(c, i0, k)]));
    R.push({ s, x10: X10.includes(s), bh: P.r30.bh, bdd: P.r30.bdd, P });
  }));
  if (R.length < 50) { console.error(`veri yetersiz: ${R.length} hisse`); process.exit(1); }
  const L = ["SONUÇ", `🚀 10X uzun vade tutuş · küçük hisse (< $${XH.MCAP_B} mlr, bugünkü) + 10X listesi · ${R.length} hisse · ${TRAIN_FROM}+ haftalık · hepsi içeride başlar, %${XH.COST * 100} maliyet`];
  for (const [lab, A] of [["tümü", R], ["10X listesi", R.filter(r => r.x10)], ["al-tut ≥ 5× (büyük kazananlar)", R.filter(r => r.bh >= 5)], ["al-tut ≤ 0.3× (çökenler)", R.filter(r => r.bh <= 0.3)]]) {
    if (!A.length) continue;
    const B = A.map(r => r.bh);
    L.push(`• ${lab} (${A.length})`, row("al-tut", B, A.map(r => r.bdd)));
    for (const [k, p] of Object.entries(POL)) L.push(row(p.lab, A.map(r => r.P[k].rule), A.map(r => r.P[k].dd), B));
  }
  const PM = [...R].sort((a, b) => a.s.localeCompare(b.s)).map(r => [Math.log(Math.max(r.bh, 1e-6)), ...Object.keys(POL).map(k => Math.log(Math.max(r.P[k].rule, 1e-6)))]);
  L.push(`📉 PBO (aşırı uyum olasılığı, CSCV 8 blok, hisseler arası, ${Object.keys(POL).length + 1} seçenek): %${Math.round((pbo(PM) ?? 0) * 100)} — %50'ye yakınsa en iyi seçim şanstan farksız`);
  await logTrials("x10hold", Object.keys(POL).length);
  L.push("Not: batan hisselerin verisi yok → al-tut lehine yanlı; kural yine öndeyse sağlam · küçük hisse nokta-zaman listesi yok (ücretli veri)");
  console.log(L.join("\n") + "\n(yalnız rapor · canlıya geçiş YOK)");
}
