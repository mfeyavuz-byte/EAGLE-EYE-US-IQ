// 🧾 Opsiyon düzeyinde ölçüm (Codex: dayanak getirisi ≠ CALL/PUT getirisi) — yalnız RAPOR, canlı değişiklik yok
// A) Canlı ani hareket fikirleri: kaydedilen kontratın (occ) Alpaca 5 dk opsiyon mumlarıyla gerçek getirisi (giriş ≤ 10 dk içinde ilk işlem, çıkış 30 dk ufkunda)
// B) Boşluk dolumu (≥%3 + ilk 5 dk hacmi ≥ 2×): 09:35'te boşluğun tersine ATM opsiyon AL → 15:55 kapanış ↔ küçük boşluk günleri (kontrol) · plasebo + 3 dönem
// Maliyet: alış-satış farkı yarısı SLIP (prim oranı) her iki bacakta + $0.65/kontrat komisyon · işlem görmeyen kontrat = dolmadı (sayılır)
import { readFileSync } from "node:fs";
import { fetchChart } from "../data/yahoo.mjs";
import { optionBars, alpacaEnabled } from "../data/alpaca.mjs";
import { occ } from "../options/backtest.mjs";
import { nyParts, nyTs } from "../data/market.mjs";
import { gate, rng } from "../bot/gate.mjs";
import { loadFiles } from "../bot/state.mjs";
import { IDEA_FILES, HORIZON } from "../bot/ideabook.mjs";
import { daysOf, gapRow, PMB } from "./pmbreak.mjs";

export const OL = { SLIP: 0.025, FEE: 0.0065, FILL_MS: 10 * 60e3, CTRL: 3, MIN_PX: 0.1 };
export const optRet = (en, ex, slip = OL.SLIP) => (en > 0 && ex >= 0 ? (ex * (1 - slip) - OL.FEE) / (en * (1 + slip) + OL.FEE) - 1 : null);
// 5 dk mumlardan giriş/çıkış: giriş = t0'dan sonra FILL_MS içinde ilk mumun açılışı · çıkış = t1'den önceki son mumun kapanışı
export function fillExit(bars, t0, t1) {
  const b = (bars || []).filter(x => x.t >= t0 - 1 && x.t < t1).sort((a, c) => a.t - c.t);
  if (!b.length || b[0].t > t0 + OL.FILL_MS || !(b[0].o >= OL.MIN_PX)) return null;
  return { en: b[0].o, ex: b.at(-1).c };
}
export const nextFri = (d, min = 2) => { let t = Date.parse(d + "T12:00:00Z") + min * 864e5; while (new Date(t).getUTCDay() !== 5) t += 864e5; return new Date(t).toISOString().slice(0, 10); };
export const strikesNear = S => { const inc = S < 25 ? [0.5, 1] : S < 100 ? [1, 2.5] : S < 250 ? [1, 2.5, 5] : S < 600 ? [5, 10] : [10, 5]; return [...new Set(inc.flatMap(st => [0, -1, 1].map(k => +(Math.round(S / st) * st + k * st).toFixed(2))))].sort((a, b) => Math.abs(a - S) - Math.abs(b - S)).slice(0, 4); };

async function atmDay(sym, d, dir, S, t0, t1) {
  for (const exp of [nextFri(d), nextFri(d, 9)]) for (const e of [exp, new Date(Date.parse(exp) - 864e5).toISOString().slice(0, 10)]) {
    const syms = strikesNear(S).map(K => occ(sym, e, dir, K)), ob = await optionBars(syms, new Date(t0 - 3600e3).toISOString(), new Date(t1 + 600e3).toISOString(), "5Min");
    if (!ob) return { err: 1 };
    for (const s of syms) { const f = fillExit(ob[s], t0, t1); if (f) return f; }
    if (Object.keys(ob).length) return { miss: 1 };
  }
  return { miss: 1 };
}
// fikrin çıkış anı: tstop DAKİKA (capStop), zaman damgası değil · ufuk 30 dk
export const ideaEnd = it => it.ts + Math.min(HORIZON.fast, it.tstop > 0 ? it.tstop : HORIZON.fast) * 60e3;
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), pc = x => (x * 100).toFixed(1) + "%";

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  console.log("SONUÇ\n🧾 Opsiyon düzeyinde ölçüm (Alpaca 5 dk opsiyon mumları · alış-satış yarısı %" + OL.SLIP * 100 + " + $0.65/kontrat)");
  // A) canlı ani hareket fikirleri
  const book = (await loadFiles([IDEA_FILES.fast]).catch(() => ({})))[IDEA_FILES.fast] || {}, ideas = (book.ideas || []).filter(x => x.occ && x.ts && x.ts < Date.now() - 3600e3);
  const A = [], A0 = [], A5 = [], U = []; let am_ = 0;
  for (const it of ideas) {
    const t1 = ideaEnd(it), ob = await optionBars([it.occ], new Date(it.ts - 600e3).toISOString(), new Date(t1 + 600e3).toISOString(), "5Min");
    const f = ob && fillExit(ob[it.occ], it.ts, t1); if (!f) { am_++; continue; }
    A.push(optRet(f.en, f.ex)); A0.push(optRet(f.en, f.ex, 0)); A5.push(optRet(f.en, f.ex, 0.05));
    if (it.ret != null) U.push(it.ret);
  }
  console.log(`A) Ani hareket (canlı ${ideas.length} fikir, kontrat kayıtlı): ölçülen ${A.length} · dolmadı ${am_}`);
  if (A.length) console.log(`   opsiyon ort ${pc(am(A))} (maliyetsiz ${pc(am(A0))}, geniş fark ${pc(am(A5))}) · isabet %${Math.round(A.filter(x => x > 0).length / A.length * 100)} · medyan ${pc([...A].sort((a, b) => a - b)[A.length >> 1])}${U.length ? ` · karnedeki dayanak/R ort ${am(U).toFixed(2)}` : ""}`);
  if (process.env.OL_ONLY === "A") process.exit(A.length ? 0 : 1);
  // B) boşluk dolumu opsiyonla
  const SYMS = process.env.OL_SYMS?.split(",") || JSON.parse(readFileSync(new URL("../spot/tape.json", import.meta.url))).symbols, rnd = rng(5);
  const rows = [], miss = [0, 0], err = [0]; let nE = 0, nC = 0;
  for (const sym of SYMS) {
    const days = daysOf(await fetchChart(sym, "5m", "60d", { prepost: true }).catch(() => [])), pvs = [];
    for (let k = 1; k < days.length; k++) {
      const { ses, d } = days[k], prevS = days[k - 1].ses; if (ses.length < 60 || !prevS.length) continue;
      const avg = pvs.length >= 5 ? pvs.slice(-20).reduce((s, x) => s + x, 0) / Math.min(20, pvs.length) : null, g = gapRow(prevS.at(-1).close, ses, avg); pvs.push(ses[0].volume || 0);
      if (!g || g.rv == null) continue;
      const ev = Math.abs(g.gap) >= PMB.GAP && g.rv >= PMB.RVOL, ct = !ev && Math.abs(g.gap) < PMB.SMALL && rnd() < 0.12;
      if (!ev && !ct) continue;
      const dir = g.gap > 0 ? "P" : "C", t0 = nyTs(d, 9, 35), t1 = nyTs(d, 16, 0), r = await atmDay(sym, d, dir, ses[1].open, t0, t1);
      if (r.err) { err[0]++; continue; } if (r.miss) { miss[ev ? 0 : 1]++; continue; }
      ev ? nE++ : nC++; rows.push({ t: Date.parse(d + "T14:30:00Z"), tag: ev ? 1 : 0, v: optRet(r.en, r.ex), v0: optRet(r.en, r.ex, 0) });
    }
  }
  rows.sort((a, b) => a.t - b.t);
  const G = gate(rows, 1), f = rows.filter(x => x.tag), c = rows.filter(x => !x.tag), d = am(f.map(x => x.v)) - am(c.map(x => x.v));
  const dn = (G.d || []).map(x => (x == null ? "·" : x ? "✓" : "✗")).join(""), ok = G.t3 === true && G.pl != null && d > G.pl && am(f.map(x => x.v)) > 0;
  console.log(`B) Boşluk dolumu opsiyonla (${SYMS.length} sembol, 60 gün): ${nE} olay ↔ ${nC} kontrol · dolmadı ${miss[0]}/${miss[1]} · veri hatası ${err[0]}`);
  console.log(`   olay ort ${pc(am(f.map(x => x.v)))} (maliyetsiz ${pc(am(f.map(x => x.v0)))}) · isabet %${Math.round(f.filter(x => x.v > 0).length / Math.max(1, f.length) * 100)} ↔ kontrol ${pc(am(c.map(x => x.v)))}`);
  console.log(`   fark ${pc(d)} · plasebo ${G.pl != null ? pc(G.pl) : "—"} · p ${G.p ?? "—"} · dönem ${dn} → ${ok ? "✅ geçti (onay gerekir)" : "❌ kenar yok"} · canlıya geçiş YOK`);
  process.exit(A.length + rows.length ? 0 : 1);
}
