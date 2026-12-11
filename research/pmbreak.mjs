// 🌅 AÇILIŞ ÖNCESİ KIRILIM + AÇILIŞ BOŞLUĞU ÖLÇÜMÜ (salt ölçüm, canlıya dokunmaz): node research/pmbreak.mjs
// A) Kırılım: ilk 30 dk'da 5 dk mum açılış öncesi tepesinin üstünde (dibinin altında) kapanırsa → sonraki mum açılışından CALL (PUT) yönü,
//    stop açılış öncesi aralığın ortası, hedef 2R, ufuk 150 dk. Kontrol: aynı pencerede rastgele mum + rastgele yön, aynı R.
// B) Boşluk: |açılış/dünkü kapanış − 1| ≥ %3 ve ilk 5 dk hacmi ≥ 2× (önceki 20 günün aynı mumu; Yahoo öncesi hacmi 0 verir) → 09:35 → kapanış getirisi boşluk yönünde.
//    Kontrol: aynı hisselerin küçük boşluklu (< %1) günleri, aynı ölçü. sg +1 = devam, −1 = dolum (iki deneme → BH).
// Veri: Yahoo 5 dk, 60 gün, öncesi/sonrası dahil · şerit evreni (spot/tape.json). Kapı: bot/gate.mjs (plasebo %95 + 3 dönem). Geçerse yalnız rapor + onay.
import { readFileSync } from "node:fs";
import { fetchChart } from "../data/yahoo.mjs";
import { nyParts } from "../data/market.mjs";
import { gate, rng, bhKeys } from "../bot/gate.mjs";
import { walkR } from "./burstfade.mjs";

export const PMB = { WIN: 6, H: 30, RR: 2, COST: 0.05, MIN_R: 0.002, GAP: 0.03, SMALL: 0.01, RVOL: 2, GCOST: 0.001, MIN_PRE: 5 };
// 5 dk mumlar → gün başına { pre: 04:00–09:30, ses: 09:30–16:00 }
export function daysOf(bars) {
  const D = {};
  for (const x of bars || []) { const p = nyParts(new Date(x.ts)), d = (D[p.date] ||= { pre: [], ses: [] });
    if (p.mins >= 240 && p.mins < 570) d.pre.push(x); else if (p.mins >= 570 && p.mins < 960) d.ses.push(x); }
  return Object.entries(D).sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, v]) => ({ d, ...v }));
}
// A) ilk kırılım → { i (giriş mumu), dir, E, R } | null
export function pmBreak(pre, ses) {
  const a = (pre || []).filter(x => x.high > 0 && x.low > 0); if (a.length < PMB.MIN_PRE || (ses || []).length < PMB.WIN + 2) return null;
  const hi = Math.max(...a.map(x => x.high)), lo = Math.min(...a.map(x => x.low)), mid = (hi + lo) / 2;
  for (let i = 0; i < PMB.WIN; i++) {
    const c = ses[i].close, dir = c > hi ? "C" : c < lo ? "P" : null; if (!dir) continue;
    const E = ses[i + 1].open, R = dir === "C" ? E - mid : mid - E;
    return R > E * PMB.MIN_R ? { i: i + 1, dir, E, R } : null;
  }
  return null;
}
// A2) kırılım + geri test + onay (kullanıcı önerisi 12-11): kırılımdan sonra 60 dk içinde fiyat açılış öncesi sınırına (± %10 aralık) döner,
// sonra yeşil mum önceki tepeyi aşar (PUT'ta aynalı) → sonraki mum açılışında giriş · stop = geri test dibi − %5 aralık · aralığa 2 kapanış = iptal
export const PMR = { W: 12, TOL: 0.1, PAD: 0.05 };
export function pmRetest(pre, ses, b) {
  if (!b) return null;
  const a = pre.filter(x => x.high > 0 && x.low > 0), hi = Math.max(...a.map(x => x.high)), lo = Math.min(...a.map(x => x.low)), rg = hi - lo, s = b.dir === "C" ? 1 : -1, lvl = s > 0 ? hi : lo;
  let touch = false, ext = s > 0 ? Infinity : -Infinity;
  for (let k = b.i; k < Math.min(ses.length - 1, b.i + PMR.W); k++) {
    const x = ses[k], pv = ses[k - 1];
    if (k > b.i && s * (x.close - lvl) < 0 && s * (pv.close - lvl) < 0) return { fail: true };
    if (!touch && s * ((s > 0 ? x.low : x.high) - lvl) <= PMR.TOL * rg) touch = true;
    if (!touch) continue;
    ext = s > 0 ? Math.min(ext, x.low) : Math.max(ext, x.high);
    if (s * (x.close - (s > 0 ? pv.high : pv.low)) > 0 && s * (x.close - x.open) > 0 && s * (x.close - lvl) > 0) {
      const E = ses[k + 1].open, stop = ext - s * PMR.PAD * rg, R = s * (E - stop);
      return R > E * PMB.MIN_R ? { i: k + 1, dir: b.dir, E, R } : { miss: true };
    }
  }
  return { miss: true };
}
// B) boşluk günü → { gap, rv, v (boşluk yönünde 09:35→kapanış, maliyet sonrası) } | null
export function gapRow(prev, ses, avgV) {
  if (!(prev > 0) || (ses || []).length < 3) return null;
  const gap = ses[0].open / prev - 1, rv = avgV > 0 ? (ses[0].volume || 0) / avgV : null;
  return { gap, rv, v: Math.sign(gap) * (ses.at(-1).close / ses[1].open - 1) - PMB.GCOST };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const SYMS = (process.env.PMB_SYMS?.split(",") || JSON.parse(readFileSync(new URL("../spot/tape.json", import.meta.url))).symbols);
  const A = [], B = [], AR = [], RT = { fail: 0, miss: 0, missV: [] }, rnd = rng(11); let sd = 0, nb = 0, ng = 0;
  for (const sym of SYMS) {
    const days = daysOf(await fetchChart(sym, "5m", "60d", { prepost: true }).catch(() => [])), pvs = [];
    for (let k = 1; k < days.length; k++) {
      const { pre, ses, d } = days[k], prevS = days[k - 1].ses; if (ses.length < 60 || !prevS.length) continue; sd++;
      const t = Date.parse(d + "T14:30:00Z");
      const b = pmBreak(pre, ses);
      if (b) { const v = walkR(ses, b.i, b.dir, b.E, b.R, PMB.RR, PMB.H); if (v != null) { nb++; A.push({ t, tag: 1, v: v - PMB.COST }); }
        const rt = pmRetest(pre, ses, b); if (rt?.fail) RT.fail++; else if (rt?.miss) { RT.miss++; if (v != null) RT.missV.push(v - PMB.COST); } else if (rt) { const w = walkR(ses, rt.i, rt.dir, rt.E, rt.R, PMB.RR, PMB.H); if (w != null) AR.push({ t, tag: 1, v: w - PMB.COST }); }
        for (let c = 0; c < 3; c++) { const j = 1 + Math.floor(rnd() * PMB.WIN), w = walkR(ses, j, rnd() < 0.5 ? "C" : "P", ses[j].open, b.R, PMB.RR, PMB.H); if (w != null) A.push({ t, tag: 0, v: w - PMB.COST }); } }
      const avg = pvs.length >= 5 ? pvs.slice(-20).reduce((s, x) => s + x, 0) / Math.min(20, pvs.length) : null;
      const g = gapRow(prevS.at(-1).close, ses, avg); pvs.push(ses[0].volume || 0);
      if (!g || g.rv == null) continue;
      if (Math.abs(g.gap) >= PMB.GAP && g.rv >= PMB.RVOL) { ng++; B.push({ t, tag: 1, v: g.v }); } else if (Math.abs(g.gap) < PMB.SMALL) B.push({ t, tag: 0, v: g.v });
    }
  }
  const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), sum = (rows, sg) => {
    rows.sort((a, b) => a.t - b.t); const g = gate(rows, sg), f = rows.filter(x => x.tag).map(x => x.v), c = rows.filter(x => !x.tag).map(x => x.v), d = sg * (am(f) - am(c));
    return { g, f, c, d, ok: g.t3 === true && g.pl != null && d > g.pl && sg * am(f) > 0 };
  };
  const ar = sum([...AR, ...A.filter(x => !x.tag)], 1);
  const a = sum(A, 1), dv = sum(B.map(x => ({ ...x })), 1), dl = sum(B.map(x => ({ ...x })), -1), bh = bhKeys([["kir", a.g.p], ["devam", dv.g.p], ["dolum", dl.g.p]]);
  const dn = g => (g.d || []).map(x => (x == null ? "·" : x ? "✓" : "✗")).join("");
  console.log(`SONUÇ\n🌅 Açılış öncesi ölçümü (son 60 gün, ${SYMS.length} sembol, ${sd} sembol-gün, 5 dk)`);
  console.log(`A) Kırılım: ${a.f.length} sinyal · isabet %${Math.round(a.f.filter(x => x > 0).length / Math.max(1, a.f.length) * 100)} · ort ${am(a.f).toFixed(2)}R ↔ rastgele ${am(a.c).toFixed(2)}R · fark ${a.d.toFixed(2)}R · plasebo %95 ${a.g.pl ?? "—"} · p ${a.g.p ?? "—"} · dönem ${dn(a.g)} → ${a.ok && bh.has("kir") ? "✅ geçti (onay gerekir)" : "❌ kenar yok"}`);
  console.log(`A2) Kırılım + geri test + onay: ${ar.f.length} işlem · isabet %${Math.round(ar.f.filter(x => x > 0).length / Math.max(1, ar.f.length) * 100)} · ort ${am(ar.f).toFixed(2)}R ↔ rastgele ${am(ar.c).toFixed(2)}R · fark ${ar.d.toFixed(2)} (plasebo ${ar.g.pl ?? "—"}, p ${ar.g.p ?? "—"}, dönem ${dn(ar.g)}) → ${ar.ok ? "✅ geçti (onay gerekir)" : "❌ kenar yok"}`);
  console.log(`    geri test gelmedi ${RT.miss} (kırılımda alınsa ort ${am(RT.missV).toFixed(2)}R) · iptal (aralığa döndü) ${RT.fail}`);
  const pc = x => (x * 100).toFixed(2) + "%";
  console.log(`B) Boşluk ≥ %${PMB.GAP * 100} + ilk 5 dk hacmi ≥ ${PMB.RVOL}×: ${dv.f.length} gün ↔ küçük boşluk ${dv.c.length} gün · boşluk yönünde ort ${pc(am(dv.f))} ↔ ${pc(am(dv.c))}`);
  console.log(`   devam: fark ${pc(dv.d)} · plasebo ${dv.g.pl != null ? pc(dv.g.pl) : "—"} · p ${dv.g.p ?? "—"} · dönem ${dn(dv.g)} → ${dv.ok && bh.has("devam") ? "✅ geçti (onay gerekir)" : "❌ kenar yok"}`);
  console.log(`   dolum: fark ${pc(dl.d)} · plasebo ${dl.g.pl != null ? pc(dl.g.pl) : "—"} · p ${dl.g.p ?? "—"} · dönem ${dn(dl.g)} → ${dl.ok && bh.has("dolum") ? "✅ geçti (onay gerekir)" : "❌ kenar yok"}`);
  console.log(`(3 deneme, BH %10 · maliyet A 0.05R, B %0.1) · canlıya geçiş YOK`);
  process.exit(sd ? 0 : 1);
}
