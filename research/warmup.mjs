// 🌅 ANİ HAREKET ISINMA ÖLÇÜMÜ (salt ölçüm, canlıya dokunmaz): node research/warmup.mjs
// Canlı dedektör 20 dk seans mumu bekler → 09:30–09:50 kör. Varyant: açılış öncesi son 30 dk mum başa eklenir (ısınma) → bu aralıkta sinyal.
// Sonuç: sinyal yönünde sonraki mum açılışından giriş, dedektörün stop/hedefi, 30 dk ufuk (R). Kontrol: aynı aralıkta rastgele dakika + rastgele yön, aynı R.
// Kapı: bot/gate.mjs (plasebo %95 + 3 dönem) · maliyet 0.05R. Canlıya geçiş YOK — geçerse yalnız rapor + kullanıcı onayı.
import { fetchChart } from "../data/yahoo.mjs";
import { nyParts } from "../data/market.mjs";
import { FAST, detectFast } from "../bot/fast.mjs";
import { gate, rng } from "../bot/gate.mjs";
import { walkR } from "./burstfade.mjs";

export const WARM = { PRE: 30, WIN: 20, COST: 0.05 };
const ETF = new Set(["SPY", "QQQ", "IWM"]);
// gün mumları → { pre: 04:00–09:30, ses: 09:30–16:00 }
export const splitDay = bars => { const pre = [], ses = []; for (const x of bars) { const m = nyParts(new Date(x.ts)).mins; if (m >= 240 && m < 570) pre.push(x); else if (m >= 570 && m < 960) ses.push(x); } return { pre, ses }; };

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = [], rnd = rng(13); let n = 0, days = 0;
  for (const sym of FAST.SYMS) {
    const all = await fetchChart(sym, "1m", "7d", { prepost: true }).catch(() => []), byD = {};
    for (const x of all) (byD[nyParts(new Date(x.ts)).date] ||= []).push(x);
    for (const [, b] of Object.entries(byD).sort()) {
      const { pre, ses } = splitDay(b); if (pre.length < 10 || ses.length < 60) continue; days++;
      const warm = pre.slice(-WARM.PRE); let cool = -1e9;
      for (let i = 1; i < Math.min(WARM.WIN, ses.length - 1); i++) {
        if (i - cool < FAST.COOL_MS / 60e3) continue;
        const s = detectFast([...warm, ...ses.slice(0, i + 1)], null, ETF.has(sym));
        if (!s || !["burst", "turn"].includes(s.kind)) continue;
        cool = i; n++; const R = Math.abs(s.S - s.stop), E = ses[i + 1].open, rr = Math.abs(s.target - s.S) / R;
        const v = walkR(ses, i + 1, s.dir, E, R, rr); if (v != null) rows.push({ t: ses[i].ts, tag: 1, v: v - WARM.COST });
        for (let c = 0; c < 3; c++) { const j = 1 + Math.floor(rnd() * (WARM.WIN - 2)), w = walkR(ses, j + 1, rnd() < 0.5 ? "C" : "P", ses[j + 1].open, R, rr); if (w != null) rows.push({ t: ses[j].ts, tag: 0, v: w - WARM.COST }); }
      }
    }
  }
  const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), f = rows.filter(x => x.tag).map(x => x.v), c = rows.filter(x => !x.tag).map(x => x.v);
  rows.sort((a, b) => a.t - b.t); const g = gate(rows, 1), ok = g.t3 === true && g.pl != null && am(f) - am(c) > g.pl && am(f) > 0;
  console.log(`SONUÇ\n🌅 Ani hareket ısınma (son 7 gün, ${FAST.SYMS.length} sembol, ${days} sembol-gün, 09:30–09:50, ${n} sinyal)`);
  if (!n) { console.log("sinyal yok"); process.exit(days ? 0 : 1); }
  console.log(`ısınmalı: ${f.length} işlem · isabet %${Math.round(f.filter(x => x > 0).length / Math.max(1, f.length) * 100)} · ort ${am(f).toFixed(2)}R ↔ rastgele ${am(c).toFixed(2)}R · fark ${(am(f) - am(c)).toFixed(2)} (plasebo %95 ${g.pl ?? "—"}, p ${g.p ?? "—"}, 3 dönem ${g.t3 == null ? "ölçülemedi" : g.t3 ? "✓" : "✗"}) → ${ok ? "✅ KAPI GEÇTİ (onaysız canlı yok)" : "❌ kenar yok"}`);
}
