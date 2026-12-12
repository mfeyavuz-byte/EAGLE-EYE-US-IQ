// 🚀 10X UZUN VADE TUTUŞ ÖLÇÜMÜ (#81, salt ölçüm): küçük hisselerde haftalık 30h kuralı (bot/x10.mjs) ↔ al-tut, 2017+
// Kural: TUT/EKLE haftasında içeride, AZALT haftasında çık (DİKKAT'te durum korunur) · haftalık kapanıştan işlem · geçiş başına %0.5 maliyet
// Yanlılık: batan küçük hisselerin verisi yok → al-tut LEHİNE yanlı (kuralın koruduğu çöküşler eksik) · iki kol aynı hisse kümesinde karşılaştırılır.
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { X10 } from "../bot/terminal.mjs";
import { weekly, ltAt } from "../bot/x10.mjs";
import { TRAIN_FROM } from "./period.mjs";

export const XH = { COST: 0.005, MCAP_B: 3 };
// haftalık kapanış dizisi c (i0'dan itibaren) → { bh, rule, dd, bdd, sw } çarpanlar
export function runRule(c, i0) {
  let inP = false, m = 1, peak = 1, dd = 0, sw = 0;
  for (let i = i0; i < c.length; i++) {
    if (inP && i > i0) m *= c[i] / c[i - 1];
    peak = Math.max(peak, m); dd = Math.min(dd, m / peak - 1);
    const k = ltAt(c, i)?.k; if (!k) continue;
    if (!inP && (k === "TUT" || k === "EKLE")) { inP = true; m *= 1 - XH.COST; sw++; } else if (inP && k === "AZALT") { inP = false; m *= 1 - XH.COST; sw++; }
  }
  let bp = 1, bdd = 0; for (let i = i0; i < c.length; i++) { const b = c[i] / c[i0]; bp = Math.max(bp, b); bdd = Math.min(bdd, b / bp - 1); }
  return { bh: c.at(-1) / c[i0], rule: m, dd, bdd, sw };
}
const md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), gm = a => Math.exp(a.reduce((s, x) => s + Math.log(Math.max(x, 1e-6)), 0) / a.length);
if (import.meta.url === `file://${process.argv[1]}`) {
  const U = loadUniverse(), small = Object.entries(U.meta || {}).filter(([, m]) => m?.mcapB > 0 && m.mcapB < XH.MCAP_B).map(([s]) => s);
  const syms = [...new Set([...X10, ...small])], R = [];
  for (let q = 0; q < syms.length; q += 8) await Promise.all(syms.slice(q, q + 8).map(async s => {
    const W = weekly((await fetchHistory(s, "2016-01-01").catch(() => [])).filter(b => b.close > 0)), c = W.map(w => w.close);
    const i0 = Math.max(W.findIndex(w => w.w >= TRAIN_FROM), 40); if (c.length - i0 < 52) return;
    R.push({ s, x10: X10.includes(s), ...runRule(c, i0) });
  }));
  const L = ["SONUÇ", `🚀 10X uzun vade tutuş · küçük hisse (< $${XH.MCAP_B} mlr, bugünkü) + 10X listesi · ${R.length} hisse · ${TRAIN_FROM}+ haftalık`];
  for (const [lab, A] of [["tümü", R], ["10X listesi", R.filter(r => r.x10)], ["al-tut ≥ 5× olanlar (büyük kazananlar)", R.filter(r => r.bh >= 5)], ["al-tut ≤ 0.3× olanlar (çökenler)", R.filter(r => r.bh <= 0.3)]]) {
    if (!A.length) continue;
    L.push(`• ${lab} (${A.length}): al-tut medyan ${md(A.map(r => r.bh)).toFixed(2)}× · geo ort ${gm(A.map(r => r.bh)).toFixed(2)}× · en kötü düşüş medyan %${Math.round(md(A.map(r => r.bdd)) * 100)}`,
      `   30h kuralı medyan ${md(A.map(r => r.rule)).toFixed(2)}× · geo ort ${gm(A.map(r => r.rule)).toFixed(2)}× · en kötü düşüş medyan %${Math.round(md(A.map(r => r.dd)) * 100)} · kural kazandı %${Math.round(A.filter(r => r.rule > r.bh).length / A.length * 100)} · ≥ 10×: al-tut ${A.filter(r => r.bh >= 10).length} / kural ${A.filter(r => r.rule >= 10).length} · geçiş medyan ${md(A.map(r => r.sw))}`);
  }
  L.push("Not: batan hisselerin verisi yok → al-tut lehine yanlı; kural yine öndeyse sağlam · küçük hisse nokta-zaman listesi yok (ücretli veri)");
  console.log(L.join("\n") + "\n(yalnız rapor · canlıya geçiş YOK)");
}
