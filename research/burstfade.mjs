// ⚡↩️ ANİ HAREKET TERSİ (fade) ÖLÇÜMÜ (salt ölçüm, canlıya dokunmaz): node research/burstfade.mjs
// Canlı dedektörün (detectFast burst/turn) verdiği her sinyalde TERS yöne, sonraki mum açılışından giriş · aynı R mesafesi · 30 dk ufuk.
// Kontrol: aynı sembol/günde rastgele dakikalarda rastgele yönde aynı R ile giriş (plasebo). Kapı: bot/gate.mjs (p95 plasebo + 3 dönem).
// Maliyet: işlem başı 0.05R (spot kayma payı). Canlıya geçiş YOK — kapı geçerse yalnız rapor + kullanıcı onayı.
import { fetchChart } from "../data/yahoo.mjs";
import { nyParts } from "../data/market.mjs";
import { FAST, detectFast } from "../bot/fast.mjs";
import { gate, rng } from "../bot/gate.mjs";

export const FADE = { H: 30, COST: 0.05, RR: [1, 2], CTRL: 3 };
const ETF = new Set(["SPY", "QQQ", "IWM"]);
// dir: "C" yukarı · "P" aşağı · E giriş · R mesafe · rr hedef katı → R cinsinden sonuç (aynı mumda stop+hedef → stop, kötümser)
export function walkR(b, j, dir, E, R, rr, H = FADE.H) {
  if (!(R > 0) || j >= b.length) return null;
  const sg = dir === "C" ? 1 : -1, stop = E - sg * R, tgt = E + sg * rr * R;
  for (let k = j; k < Math.min(b.length, j + H); k++) {
    if (sg > 0 ? b[k].low <= stop : b[k].high >= stop) return -1;
    if (sg > 0 ? b[k].high >= tgt : b[k].low <= tgt) return rr;
  }
  return (b[Math.min(b.length, j + H) - 1].close - E) * sg / R;
}
export const flip = d => (d === "C" ? "P" : "C");

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = { 1: [], 2: [] }, rnd = rng(11); let n = 0;
  for (const sym of FAST.SYMS) {
    const all = await fetchChart(sym, "1m", "7d").catch(() => []), days = {};
    for (const x of all) { const p = nyParts(new Date(x.ts)); if (p.mins >= 570 && p.mins < 960) (days[p.date] ||= []).push(x); }
    for (const [d, b] of Object.entries(days).sort()) {
      let cool = -1e9; const sig = [];
      for (let i = FAST.MIN_BARS; i < b.length - 1; i++) {
        if (i - cool < FAST.COOL_MS / 60e3) continue;
        const s = detectFast(b.slice(0, i + 1), null, ETF.has(sym));
        if (!s || !["burst", "turn"].includes(s.kind)) continue;
        cool = i; sig.push({ i, dir: flip(s.dir), R: Math.abs(s.S - s.stop) });
      }
      for (const s of sig) { n++;
        for (const rr of FADE.RR) { const v = walkR(b, s.i + 1, s.dir, b[s.i + 1].open, s.R, rr); if (v != null) rows[rr].push({ t: b[s.i].ts, tag: 1, v: v - FADE.COST }); }
        for (let c = 0; c < FADE.CTRL; c++) { const j = FAST.MIN_BARS + Math.floor(rnd() * (b.length - FAST.MIN_BARS - 2)), dir = rnd() < 0.5 ? "C" : "P";
          for (const rr of FADE.RR) { const v = walkR(b, j + 1, dir, b[j + 1].open, s.R, rr); if (v != null) rows[rr].push({ t: b[j].ts, tag: 0, v: v - FADE.COST }); } }
      }
    }
  }
  const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  console.log(`SONUÇ\n↩️ Ani hareket TERSİ (son 7 gün, ${FAST.SYMS.length} sembol, ${n} sinyal, ${FADE.H} dk, maliyet ${FADE.COST}R)`);
  if (!n) { console.log("veri yok"); process.exit(1); }
  for (const rr of FADE.RR) {
    const R = rows[rr].sort((a, b) => a.t - b.t), f = R.filter(x => x.tag).map(x => x.v), c = R.filter(x => !x.tag).map(x => x.v), g = gate(R, 1);
    const ok = g.t3 === true && g.pl != null && am(f) - am(c) > g.pl && am(f) > 0;
    console.log(`1:${rr} ters: ${f.length} işlem · isabet %${Math.round(f.filter(x => x > 0).length / Math.max(1, f.length) * 100)} · ort ${am(f).toFixed(2)}R ↔ rastgele ${am(c).toFixed(2)}R · fark ${(am(f) - am(c)).toFixed(2)} (plasebo %95 ${g.pl ?? "—"}, p ${g.p ?? "—"}, 3 dönem ${g.t3 == null ? "ölçülemedi" : g.t3 ? "✓" : "✗"}) → ${ok ? "✅ KAPI GEÇTİ (onaysız canlı yok)" : "❌ kenar yok"}`);
  }
}
